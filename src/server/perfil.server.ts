import { getRequestHeader } from '@tanstack/react-start/server'
import { supa } from './base.server'
import { db } from './db.server'

export type Perfil = { email: string; nome: string; master: boolean; ve_todos: boolean; user_id: string }

export async function lerPerfil(): Promise<Perfil> {
  const token = getRequestHeader('x-acesso')
  if (!token) throw new Error('SEM_LOGIN')
  const { data, error } = await supa().auth.getUser(token)
  const u = data?.user
  if (error || !u?.email || !u.email_confirmed_at) throw new Error('SEM_LOGIN')

  // Quem ativou a verificação em duas etapas precisa tê-la concluído nesta sessão.
  const { aal } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
  if (u.factors?.some((f) => f.status === 'verified') && aal !== 'aal2') throw new Error('SEM_LOGIN')

  const email = u.email.toLowerCase()
  const sql = db()
  // Coordenador entra como operador aprovado; quem teve o acesso excluído (ativo = false) não volta sozinho.
  await sql`
    insert into app.operadores (email, nome)
    select email, nome from app.coordenadores where email = ${email} and ativo
    on conflict (email) do nothing`
  const [o] = await sql`
    update app.operadores set user_id = ${u.id} where email = ${email} and ativo
    returning email, nome, master, ve_todos`
  if (!o) throw new Error('SEM_ACESSO')
  return { ...(o as Omit<Perfil, 'user_id'>), user_id: u.id }
}
