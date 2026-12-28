import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Aviso, Botao, Campo, Cartao, Titulo, mensagem } from '~/components/ui'
import { navegador } from '~/lib/supabase'

export const Route = createFileRoute('/admin/seguranca')({ component: Seguranca })

function Seguranca() {
  const qc = useQueryClient()
  const [codigo, setCodigo] = useState('')
  const fatores = useQuery({ queryKey: ['mfa'], queryFn: async () => (await navegador().auth.mfa.listFactors()).data })
  const ativo = fatores.data?.totp[0]
  const recarregar = () => qc.invalidateQueries({ queryKey: ['mfa'] })
  const iniciar = useMutation({
    mutationFn: async () => {
      const { mfa } = navegador().auth
      for (const f of fatores.data?.all ?? []) if (f.status === 'unverified') await mfa.unenroll({ factorId: f.id })
      const { data, error } = await mfa.enroll({ factorType: 'totp', friendlyName: `CityClub ${Date.now()}` })
      if (error) throw new Error('Não foi possível iniciar a ativação.')
      return data
    },
  })
  const confirmar = useMutation({
    mutationFn: async () => {
      const { error } = await navegador().auth.mfa.challengeAndVerify({ factorId: iniciar.data!.id, code: codigo })
      if (error) throw new Error('Código incorreto. Tente o próximo código do aplicativo.')
    },
    onSuccess: () => { iniciar.reset(); setCodigo(''); return recarregar() },
  })
  const desativar = useMutation({
    mutationFn: async () => {
      const { error } = await navegador().auth.mfa.unenroll({ factorId: ativo!.id })
      if (error) throw new Error('Não foi possível desativar.')
      await navegador().auth.refreshSession()
    },
    onSuccess: recarregar,
  })
  const erro = iniciar.error ?? confirmar.error ?? desativar.error
  return (
    <>
      <Titulo sobre="Minha conta" titulo="Verificação em duas etapas">Além da senha, o painel pede um código do aplicativo autenticador do seu celular.</Titulo>
      <Cartao className="max-w-xl space-y-4">
        {ativo ? (
          <><Aviso tipo="ok">Ativada nesta conta.</Aviso><Botao variante="contorno" disabled={desativar.isPending} onClick={() => desativar.mutate()}>Desativar</Botao></>
        ) : iniciar.data ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); confirmar.mutate() }}>
            <p>Abra o Google Authenticator, Microsoft Authenticator ou similar e leia o código abaixo.</p>
            <img src={iniciar.data.totp.qr_code} alt="Código QR para o aplicativo autenticador" className="size-48 rounded-xl bg-white p-2" />
            <p className="text-sm text-apoio">Sem câmera? Digite esta chave: <code className="font-mono break-all">{iniciar.data.totp.secret}</code></p>
            <Campo rotulo="Código do aplicativo"><input className="campo max-w-56 font-mono text-xl tracking-[0.4em]" inputMode="numeric" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} /></Campo>
            <Botao type="submit" disabled={confirmar.isPending}>Ativar</Botao>
          </form>
        ) : <Botao disabled={iniciar.isPending || fatores.isPending} onClick={() => iniciar.mutate()}>Começar ativação</Botao>}
        {erro && <Aviso>{mensagem(erro)}</Aviso>}
      </Cartao>
    </>
  )
}
