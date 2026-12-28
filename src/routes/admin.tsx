import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, Outlet, createFileRoute, useNavigate } from '@tanstack/react-router'
import { LogOut, Settings, ShieldCheck, UserX } from 'lucide-react'
import { useState } from 'react'
import { Cabecalho, Rodape } from '~/components/layout'
import { Botao, Confirmar, mensagem } from '~/components/ui'
import { navegador } from '~/lib/supabase'
import { excluirMinhaConta, meuPerfil } from '~/server/admin'

export const Route = createFileRoute('/admin')({ ssr: false, component: Admin })

export const usePerfil = () => useQuery({ queryKey: ['perfil'], queryFn: () => meuPerfil(), retry: false, staleTime: 60_000 })

function Admin() {
  const ir = useNavigate()
  const qc = useQueryClient()
  const perfil = usePerfil()
  const [excluir, setExcluir] = useState(false)
  async function sair() {
    await navegador().auth.signOut({ scope: 'local' })
    qc.clear()
    void ir({ to: '/entrar' })
  }
  const apagar = useMutation({ mutationFn: () => excluirMinhaConta(), onSuccess: sair })

  if (perfil.isPending) return <p className="p-10 text-center text-apoio">Carregando…</p>
  if (perfil.isError) {
    if (perfil.error.message === 'SEM_LOGIN') return <Navigate to="/entrar" />
    const semAcesso = perfil.error.message === 'SEM_ACESSO'
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-bold">{semAcesso ? 'Acesso não liberado' : 'Não foi possível abrir o painel'}</h1>
          <p className="mt-2 mb-6 text-apoio">{semAcesso ? 'Peça a um MASTER da CityClub para liberar o seu e-mail.' : mensagem(perfil.error)}</p>
          <Botao variante="contorno" onClick={() => (semAcesso ? sair() : perfil.refetch())}>{semAcesso ? 'Sair' : 'Tentar de novo'}</Botao>
        </div>
      </main>
    )
  }
  const abas = [['/admin', 'Credenciamentos'], ...(perfil.data.master ? [['/admin/operadores', 'Operadores'], ['/admin/configuracoes', 'Configurações']] : [])]

  return (
    <div className="flex min-h-dvh flex-col">
      <Cabecalho>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden text-xs font-semibold tracking-[0.2em] text-white/60 uppercase lg:block">Área administrativa</span>
          <span className="hidden max-w-56 truncate text-sm text-white/65 sm:block">{perfil.data.email}</span>
          <details className="relative">
            <summary aria-label="Minha conta" className="grid size-11 list-none place-items-center rounded-full border border-white/25 hover:border-amarelo [&::-webkit-details-marker]:hidden"><Settings size={17} /></summary>
            <div className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-borda bg-cartao py-2 text-texto shadow-xl">
              <p className="rotulo px-4 pt-2">Minha conta</p>
              <p className="truncate px-4 pb-3">{perfil.data.email}</p>
              <Link to="/admin/seguranca" className="flex min-h-11 items-center gap-3 border-t border-borda px-4 hover:bg-suave"><ShieldCheck size={18} /> Verificação em duas etapas</Link>
              <button type="button" onClick={() => setExcluir(true)} className="flex min-h-11 w-full items-center gap-3 border-t border-borda px-4 text-perigo hover:bg-perigo-suave"><UserX size={18} /> Excluir conta</button>
            </div>
          </details>
          <button type="button" onClick={sair} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold tracking-wide uppercase hover:border-amarelo"><LogOut size={16} /> Sair</button>
        </div>
      </Cabecalho>
      <main className="mx-auto w-full max-w-6xl grow px-4 py-8 sm:px-6">
        <nav className="mb-8 flex overflow-x-auto border-b border-borda">
          {abas.map(([to, nome]) => (
            <Link key={to} to={to} activeOptions={{ exact: to === '/admin' }} className="inline-flex min-h-12 items-center border-b-2 border-transparent px-3 text-sm font-semibold tracking-wider whitespace-nowrap text-apoio uppercase sm:px-4" activeProps={{ className: '!border-amarelo !text-texto' }}>{nome}</Link>
          ))}
        </nav>
        <Outlet />
      </main>
      <Rodape />
      <Confirmar aberto={excluir} fechar={() => { setExcluir(false); apagar.reset() }} titulo="Excluir sua conta?" texto="Você perde o acesso ao painel imediatamente. Os credenciamentos e o histórico continuam guardados."
        acao="Excluir conta" confirmar={() => apagar.mutate()} ocupado={apagar.isPending} erro={apagar.isError ? mensagem(apagar.error) : undefined} />
    </div>
  )
}
