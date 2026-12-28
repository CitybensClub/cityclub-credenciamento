import { createServerFn } from '@tanstack/react-start'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { nomeAdministradora } from '~/lib/constantes'
import { arquivosSchema, limparCnpj } from '~/lib/validacao'
import { conferirArquivos, hmac, ip, limitar, vincularArquivos } from './base.server'
import { db } from './db.server'
import { emailsInternos, enviar, site } from './email.server'

const COOKIE = 'cc_consulta'
const MAX_TENTATIVAS = 5
const BLOQUEADO = 'Muitas tentativas incorretas. Aguarde 30 minutos e peça um novo código.'

async function bloqueado(chave: string) {
  const [b] = await db()`
    select 1 from app.consulta_acessos
    where chave = ${chave} and tentativas >= ${MAX_TENTATIVAS} and criado_em > now() - interval '30 minutes' limit 1`
  return !!b
}

/** Responde sempre do mesmo jeito, exista ou não o cadastro. */
export const pedirCodigo = createServerFn({ method: 'POST' })
  .validator(z.string().trim().min(5).max(30))
  .handler(async ({ data }) => {
    const pausa = new Promise((r) => setTimeout(r, 1500))
    const id = limparCnpj(data)
    const chave = hmac('consulta:' + id)
    await limitar('codigo-ip', ip(), 20)
    await limitar('codigo', id, 6)
    if (await bloqueado(chave)) throw new Error(BLOQUEADO)

    const [c] = await db()`
      select id, email, protocolo from app.credenciamentos
      where cnpj = ${id} or replace(protocolo, '-', '') = ${id}
      order by criado_em desc limit 1`
    const codigo = String(randomInt(1_000_000)).padStart(6, '0')
    const [a] = await db()`insert into app.consulta_acessos ${db()({
      chave, credenciamento_id: c?.id ?? null, codigo_hash: hmac('codigo:' + codigo),
      expira_em: new Date(Date.now() + 10 * 60_000),
    })} returning id`
    if (c) {
      await Promise.all([
        enviar([c.email], {
          tipo: 'codigo_consulta', credenciamento_id: c.id, assunto: 'Seu código de acesso CityClub',
          titulo: 'Código de acesso', destaque: codigo,
          linhas: ['Use este código para consultar seu credenciamento. Ele vale por 10 minutos.', 'Não compartilhe o código com ninguém.'],
        }),
        db()`insert into app.consulta_historico ${db()({ credenciamento_id: c.id, acao: 'codigo_solicitado', ip: ip() })}`,
      ])
    }
    await pausa
    return { acesso: a.id as string }
  })

export const confirmarCodigo = createServerFn({ method: 'POST' })
  .validator(z.object({ acesso: z.uuid(), codigo: z.string().regex(/^\d{6}$/, 'Digite os 6 números') }))
  .handler(async ({ data }) => {
    await limitar('confirmar-ip', ip(), 40)
    const sql = db()
    // A tentativa é contada antes da comparação, para não haver corrida entre pedidos simultâneos.
    const [a] = await sql`
      update app.consulta_acessos set tentativas = tentativas + 1
      where id = ${data.acesso} and not usado and expira_em > now() and tentativas < ${MAX_TENTATIVAS}
      returning *`
    if (!a) {
      const [x] = await sql`select tentativas from app.consulta_acessos where id = ${data.acesso}`
      throw new Error(x?.tentativas >= MAX_TENTATIVAS ? BLOQUEADO : 'Código inválido ou expirado.')
    }
    const certo = timingSafeEqual(Buffer.from(a.codigo_hash), Buffer.from(hmac('codigo:' + data.codigo)))
    if (!certo || !a.credenciamento_id)
      throw new Error(a.tentativas >= MAX_TENTATIVAS ? BLOQUEADO : 'Código inválido ou expirado.')

    const usado = await sql`
      update app.consulta_acessos set usado = true, tentativas = 0 where id = ${a.id} and not usado returning 1`
    if (!usado.length) throw new Error('Código inválido ou expirado.')
    const token = randomBytes(32).toString('base64url')
    await sql`
      insert into app.consulta_sessoes (token_hash, cnpj, email, expira_em)
      select ${hmac('sessao:' + token)}, cnpj, email, now() + interval '2 hours'
      from app.credenciamentos where id = ${a.credenciamento_id}`
    await sql`insert into app.consulta_historico ${sql({ credenciamento_id: a.credenciamento_id, acao: 'acesso', ip: ip() })}`
    setCookie(COOKIE, token, {
      httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7200, secure: site().startsWith('https'),
    })
  })

async function sessao() {
  const token = getCookie(COOKIE)
  if (!token) return null
  const [s] = await db()`
    select cnpj, email from app.consulta_sessoes where token_hash = ${hmac('sessao:' + token)} and expira_em > now()`
  return (s as { cnpj: string; email: string } | undefined) ?? null
}

const mascararEmail = (e: string) => e.replace(/^(.).*(@.*)$/, '$1•••$2')

export const meuAndamento = createServerFn().handler(async () => {
  const s = await sessao()
  if (!s) return null
  const sql = db()
  const cs = await sql`
    select c.id, c.protocolo, c.status, c.nome_fantasia, c.cnpj, c.email, c.criado_em, o.nome as coordenador
    from app.credenciamentos c join app.coordenadores o on o.id = c.coordenador_id
    where c.cnpj = ${s.cnpj} and c.email = ${s.email} order by c.criado_em desc`
  const ids = cs.map((c) => c.id)
  const [ac, hi, pe, doc] = await Promise.all([
    sql`select credenciamento_id, administradora, status, atualizado_em from app.acompanhamentos where credenciamento_id in ${sql(ids)} order by administradora`,
    // Observações internas só aparecem quando a equipe marca "mostrar ao parceiro".
    sql`select id, credenciamento_id, administradora, tipo, status_novo, status_anterior, criado_em,
          case when visivel_parceiro then texto else '' end as texto
        from app.historico where credenciamento_id in ${sql(ids)}
          and (visivel_parceiro or status_novo is distinct from status_anterior) order by id desc`,
    sql`select id, credenciamento_id, administradora, descricao, status, criado_em from app.pendencias where credenciamento_id in ${sql(ids)} order by criado_em desc`,
    sql`select pendencia_id, nome from app.documentos where credenciamento_id in ${sql(ids)} and pendencia_id is not null order by criado_em`,
  ])
  return cs.map((c) => ({
    id: c.id as string, protocolo: c.protocolo as string, status: c.status as string,
    nome_fantasia: c.nome_fantasia as string, cnpj: `**.***.${c.cnpj.slice(5, 8)}/${c.cnpj.slice(8, 12)}-**`,
    email: mascararEmail(c.email), criado_em: c.criado_em as Date, coordenador: c.coordenador as string,
    acompanhamentos: ac.filter((a) => a.credenciamento_id === c.id).map((a) => ({
      administradora: a.administradora as string, status: a.status as string, atualizado_em: a.atualizado_em as Date })),
    historico: hi.filter((h) => h.credenciamento_id === c.id).map((h) => ({
      id: Number(h.id), administradora: h.administradora as string | null, status_novo: h.status_novo as string | null,
      texto: h.texto as string, criado_em: h.criado_em as Date })),
    pendencias: pe.filter((p) => p.credenciamento_id === c.id).map((p) => ({
      id: p.id as string, administradora: p.administradora as string | null, descricao: p.descricao as string,
      status: p.status as string, criado_em: p.criado_em as Date,
      arquivos: doc.filter((d) => d.pendencia_id === p.id).map((d) => d.nome as string) })),
  }))
})

export const responderPendencia = createServerFn({ method: 'POST' })
  .validator(z.object({ pendencia: z.uuid(), documentos: arquivosSchema }))
  .handler(async ({ data }) => {
    const s = await sessao()
    if (!s) throw new Error('Sua sessão terminou. Peça um novo código.')
    const sql = db()
    const [p] = await sql`
      select p.*, c.protocolo, c.nome_fantasia, o.email as coord_email
      from app.pendencias p join app.credenciamentos c on c.id = p.credenciamento_id
      join app.coordenadores o on o.id = c.coordenador_id
      where p.id = ${data.pendencia} and c.cnpj = ${s.cnpj} and c.email = ${s.email} and p.status <> 'concluida'`
    if (!p) throw new Error('Esta solicitação não está mais aberta.')
    const itens = await conferirArquivos(data.documentos)
    await sql.begin(async (tx) => {
      await vincularArquivos(tx, itens, p.credenciamento_id, p.id)
      await tx`update app.pendencias set status = 'enviada', enviado_em = now() where id = ${p.id}`
      await tx`insert into app.historico ${tx({
        credenciamento_id: p.credenciamento_id, administradora: p.administradora, tipo: 'pendencia_enviada',
        texto: `Documentos enviados: ${p.descricao}`, visivel_parceiro: true, autor_nome: 'Parceiro', autor_email: s.email })}`
    })
    await enviar([...(await emailsInternos()), p.coord_email], {
      tipo: 'pendencia_enviada', credenciamento_id: p.credenciamento_id, assunto: `Documentos recebidos ${p.protocolo}`,
      titulo: `${p.nome_fantasia} enviou os documentos`,
      linhas: [`Solicitação: ${p.descricao}`, `Administradora: ${nomeAdministradora(p.administradora)}`],
      botao: { texto: 'Abrir no painel', url: `${site()}/admin/${p.credenciamento_id}` },
    })
  })

export const sairConsulta = createServerFn({ method: 'POST' }).handler(async () => {
  const token = getCookie(COOKIE)
  if (token) await db()`delete from app.consulta_sessoes where token_hash = ${hmac('sessao:' + token)}`
  deleteCookie(COOKIE, { path: '/' })
})
