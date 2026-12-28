import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowUpRight, Copy, Eye, EyeOff, Mail, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import { Aviso, Botao, Campo, Cartao, Confirmar, Etiqueta, Titulo, mensagem } from '~/components/ui'
import { adicionarOperador, listarOperadores, mudarOperador } from '~/server/admin'
import { usePerfil } from './admin'

export const Route = createFileRoute('/admin/operadores')({ component: Operadores })
type Acao = 've_todos' | 'so_dele' | 'promover' | 'excluir'

function Operadores() {
  const qc = useQueryClient()
  const eu = usePerfil().data?.email
  const q = useQuery({ queryKey: ['operadores'], queryFn: () => listarOperadores() })
  const [email, setEmail] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [confirmar, setConfirmar] = useState<{ email: string; acao: 'promover' | 'excluir' } | null>(null)
  const recarregar = () => qc.invalidateQueries({ queryKey: ['operadores'] })
  const add = useMutation({ mutationFn: (d: { email: string; nome?: string }) => adicionarOperador({ data: d }), onSuccess: () => { setEmail(''); return recarregar() } })
  const mudar = useMutation({ mutationFn: (d: { email: string; acao: Acao }) => mudarOperador({ data: d }), onSuccess: () => { setConfirmar(null); return recarregar() } })
  if (q.isPending) return <p className="text-apoio">Carregando…</p>
  if (q.isError) return <Aviso>{mensagem(q.error)}</Aviso>
  return (
    <>
      <Titulo sobre="Equipe" titulo="Operadores">Cada operador vê apenas os credenciamentos vinculados ao e-mail dele. Use “Vê todos” para liberar a visão completa. O MASTER pode remover acessos e promover operadores.</Titulo>
      <div className="space-y-5">
        <Cartao className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0"><h2 className="rotulo !text-texto">Link de consulta do parceiro</h2><p className="mt-1.5 font-mono text-sm break-all">{q.data.link}</p><p className="mt-1.5 text-sm text-apoio">Link único para todos os parceiros. Use quando alguém perder o e-mail de acesso.</p></div>
          <Botao variante="contorno" onClick={() => navigator.clipboard.writeText(q.data.link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000) })}><Copy size={16} /> {copiado ? 'Copiado' : 'Copiar link'}</Botao>
        </Cartao>
        <Cartao>
          <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); add.mutate({ email }) }}>
            <Campo rotulo="E-mail do operador" className="grow basis-64"><input className="campo" type="email" required placeholder="nome@citybensclub.com.br" value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
            <Botao type="submit" disabled={add.isPending}><UserPlus size={16} /> Adicionar operador</Botao>
          </form>
          <p className="mt-3 text-sm text-apoio">A pessoa recebe um convite por e-mail para criar a senha.</p>
          {add.isError && <div className="mt-3"><Aviso>{mensagem(add.error)}</Aviso></div>}
          {add.isSuccess && <div className="mt-3"><Aviso tipo="ok">Operador adicionado. O envio do convite aparece em Configurações.</Aviso></div>}
        </Cartao>
        {mudar.isError && !confirmar && <Aviso>{mensagem(mudar.error)}</Aviso>}
        <Cartao className="!p-0">
          <h2 className="rotulo border-b border-borda px-5 py-4 !text-texto">Operadores ativos ({q.data.operadores.length})</h2>
          <ul className="divide-y divide-borda">
            {q.data.operadores.map((o) => (
              <li key={o.email} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <span className="grid size-10 place-items-center rounded-full bg-suave text-xs font-bold uppercase">{o.nome.slice(0, 2)}</span>
                <div className="min-w-0 grow basis-52"><p className="font-semibold">{o.nome}</p><p className="flex items-center gap-1.5 text-sm break-all text-apoio"><Mail size={14} className="shrink-0" /> {o.email}</p>{!o.entrou && <p className="text-sm text-apoio">Ainda não entrou</p>}</div>
                <div className="flex flex-wrap items-center gap-2">
                  {o.master ? <Etiqueta>Master</Etiqueta> : (
                    <>
                      <Botao variante="contorno" className="!text-xs" aria-pressed={o.ve_todos} disabled={mudar.isPending} onClick={() => mudar.mutate({ email: o.email, acao: o.ve_todos ? 'so_dele' : 've_todos' })}>{o.ve_todos ? <><Eye size={15} /> Vê todos</> : <><EyeOff size={15} /> Só os dele</>}</Botao>
                      <Botao variante="contorno" className="!text-xs" onClick={() => setConfirmar({ email: o.email, acao: 'promover' })}><ArrowUpRight size={15} /> Promover a master</Botao>
                    </>
                  )}
                  {o.email !== eu && <Botao variante="contorno" className="!text-xs" onClick={() => setConfirmar({ email: o.email, acao: 'excluir' })}><X size={15} /> Excluir acesso</Botao>}
                </div>
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao className="!p-0">
          <div className="border-b border-borda px-5 py-4"><h2 className="rotulo !text-texto">Quem fez o cadastro</h2><p className="mt-1 text-sm text-apoio">Pessoas que já enviaram credenciamentos e ainda não têm acesso. Ao liberar, elas veem só o que enviaram.</p></div>
          {q.data.remetentes.length === 0 ? <p className="px-5 py-6 text-sm text-apoio">Ninguém aguardando.</p> : (
            <ul className="divide-y divide-borda">
              {q.data.remetentes.map((r) => (
                <li key={r.email} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0"><p className="font-semibold">{r.nome}</p><p className="text-sm break-all text-apoio">{r.email} · {r.total} {r.total === 1 ? 'envio' : 'envios'}</p></div>
                  <Botao variante="contorno" className="!text-xs" disabled={add.isPending} onClick={() => add.mutate({ email: r.email, nome: r.nome })}><UserPlus size={15} /> Liberar acesso</Botao>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
      <Confirmar aberto={!!confirmar} fechar={() => { setConfirmar(null); mudar.reset() }} titulo={confirmar?.acao === 'promover' ? 'Promover a MASTER?' : 'Excluir acesso?'}
        texto={confirmar?.acao === 'promover' ? `${confirmar.email} poderá ver e administrar tudo, inclusive os operadores.` : `${confirmar?.email ?? ''} deixará de entrar no painel imediatamente. O histórico é mantido.`}
        acao={confirmar?.acao === 'promover' ? 'Promover' : 'Excluir acesso'} confirmar={() => confirmar && mudar.mutate(confirmar)} ocupado={mudar.isPending} erro={mudar.isError ? mensagem(mudar.error) : undefined} />
    </>
  )
}
