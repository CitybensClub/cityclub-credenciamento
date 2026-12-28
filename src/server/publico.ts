import { createServerFn } from '@tanstack/react-start'
import { randomUUID } from 'node:crypto'
import { TIPOS_ARQUIVO, extensao, nomeAdministradora } from '~/lib/constantes'
import { digitos, emailSchema, envioSchema, limparCnpj, mascaraCnpj, pedidoUploadSchema, type Endereco } from '~/lib/validacao'
import { arquivos, conferirArquivos, ip, limitar, vincularArquivos } from './base.server'
import { enviarLinkSenha } from './convites.server'
import { db } from './db.server'
import { emailsInternos, enviar, site } from './email.server'

export const listarCoordenadores = createServerFn().handler(async () => {
  const l = await db()`select id, nome, regiao from app.coordenadores where ativo order by id`
  return l.map((c) => ({ id: c.id as number, nome: c.nome as string, regiao: c.regiao as string }))
})

/** Autoriza o envio direto de um arquivo para a pasta privada. */
export const autorizarUpload = createServerFn({ method: 'POST' })
  .validator(pedidoUploadSchema)
  .handler(async ({ data }) => {
    await limitar('upload', ip(), 150)
    const ext = extensao(data.nome)
    const file_uri = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`
    const { data: s, error } = await arquivos().createSignedUploadUrl(file_uri)
    if (error) throw new Error('Não foi possível preparar o envio do arquivo.')
    await db()`insert into app.uploads (file_uri, nome) values (${file_uri}, ${data.nome})`
    return { file_uri, token: s.token, mime: TIPOS_ARQUIVO[ext] }
  })

const limparEndereco = (e: Endereco) => ({ ...e, cep: digitos(e.cep) })

export const enviarCredenciamento = createServerFn({ method: 'POST' })
  .validator(envioSchema)
  .handler(async ({ data }) => {
    await limitar('envio', ip(), 10)
    const sql = db()
    const [coord] = await sql`select nome, email from app.coordenadores where id = ${data.coordenador_id} and ativo`
    if (!coord) throw new Error('Coordenador inválido.')
    const itens = await conferirArquivos(data.documentos)

    const { id, protocolo } = await sql.begin(async (tx) => {
      const [seq] = await tx`
        insert into app.protocolo_seq (ano, ultimo)
        values (extract(year from now() at time zone 'America/Sao_Paulo')::int, 1)
        on conflict (ano) do update set ultimo = app.protocolo_seq.ultimo + 1 returning ano, ultimo`
      const protocolo = `CC-${seq.ano}-${String(seq.ultimo).padStart(4, '0')}`
      const e = data.empresa
      const [c] = await tx`insert into app.credenciamentos ${tx({
        protocolo,
        socios: tx.json(data.socios.map((s) => ({ ...s, cpf: digitos(s.cpf), celular: digitos(s.celular), endereco: limparEndereco(s.endereco) }))),
        razao_social: e.razao_social, nome_fantasia: e.nome_fantasia, cnpj: limparCnpj(e.cnpj),
        inscricao_municipal: e.inscricao_municipal, endereco: tx.json(limparEndereco(e.endereco)),
        telefone: digitos(e.telefone), email: e.email, coordenador_id: data.coordenador_id,
        enviado_por_nome: data.enviado_por.nome, enviado_por_email: data.enviado_por.email,
      })} returning id`
      for (const administradora of data.administradoras)
        await tx`insert into app.acompanhamentos ${tx({ credenciamento_id: c.id, administradora })}`
      await vincularArquivos(tx, itens, c.id, null)
      await tx`insert into app.historico ${tx({
        credenciamento_id: c.id, tipo: 'envio', status_novo: 'recebido', texto: 'Credenciamento enviado',
        visivel_parceiro: true, autor_nome: data.enviado_por.nome, autor_email: data.enviado_por.email,
      })}`
      return { id: c.id as string, protocolo }
    })

    const resumo = [
      `Empresa: ${data.empresa.razao_social} (CNPJ ${mascaraCnpj(data.empresa.cnpj)})`,
      `Coordenador: ${coord.nome}`,
      `Administradoras: ${data.administradoras.map(nomeAdministradora).join(', ')}`,
    ]
    await Promise.all([
      enviar([...(await emailsInternos()), coord.email], {
        tipo: 'novo_credenciamento', credenciamento_id: id, assunto: `Novo credenciamento ${protocolo}`,
        titulo: `Novo credenciamento: ${data.empresa.nome_fantasia}`, linhas: [`Protocolo ${protocolo}`, ...resumo],
        botao: { texto: 'Abrir no painel', url: `${site()}/admin/${id}` },
      }),
      enviar([data.empresa.email], {
        tipo: 'confirmacao_parceiro', credenciamento_id: id, assunto: `Recebemos seu credenciamento ${protocolo}`,
        titulo: 'Recebemos seu credenciamento', destaque: protocolo,
        linhas: ['Guarde o número do protocolo abaixo. Você acompanha o andamento no portal de consulta.'],
        botao: { texto: 'Acompanhar', url: `${site()}/consulta` },
      }),
    ])
    return { protocolo }
  })

/** Primeiro acesso e recuperação de senha. A resposta é sempre a mesma, exista ou não o e-mail. */
export const pedirLinkSenha = createServerFn({ method: 'POST' })
  .validator(emailSchema)
  .handler(async ({ data: email }) => {
    await limitar('senha-ip', ip(), 15)
    await limitar('senha', email, 4)
    const [autorizado] = await db()`
      select 1 from app.operadores where email = ${email} and ativo
      union select 1 from app.coordenadores c where email = ${email} and ativo
        and not exists (select 1 from app.operadores o where o.email = c.email and not o.ativo)`
    if (autorizado) await enviarLinkSenha(email, false)
  })
