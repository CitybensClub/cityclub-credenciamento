import { createClient } from '@supabase/supabase-js'
import { getRequestHeader } from '@tanstack/react-start/server'
import { createHash, createHmac } from 'node:crypto'
import { MAX_ARQUIVOS, MAX_TOTAL } from '~/lib/constantes'
import { db, type Tx } from './db.server'

export const env = (nome: string) => {
  const v = process.env[nome]
  if (!v) throw new Error(`Variável ${nome} não configurada`)
  return v
}

export const supa = () =>
  createClient(env('VITE_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
export const arquivos = () => supa().storage.from('documentos')

export const hmac = (v: string) => createHmac('sha256', env('APP_SECRET')).update(v).digest('hex')
export const chaveCron = () => createHash('sha256').update('cron:' + env('APP_SECRET')).digest('hex')

export const ip = () =>
  getRequestHeader('x-nf-client-connection-ip') ?? getRequestHeader('x-forwarded-for')?.split(',')[0].trim() ?? 'local'

/** Limite de uso por hora. Lança erro quando passa do máximo. */
export async function limitar(acao: string, quem: string, maximo: number) {
  const [l] = await db()`
    insert into app.limites (chave, janela) values (${hmac(acao + ':' + quem)}, date_trunc('hour', now()))
    on conflict (chave, janela) do update set contagem = app.limites.contagem + 1
    returning contagem`
  if (l.contagem > maximo) throw new Error('Muitas tentativas. Aguarde um pouco e tente de novo.')
}

/** Confere no armazenamento os arquivos enviados e os vincula ao cadastro. */
export async function conferirArquivos(uris: string[]) {
  const unicos = [...new Set(uris)]
  if (!unicos.length || unicos.length > MAX_ARQUIVOS) throw new Error('Quantidade de arquivos inválida.')
  const registros = await db()`select file_uri, nome from app.uploads where file_uri in ${db()(unicos)}`
  if (registros.length !== unicos.length) throw new Error('Um dos arquivos expirou. Anexe novamente.')
  const itens = await Promise.all(
    registros.map(async (r) => {
      const { data, error } = await arquivos().info(r.file_uri)
      if (error || !data) throw new Error(`O arquivo ${r.nome} não terminou de ser enviado.`)
      return { file_uri: r.file_uri as string, nome: r.nome as string, tamanho: Number(data.size ?? 0), mime: data.contentType ?? 'application/octet-stream' }
    }),
  )
  if (itens.reduce((s, i) => s + i.tamanho, 0) > MAX_TOTAL) throw new Error('Os arquivos passam de 50 MB no total.')
  return itens
}

export async function vincularArquivos(
  tx: Tx, itens: Awaited<ReturnType<typeof conferirArquivos>>, credenciamento_id: string, pendencia_id: string | null,
) {
  for (const i of itens) {
    // O delete garante que um mesmo arquivo nunca seja vinculado a dois cadastros.
    const tomado = await tx`delete from app.uploads where file_uri = ${i.file_uri} returning 1`
    if (!tomado.length) throw new Error('Arquivo já utilizado.')
    await tx`insert into app.documentos ${tx({ ...i, credenciamento_id, pendencia_id })}`
  }
}
