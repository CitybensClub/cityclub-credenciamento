import { createMiddleware } from '@tanstack/react-start'
import { navegador } from '~/lib/supabase'
import { lerPerfil, type Perfil } from './perfil.server'

/** Envia o token do login e confere o perfil no servidor a cada chamada. */
export const comPerfil = createMiddleware({ type: 'function' })
  .client(async ({ next }) => {
    const { data } = await navegador().auth.getSession()
    return next({ headers: { 'x-acesso': data.session?.access_token ?? '' } })
  })
  .server(async ({ next }) => next({ context: { perfil: (await lerPerfil()) as Perfil } }))

export const comMaster = createMiddleware({ type: 'function' })
  .middleware([comPerfil])
  .server(async ({ next, context }) => {
    if (!context.perfil.master) throw new Error('Ação exclusiva do MASTER.')
    return next()
  })
