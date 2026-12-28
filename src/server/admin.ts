import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { nomeAdministradora } from '~/lib/constantes'
import { administradoraSchema, emailSchema, limparCnpj, statusId, type Endereco, type Socio } from '~/lib/validacao'
import { comMaster, comPerfil } from './acesso'
import { arquivos, supa } from './base.server'
import { enviarLinkSenha } from './convites.server'
import { db } from './db.server'
import { enviar, site } from './email.server'
import type { Perfil } from './perfil.server'

/** Regra única de visibilidade: MASTER e "vê todos" veem tudo; os demais, só o que está ligado ao e-mail deles. */
const visivel = (p: Perfil) => db()`(
  ${p.master || p.ve_todos} or c.enviado_por_email = ${p.email}
  or c.coordenador_id in (select id from app.coordenadores where email = ${p.email}))`

export const meuPerfil = createServerFn().middleware([comPerfil]).handler(async ({ context }) => {
  const { email, nome, master, ve_todos } = context.perfil
  return { email, nome, master, ve_todos }
})

export const listarCredenciamentos = createServerFn()
  .middleware([comPerfil])
  .validator(z.object({ busca: z.string().max(100), status: statusId.nullable(), pagina: z.number().int().min(0) }))
  .handler(async ({ data, context }) => {
    const sql = db()
    const base = visivel(context.perfil)
    const termo = data.busca.trim()
    const cru = limparCnpj(termo)
    const like = (v: string) => `%${v.replace(/[\\%_]/g, '\\$&')}%`
    const filtroBusca = termo
      ? sql`and (${cru ? sql`c.cnpj like ${like(cru)} or replace(c.protocolo, '-', '') like ${like(cru)} or` : sql``}
          exists (select 1 from jsonb_array_elements(c.socios) s
            where s->>'nome' ilike ${like(termo)} ${/\d/.test(cru) ? sql`or s->>'cpf' like ${like(cru)}` : sql``}))`
      : sql``
    const filtroStatus = data.status ? sql`and c.status = ${data.status}` : sql``
    const [contagem, linhas] = await Promise.all([
      sql`select c.status, count(*)::int as n from app.credenciamentos c where ${base} group by 1`,
      sql`select c.id, c.protocolo, c.nome_fantasia, c.razao_social, c.cnpj, c.socios->0->>'nome' as socio, c.criado_em, c.status,
            (select array_agg(a.administradora order by a.administradora) from app.acompanhamentos a where a.credenciamento_id = c.id) as administradoras
          from app.credenciamentos c where ${base} ${filtroBusca} ${filtroStatus}
          order by c.criado_em desc limit 51 offset ${data.pagina * 50}`,
    ])
    return {
      contagem: Object.fromEntries(contagem.map((x) => [x.status, x.n])) as Record<string, number>,
      temMais: linhas.length > 50,
      linhas: linhas.slice(0, 50).map((l) => ({
        id: l.id as string, protocolo: l.protocolo as string, nome_fantasia: l.nome_fantasia as string,
        razao_social: l.razao_social as string, cnpj: l.cnpj as string, socio: l.socio as string,
        criado_em: l.criado_em as Date, status: l.status as string, administradoras: (l.administradoras ?? []) as string[] })),
    }
  })

export const detalhe = createServerFn()
  .middleware([comPerfil])
  .validator(z.uuid())
  .handler(async ({ data: id, context }) => {
    const sql = db()
    const [c] = await sql`
      select c.*, o.nome as coordenador, o.regiao from app.credenciamentos c
      join app.coordenadores o on o.id = c.coordenador_id where c.id = ${id} and ${visivel(context.perfil)}`
    if (!c) return null
    const [ac, docs, pend, hist] = await Promise.all([
      sql`select administradora, status, observacao, responsavel, atualizado_em from app.acompanhamentos where credenciamento_id = ${id} order by administradora`,
      sql`select id, nome, tamanho, criado_em, pendencia_id from app.documentos where credenciamento_id = ${id} order by criado_em, nome`,
      sql`select id, administradora, descricao, status, criado_por, criado_em, enviado_em from app.pendencias where credenciamento_id = ${id} order by criado_em desc`,
      sql`select id, administradora, tipo, status_anterior, status_novo, texto, visivel_parceiro, autor_nome, criado_em from app.historico where credenciamento_id = ${id} order by id desc`,
    ])
    return {
      id, protocolo: c.protocolo as string, status: c.status as string, socios: c.socios as Socio[],
      razao_social: c.razao_social as string, nome_fantasia: c.nome_fantasia as string, cnpj: c.cnpj as string,
      inscricao_municipal: c.inscricao_municipal as string, endereco: c.endereco as Endereco,
      telefone: c.telefone as string, email: c.email as string, coordenador: c.coordenador as string,
      regiao: c.regiao as string, enviado_por_nome: c.enviado_por_nome as string,
      enviado_por_email: c.enviado_por_email as string, criado_em: c.criado_em as Date,
      acompanhamentos: ac.map((a) => ({ administradora: a.administradora as string, status: a.status as string,
        observacao: a.observacao as string, responsavel: a.responsavel as string, atualizado_em: a.atualizado_em as Date })),
      documentos: docs.map((d) => ({ id: d.id as string, nome: d.nome as string, tamanho: Number(d.tamanho),
        criado_em: d.criado_em as Date, pendencia_id: d.pendencia_id as string | null })),
      pendencias: pend.map((p) => ({ id: p.id as string, administradora: p.administradora as string | null,
        descricao: p.descricao as string, status: p.status as string, criado_por: p.criado_por as string,
        criado_em: p.criado_em as Date, enviado_em: p.enviado_em as Date | null })),
      historico: hist.map((h) => ({ id: Number(h.id), administradora: h.administradora as string | null,
        status_anterior: h.status_anterior as string | null, status_novo: h.status_novo as string | null,
        texto: h.texto as string, visivel_parceiro: h.visivel_parceiro as boolean, autor_nome: h.autor_nome as string,
        criado_em: h.criado_em as Date })),
    }
  })

/** Links de 2 minutos. Um documento para qualquer pessoa com acesso ao cadastro; todos (ZIP) só para o MASTER. */
export const linksDocumentos = createServerFn({ method: 'POST' })
  .middleware([comPerfil])
  .validator(z.object({ credenciamento: z.uuid(), documento: z.uuid().nullable() }))
  .handler(async ({ data, context }) => {
    if (!data.documento && !context.perfil.master) throw new Error('Ação exclusiva do MASTER.')
    const sql = db()
    const docs = await sql`
      select d.nome, d.file_uri from app.documentos d join app.credenciamentos c on c.id = d.credenciamento_id
      where c.id = ${data.credenciamento} and ${visivel(context.perfil)}
      ${data.documento ? sql`and d.id = ${data.documento}` : sql``} order by d.criado_em, d.nome`
    if (!docs.length) throw new Error('Documento não encontrado.')
    return Promise.all(docs.map(async (d) => {
      const { data: l, error } = await arquivos().createSignedUrl(d.file_uri, 120, data.documento ? { download: d.nome } : undefined)
      if (error) throw new Error('Não foi possível abrir o documento.')
      return { nome: d.nome as string, url: l.signedUrl }
    }))
  })

export const mudarStatus = createServerFn({ method: 'POST' })
  .middleware([comMaster])
  .validator(z.object({ id: z.uuid(), status: statusId }))
  .handler(async ({ data, context }) => {
    await db().begin(async (tx) => {
      const [a] = await tx`select status from app.credenciamentos where id = ${data.id} for update`
      if (!a) throw new Error('Credenciamento não encontrado.')
      if (a.status === data.status) return
      await tx`update app.credenciamentos set status = ${data.status}, atualizado_em = now() where id = ${data.id}`
      await tx`insert into app.historico ${tx({ credenciamento_id: data.id, tipo: 'status', status_anterior: a.status,
        status_novo: data.status, autor_nome: context.perfil.nome, autor_email: context.perfil.email })}`
    })
  })

export const atualizarAcompanhamento = createServerFn({ method: 'POST' })
  .middleware([comMaster])
  .validator(z.object({ id: z.uuid(), administradora: administradoraSchema, status: statusId,
    observacao: z.string().trim().max(2000), visivel: z.boolean() }))
  .handler(async ({ data, context }) => {
    await db().begin(async (tx) => {
      const [a] = await tx`
        select id, status from app.acompanhamentos
        where credenciamento_id = ${data.id} and administradora = ${data.administradora} for update`
      if (!a) throw new Error('Acompanhamento não encontrado.')
      // Atualizar reinicia o prazo de 48 horas.
      await tx`update app.acompanhamentos set status = ${data.status}, observacao = ${data.observacao},
        responsavel = ${context.perfil.nome}, atualizado_em = now(), alertado_em = null where id = ${a.id}`
      await tx`insert into app.historico ${tx({ credenciamento_id: data.id, administradora: data.administradora,
        tipo: 'acompanhamento', status_anterior: a.status, status_novo: data.status, texto: data.observacao,
        visivel_parceiro: data.visivel, autor_nome: context.perfil.nome, autor_email: context.perfil.email })}`
    })
  })

export const criarPendencia = createServerFn({ method: 'POST' })
  .middleware([comMaster])
  .validator(z.object({ id: z.uuid(), administradora: administradoraSchema.nullable(),
    descricao: z.string().trim().min(3, 'Descreva o documento').max(1000) }))
  .handler(async ({ data, context }) => {
    const { nome, email } = context.perfil
    const c = await db().begin(async (tx) => {
      const [c] = await tx`select protocolo, email from app.credenciamentos where id = ${data.id}`
      if (!c) throw new Error('Credenciamento não encontrado.')
      await tx`insert into app.pendencias ${tx({ credenciamento_id: data.id, administradora: data.administradora,
        descricao: data.descricao, criado_por: nome })}`
      await tx`insert into app.historico ${tx({ credenciamento_id: data.id, administradora: data.administradora,
        tipo: 'pendencia', texto: `Documento solicitado: ${data.descricao}`, visivel_parceiro: true,
        autor_nome: nome, autor_email: email })}`
      return c
    })
    const entregues = await enviar([c.email], {
      tipo: 'pendencia_solicitada', credenciamento_id: data.id, assunto: `Documento pendente no credenciamento ${c.protocolo}`,
      titulo: 'Precisamos de um documento', linhas: [data.descricao,
        `Administradora: ${nomeAdministradora(data.administradora)}`, 'Entre no portal de consulta para enviar o arquivo.'],
      botao: { texto: 'Enviar documento', url: `${site()}/consulta` },
    })
    return { emailEnviado: entregues > 0 }
  })

export const mudarPendencia = createServerFn({ method: 'POST' })
  .middleware([comMaster])
  .validator(z.object({ pendencia: z.uuid(), acao: z.enum(['concluir', 'reabrir']) }))
  .handler(async ({ data, context }) => {
    const concluir = data.acao === 'concluir'
    await db().begin(async (tx) => {
      const [p] = await tx`
        update app.pendencias set status = ${concluir ? 'concluida' : 'aberta'}, concluido_em = ${concluir ? new Date() : null}
        where id = ${data.pendencia} returning *`
      if (!p) throw new Error('Pendência não encontrada.')
      await tx`insert into app.historico ${tx({ credenciamento_id: p.credenciamento_id, administradora: p.administradora,
        tipo: 'pendencia', texto: `${concluir ? 'Pendência concluída' : 'Pendência reaberta'}: ${p.descricao}`,
        visivel_parceiro: true, autor_nome: context.perfil.nome, autor_email: context.perfil.email })}`
    })
  })

// ---------- Operadores ----------

const registrar = (p: Perfil, texto: string) =>
  db()`insert into app.historico ${db()({ tipo: 'equipe', texto, autor_nome: p.nome, autor_email: p.email })}`

/** O acesso ao painel já foi cortado antes daqui; isto remove também o login no Supabase. */
async function apagarLogin(user_id: string) {
  const { error } = await supa().auth.admin.deleteUser(user_id)
  if (error) throw new Error('O acesso foi cortado, mas o login não pôde ser apagado. Remova-o no Supabase, em Authentication.')
}

export const listarOperadores = createServerFn().middleware([comMaster]).handler(async () => {
  const sql = db()
  const [ops, envios] = await Promise.all([
    sql`select email, nome, master, ve_todos, user_id is not null as entrou from app.operadores where ativo order by master desc, nome`,
    sql`select c.enviado_por_email as email, max(c.enviado_por_nome) as nome, count(*)::int as total
        from app.credenciamentos c left join app.operadores o on o.email = c.enviado_por_email and o.ativo
        where o.email is null group by 1 order by max(c.criado_em) desc limit 100`,
  ])
  return {
    link: `${site()}/consulta`,
    operadores: ops.map((o) => ({ email: o.email as string, nome: o.nome as string, master: o.master as boolean,
      ve_todos: o.ve_todos as boolean, entrou: o.entrou as boolean })),
    remetentes: envios.map((e) => ({ email: e.email as string, nome: e.nome as string, total: e.total as number })),
  }
})

export const adicionarOperador = createServerFn({ method: 'POST' })
  .middleware([comMaster])
  .validator(z.object({ email: emailSchema, nome: z.string().trim().max(120).optional() }))
  .handler(async ({ data, context }) => {
    const nome = data.nome || data.email.split('@')[0]
    const [novo] = await db()`
      insert into app.operadores (email, nome) values (${data.email}, ${nome})
      on conflict (email) do update set ativo = true, master = false, ve_todos = false where not app.operadores.ativo
      returning email`
    if (!novo) throw new Error('Este e-mail já é de um operador ativo.')
    await registrar(context.perfil, `Adicionou o operador ${data.email}`)
    await enviarLinkSenha(data.email, true)
  })

export const mudarOperador = createServerFn({ method: 'POST' })
  .middleware([comMaster])
  .validator(z.object({ email: emailSchema, acao: z.enum(['ve_todos', 'so_dele', 'promover', 'excluir']) }))
  .handler(async ({ data, context }) => {
    if (data.email === context.perfil.email) throw new Error('Use o menu de engrenagem para excluir a própria conta.')
    const campos = {
      ve_todos: { ve_todos: true }, so_dele: { ve_todos: false }, promover: { master: true },
      excluir: { ativo: false, master: false, ve_todos: false, user_id: null },
    }[data.acao]
    const [antes] = await db()`select user_id from app.operadores where email = ${data.email} and ativo`
    if (!antes) throw new Error('Operador não encontrado.')
    await db()`update app.operadores set ${db()(campos)} where email = ${data.email}`
        const verbo = { ve_todos: 'Liberou a visão completa para', so_dele: 'Limitou a visão de', promover: 'Promoveu a MASTER', excluir: 'Excluiu o acesso de' }[data.acao]
    await registrar(context.perfil, `${verbo} ${data.email}`)
    if (data.acao === 'excluir' && antes.user_id) await apagarLogin(antes.user_id)
  })

export const excluirMinhaConta = createServerFn({ method: 'POST' }).middleware([comPerfil]).handler(async ({ context }) => {
  const p = context.perfil
  await db().begin(async (tx) => {
    const masters = await tx`select email from app.operadores where master and ativo for update`
    if (p.master && masters.length === 1) throw new Error('Você é o único MASTER. Promova outra pessoa antes de sair.')
    await tx`update app.operadores set ativo = false, master = false, ve_todos = false, user_id = null where email = ${p.email}`
  })
  await registrar(p, `Excluiu a própria conta (${p.email})`)
  await apagarLogin(p.user_id)
})

// ---------- Configurações ----------

export const lerConfiguracoes = createServerFn().middleware([comMaster]).handler(async () => {
  const sql = db()
  const [[c], coords, nots] = await Promise.all([
    sql`select email_institucional, ultima_verificacao from app.configuracao`,
    sql`select id, nome, regiao, email from app.coordenadores where ativo order by id`,
    sql`select id, tipo, destinatario, assunto, status, erro, criado_em from app.notificacoes order by id desc limit 100`,
  ])
  return {
    email_institucional: c.email_institucional as string, ultima_verificacao: c.ultima_verificacao as Date | null,
    coordenadores: coords.map((o) => ({ id: o.id as number, nome: o.nome as string, regiao: o.regiao as string, email: o.email as string })),
    notificacoes: nots.map((n) => ({ id: Number(n.id), destinatario: n.destinatario as string, assunto: n.assunto as string,
      status: n.status as string, erro: n.erro as string | null, criado_em: n.criado_em as Date })),
  }
})

export const salvarConfiguracoes = createServerFn({ method: 'POST' })
  .middleware([comMaster])
  .validator(z.object({ email_institucional: emailSchema,
    coordenadores: z.array(z.object({ id: z.number().int(), email: emailSchema })).max(50) }))
  .handler(async ({ data, context }) => {
    await db().begin(async (tx) => {
      await tx`update app.configuracao set email_institucional = ${data.email_institucional}`
      for (const c of data.coordenadores) await tx`update app.coordenadores set email = ${c.email} where id = ${c.id}`
    })
    await registrar(context.perfil, 'Alterou os e-mails das configurações')
  })

