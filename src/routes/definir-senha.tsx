import { useMutation } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Pagina } from '~/components/layout'
import { Aviso, Botao, Campo, Cartao, Titulo, mensagem } from '~/components/ui'
import { navegador } from '~/lib/supabase'

export const Route = createFileRoute('/definir-senha')({ component: DefinirSenha })

function DefinirSenha() {
  const ir = useNavigate()
  const [senha, setSenha] = useState('')
  const [repetir, setRepetir] = useState('')
  const [codigo, setCodigo] = useState('')
  const [confirmado, setConfirmado] = useState(false)
  const [pedeCodigo, setPedeCodigo] = useState(false)

  const salvar = useMutation({
    mutationFn: async () => {
      if (senha.length < 10) throw new Error('Use pelo menos 10 caracteres.')
      if (senha !== repetir) throw new Error('As senhas não são iguais.')
      const { auth } = navegador()
      if (!confirmado) {
        // O link só é consumido aqui, para que antivírus de e-mail não o invalidem ao abrir a página.
        const p = new URLSearchParams(location.hash.slice(1))
        const { error } = await auth.verifyOtp({ type: p.get('tipo') === 'invite' ? 'invite' : 'recovery', token_hash: p.get('token') ?? '' })
        if (error) throw new Error('Este link expirou ou já foi usado. Peça um novo em “Primeiro acesso ou esqueci a senha”.')
        setConfirmado(true)
        history.replaceState(null, '', location.pathname)
      }
      const { data: nivel } = await auth.mfa.getAuthenticatorAssuranceLevel()
      if (nivel?.nextLevel === 'aal2' && nivel.currentLevel !== 'aal2') {
        if (!codigo) { setPedeCodigo(true); throw new Error('Informe também o código do aplicativo autenticador.') }
        const { data } = await auth.mfa.listFactors()
        const r = await auth.mfa.challengeAndVerify({ factorId: data?.totp[0]?.id ?? '', code: codigo })
        if (r.error) throw new Error('Código do aplicativo autenticador incorreto.')
      }
      const { error } = await auth.updateUser({ password: senha })
      if (error && error.code !== 'same_password') throw new Error('Não foi possível salvar. Tente uma senha mais forte.')
    },
    onSuccess: () => ir({ to: '/admin' }),
  })

  return (
    <Pagina estreita>
      <div className="mx-auto max-w-md">
        <Titulo sobre="Área administrativa" titulo="Definir senha" />
        <Cartao>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); salvar.mutate() }}>
            <Campo rotulo="Nova senha" ajuda="Pelo menos 10 caracteres."><input className="campo" type="password" autoComplete="new-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>
            <Campo rotulo="Repita a senha"><input className="campo" type="password" autoComplete="new-password" required value={repetir} onChange={(e) => setRepetir(e.target.value)} /></Campo>
            {pedeCodigo && <Campo rotulo="Código do autenticador"><input className="campo font-mono" inputMode="numeric" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} /></Campo>}
            {salvar.isError && <Aviso>{mensagem(salvar.error)}</Aviso>}
            <Botao type="submit" className="w-full" disabled={salvar.isPending}>Salvar e entrar</Botao>
          </form>
        </Cartao>
      </div>
    </Pagina>
  )
}
