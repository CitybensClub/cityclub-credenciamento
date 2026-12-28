import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Aviso, Botao, Campo, Cartao, Titulo, data, mensagem } from '~/components/ui'
import { lerConfiguracoes, salvarConfiguracoes } from '~/server/admin'

export const Route = createFileRoute('/admin/configuracoes')({ component: Configuracoes })
type C = Awaited<ReturnType<typeof lerConfiguracoes>>

function Configuracoes() {
  const q = useQuery({ queryKey: ['config'], queryFn: () => lerConfiguracoes(), refetchOnWindowFocus: false })
  if (q.isPending) return <p className="text-apoio">Carregando…</p>
  if (q.isError) return <Aviso>{mensagem(q.error)}</Aviso>
  return (
    <>
      <Titulo sobre="Painel master" titulo="Configurações">Destinatários das notificações e e-mails dos coordenadores regionais.</Titulo>
      <div className="space-y-5">
        <Emails c={q.data} />
        <Cartao>
          <h2 className="text-lg font-bold">Histórico de notificações</h2>
          <p className="mt-1 mb-4 text-sm text-apoio">Últimos 100 e-mails. {q.data.ultima_verificacao ? `Última verificação dos alertas de 48 horas: ${data(q.data.ultima_verificacao)}.` : 'Os alertas de 48 horas ainda não foram verificados.'}</p>
          {q.data.notificacoes.length === 0 ? <p className="text-apoio">Nenhum e-mail enviado ainda.</p> : (
            <ul className="divide-y divide-borda">
              {q.data.notificacoes.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                  <div className="min-w-0"><p className="font-medium break-words">{n.assunto}</p><p className="break-all text-apoio">{n.destinatario} · {data(n.criado_em)}</p>{n.erro && <p className="break-all text-perigo">{n.erro}</p>}</div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${n.status === 'enviado' ? 'bg-sucesso-suave text-sucesso' : 'bg-perigo-suave text-perigo'}`}>{n.status === 'enviado' ? 'Enviado' : 'Falhou'}</span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  )
}

function Emails({ c }: { c: C }) {
  const qc = useQueryClient()
  const [inst, setInst] = useState(c.email_institucional)
  const [coords, setCoords] = useState(c.coordenadores)
  const salvar = useMutation({
    mutationFn: () => salvarConfiguracoes({ data: { email_institucional: inst, coordenadores: coords.map(({ id, email }) => ({ id, email })) } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config'] }),
  })
  return (
    <Cartao>
      <form onSubmit={(e) => { e.preventDefault(); salvar.mutate() }}>
        <Campo rotulo="E-mail institucional de credenciamento" ajuda="Recebe todas as notificações de novos credenciamentos e os alertas de 48 horas." className="max-w-lg"><input className="campo" type="email" required value={inst} onChange={(e) => setInst(e.target.value)} /></Campo>
        <h2 className="mt-7 border-t border-borda pt-6 text-lg font-bold">E-mail de cada coordenador</h2>
        <p className="mt-1 mb-5 text-sm text-apoio">O coordenador selecionado no formulário recebe a notificação do credenciamento dele.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {coords.map((o) => <Campo key={o.id} rotulo={`${o.nome} · ${o.regiao}`}><input className="campo" type="email" required value={o.email} onChange={(e) => setCoords(coords.map((x) => (x.id === o.id ? { ...x, email: e.target.value } : x)))} /></Campo>)}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4"><Botao type="submit" disabled={salvar.isPending}>Salvar e-mails</Botao>{salvar.isSuccess && <Aviso tipo="ok">E-mails salvos.</Aviso>}{salvar.isError && <Aviso>{mensagem(salvar.error)}</Aviso>}</div>
      </form>
    </Cartao>
  )
}
