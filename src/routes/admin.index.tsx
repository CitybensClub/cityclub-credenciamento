import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ChevronRight, CircleCheck, CircleX, Clock, Inbox, Layers, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Aviso, Botao, Etiqueta, Situacao, data, mensagem } from '~/components/ui'
import { nomeAdministradora, type StatusId } from '~/lib/constantes'
import { mascaraCnpj } from '~/lib/validacao'
import { listarCredenciamentos } from '~/server/admin'

export const Route = createFileRoute('/admin/')({ component: Lista })

const CARDS = [[null, 'Todos', Layers], ['recebido', 'Recebido', Inbox], ['em_analise', 'Em análise', Clock], ['aprovado', 'Aprovado', CircleCheck], ['reprovado', 'Reprovado', CircleX]] as const

function Lista() {
  const [texto, setTexto] = useState('')
  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<StatusId | null>(null)
  const [pagina, setPagina] = useState(0)
  useEffect(() => { const t = setTimeout(() => { setBusca(texto); setPagina(0) }, 300); return () => clearTimeout(t) }, [texto])
  const q = useQuery({
    queryKey: ['lista', busca, status, pagina], placeholderData: keepPreviousData, refetchInterval: 60_000,
    queryFn: () => listarCredenciamentos({ data: { busca, status, pagina } }),
  })
  const total = Object.values(q.data?.contagem ?? {}).reduce((a, b) => a + b, 0)
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="sobretitulo mb-3">Credenciamentos</p>
          <h1 className="text-2xl font-bold">Solicitações recebidas</h1>
          <p className="mt-1 text-apoio">{total} {total === 1 ? 'cadastro' : 'cadastros'} no total</p>
        </div>
        <label className="relative w-full sm:w-80">
          <span className="sr-only">Buscar</span>
          <Search size={18} className="absolute top-3 left-3.5 text-apoio" />
          <input type="search" className="campo !pl-11" placeholder="CPF, sócio, CNPJ ou protocolo" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {CARDS.map(([id, nome, Icone]) => {
          const on = status === id
          return (
            <button key={nome} type="button" aria-pressed={on} onClick={() => { setStatus(id); setPagina(0) }}
              className={`rounded-2xl border-2 bg-preto p-4 text-left text-white max-lg:first:col-span-2 ${on ? 'border-amarelo' : 'border-preto dark:border-borda'}`}>
              <span className={`flex items-center justify-between gap-2 ${on ? 'text-amarelo' : 'text-white/75'}`}><Icone size={20} /><span className="text-xs font-semibold tracking-wider uppercase">{nome}</span></span>
              <span className={`mt-3 block font-titulo text-3xl font-bold tabular-nums ${on ? 'text-amarelo' : ''}`}>{id ? q.data?.contagem[id] ?? 0 : total}</span>
            </button>
          )
        })}
      </div>
      {q.isError && <Aviso>{mensagem(q.error)}</Aviso>}
      {q.data && (q.data.linhas.length === 0 ? (
        <p className="rounded-2xl border border-borda p-10 text-center text-apoio">{busca || status ? 'Nenhum credenciamento encontrado com este filtro.' : 'Nenhum credenciamento por aqui ainda.'}</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-borda bg-cartao">
          <table className="w-full text-sm max-md:block">
            <thead className="bg-suave text-left max-md:hidden"><tr>{['Protocolo', 'Empresa', 'CNPJ', 'Sócio administrador', 'Administradoras', 'Envio', 'Situação', ''].map((t) => <th key={t} className="rotulo px-4 py-3">{t}</th>)}</tr></thead>
            <tbody className="divide-y divide-borda max-md:block">
              {q.data.linhas.map((l) => (
                <tr key={l.id} className="relative hover:bg-suave max-md:block max-md:space-y-1.5 max-md:p-4 md:[&>td]:px-4 md:[&>td]:py-4">
                  <td className="max-md:block"><Link to="/admin/$id" params={{ id: l.id }} className="font-mono whitespace-nowrap underline decoration-amarelo decoration-2 underline-offset-4 after:absolute after:inset-0">{l.protocolo}</Link></td>
                  <td className="max-md:block"><strong className="block">{l.nome_fantasia}</strong><span className="text-apoio">{l.razao_social}</span></td>
                  <td className="font-mono whitespace-nowrap text-apoio max-md:block">{mascaraCnpj(l.cnpj)}</td>
                  <td className="text-apoio max-md:block">{l.socio}</td>
                  <td className="max-md:block"><span className="flex max-w-52 flex-wrap gap-1">{l.administradoras.map((a) => <Etiqueta key={a}>{nomeAdministradora(a)}</Etiqueta>)}</span></td>
                  <td className="text-apoio tabular-nums max-md:block">{data(l.criado_em)}</td>
                  <td className="max-md:block"><Situacao status={l.status} /></td>
                  <td className="max-md:hidden"><ChevronRight size={18} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {(pagina > 0 || q.data?.temMais) && (
        <div className="mt-4 flex justify-between">
          <Botao variante="contorno" disabled={!pagina} onClick={() => setPagina(pagina - 1)}>Anteriores</Botao>
          <Botao variante="contorno" disabled={!q.data?.temMais} onClick={() => setPagina(pagina + 1)}>Próximos</Botao>
        </div>
      )}
    </>
  )
}
