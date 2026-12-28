import { useMutation } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Pagina } from '~/components/layout'
import { Aviso, Botao, Campo, Cartao, Titulo, mensagem } from '~/components/ui'
import { navegador } from '~/lib/supabase'
import { pedirLinkSenha } from '~/server/publico'

export const Route = createFileRoute('/entrar')({ component: Entrar })

function Entrar() {
  const ir = useNavigate()
  const [modo, setModo] = useState<'login' | 'link' | 'mfa'>('login')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [codigo, setCodigo] = useState('')
  const painel = () => ir({ to: '/admin' })

  const login = useMutation({
    mutationFn: async () => {
      const { auth } = navegador()
      const { error } = await auth.signInWithPassword({ email: email.trim(), password: senha })
      if (error) throw new Error(error.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos.' : error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar agora. Tente de novo.')
      const { data } = await auth.mfa.getAuthenticatorAssuranceLevel()
      return data?.nextLevel === 'aal2' && data.currentLevel !== 'aal2'
    },
    onSuccess: (pedeCodigo) => (pedeCodigo ? setModo('mfa') : painel()),
  })
  const mfa = useMutation({
    mutationFn: async () => {
      const { auth } = navegador()
      const { data } = await auth.mfa.listFactors()
      const { error } = await auth.mfa.challengeAndVerify({ factorId: data?.totp[0]?.id ?? '', code: codigo })
      if (error) throw new Error('Código incorreto. Confira no aplicativo autenticador.')
    },
    onSuccess: painel,
  })
  const link = useMutation({ mutationFn: () => pedirLinkSenha({ data: email }) })
  const campoEmail = <Campo rotulo="E-mail"><input className="campo" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>

  return (
    <Pagina estreita>
      <div className="mx-auto max-w-md">
        <Titulo sobre="Área administrativa" titulo={{ login: 'Entrar', link: 'Criar ou recuperar senha', mfa: 'Verificação em duas etapas' }[modo]} />
        <Cartao>
          {modo === 'login' && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); login.mutate() }}>
              {campoEmail}
              <Campo rotulo="Senha"><input className="campo" type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>
              {login.isError && <Aviso>{mensagem(login.error)}</Aviso>}
              <Botao type="submit" className="w-full" disabled={login.isPending}>{login.isPending ? 'Entrando…' : 'Entrar'}</Botao>
              <button type="button" onClick={() => setModo('link')} className="min-h-11 w-full text-sm font-semibold underline">Primeiro acesso ou esqueci a senha</button>
            </form>
          )}
          {modo === 'link' && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); link.mutate() }}>
              <p className="text-apoio">Informe seu e-mail de trabalho. Se ele estiver autorizado, você receberá um link para criar a senha.</p>
              {campoEmail}
              {link.isError && <Aviso>{mensagem(link.error)}</Aviso>}
              {link.isSuccess && <Aviso tipo="ok">Se o e-mail estiver autorizado, o link chegará em instantes.</Aviso>}
              <Botao type="submit" className="w-full" disabled={link.isPending}>Receber link</Botao>
              <button type="button" onClick={() => setModo('login')} className="min-h-11 w-full text-sm font-semibold underline">Voltar para o login</button>
            </form>
          )}
          {modo === 'mfa' && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); mfa.mutate() }}>
              <Campo rotulo="Código do aplicativo autenticador"><input className="campo font-mono text-xl tracking-[0.4em]" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} /></Campo>
              {mfa.isError && <Aviso>{mensagem(mfa.error)}</Aviso>}
              <Botao type="submit" className="w-full" disabled={mfa.isPending}>Confirmar</Botao>
            </form>
          )}
        </Cartao>
      </div>
    </Pagina>
  )
}
