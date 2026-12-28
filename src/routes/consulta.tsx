import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowRight, LogOut, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Anexos, prontos, type Anexo } from '~/components/anexos'
import { Pagina } from '~/components/layout'
import { Aviso, Botao, Campo, Cartao, Etiqueta, Situacao, Titulo, data, mensagem } from '~/components/ui'
import { nomeAdministradora, nomeStatus } from '~/lib/constantes'
import { confirmarCodigo, meuAndamento, pedirCodigo, responderPendencia, sairConsulta } from '~/server/consulta'

export const Route = createFileRoute('/consulta')({ component: Consulta })

function Consulta() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['andamento'], queryFn: () => meuAndamento() })
  const sair = useMutation({ mutationFn: () => sairConsulta(), onSuccess: () => qc.setQueryData(['andamento'], null) })
  return (
    <Pagina estreita>
      <Titulo sobre="Portal de consulta" titulo="Acompanhe seu credenciamento">
        Consulte o andamento por administradora e envie os documentos solicitados.
        {!q.data && ' Nenhum dado é exibido antes da confirmação do código enviado ao e-mail cadastrado.'}
      </Titulo>
      {q.isPending ? <p className="text-apoio">Carregando…</p> : q.data ? (
        <div className="space-y-6">
          {q.data.map((c) => <Processo key={c.id} c={c} />)}
          <Botao variante="contorno" onClick={() => sair.mutate()}><LogOut size={16} /> Encerrar consulta</Botao>
        </div>
      ) : <Identificacao />}
    </Pagina>
  )
}

function Identificacao() {
  const qc = useQueryClient()
  const [id, setId] = useState('')
  const [codigo, setCodigo] = useState('')
  const pedir = useMutation({ mutationFn: () => pedirCodigo({ data: id }), onSuccess: () => { setCodigo(''); entrar.reset() } })
  const entrar = useMutation({
    mutationFn: () => confirmarCodigo({ data: { acesso: pedir.data!.acesso, codigo } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['andamento'] }),
  })
  return (
    <div className="space-y-5">
      <Cartao>
        {!pedir.data ? (
          <form onSubmit={(e) => { e.preventDefault(); pedir.mutate() }}>
            <div className="flex flex-wrap items-end gap-3">
              <Campo rotulo="CNPJ da empresa ou número do protocolo" className="min-w-0 grow basis-72">
                <input className="campo" required minLength={5} maxLength={30} placeholder="00.000.000/0000-00 ou CC-2026-0001" value={id} onChange={(e) => setId(e.target.value)} />
              </Campo>
              <Botao type="submit" variante="preto" disabled={pedir.isPending}>{pedir.isPending ? 'Enviando…' : 'Continuar'} <ArrowRight size={16} className="text-amarelo" /></Botao>
            </div>
            <p className="mt-3 text-sm text-apoio">Enviaremos um código de 6 dígitos para o e-mail cadastrado neste credenciamento.</p>
          </form>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); entrar.mutate() }}>
            <p className="mb-5">Se houver um cadastro para <strong>{id}</strong>, o código chegará em instantes ao e-mail da empresa. Ele vale por 10 minutos.</p>
            <div className="flex flex-wrap items-end gap-3">
              <Campo rotulo="Código de 6 dígitos" className="grow basis-56">
                <input className="campo font-mono text-xl tracking-[0.4em]" autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} />
              </Campo>
              <Botao type="submit" variante="preto" disabled={entrar.isPending}>Entrar <ArrowRight size={16} className="text-amarelo" /></Botao>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 text-sm font-semibold">
              <button type="button" className="min-h-11 underline" disabled={pedir.isPending} onClick={() => pedir.mutate()}>Enviar outro código</button>
              <button type="button" className="min-h-11 underline" onClick={() => pedir.reset()}>Trocar CNPJ ou protocolo</button>
            </div>
          </form>
        )}
        {(pedir.isError || entrar.isError) && <div className="mt-4"><Aviso>{mensagem(pedir.error ?? entrar.error)}</Aviso></div>}
      </Cartao>
      <Cartao className="flex gap-3 text-sm text-apoio">
        <ShieldCheck size={20} className="shrink-0 text-texto" />
        <p>O acesso é feito apenas com o e-mail já cadastrado no processo. Se o e-mail estiver desatualizado, fale com a equipe CityClub para atualização mediante validação de identidade. O portal não permite alterar o e-mail.</p>
      </Cartao>
    </div>
  )
}

type C = NonNullable<Awaited<ReturnType<typeof meuAndamento>>>[number]

function Processo({ c }: { c: C }) {
  const abertas = c.pendencias.filter((p) => p.status === 'aberta')
  return (
    <Cartao className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm">{c.protocolo}</p>
          <h2 className="mt-1 text-xl font-bold">{c.nome_fantasia}</h2>
          <p className="mt-1 text-sm text-apoio">CNPJ {c.cnpj} · {c.email} · Coordenador {c.coordenador}</p>
        </div>
        <Situacao status={c.status} />
      </header>
      {abertas.length > 0 && <Aviso tipo="info">{abertas.length === 1 ? 'Há um documento solicitado' : `Há ${abertas.length} documentos solicitados`} pela nossa equipe. Envie abaixo.</Aviso>}
      {c.pendencias.length > 0 && (
        <div><h3 className="rotulo mb-3">Documentos solicitados</h3><div className="space-y-3">{c.pendencias.map((p) => <Pendencia key={p.id} p={p} />)}</div></div>
      )}
      <div>
        <h3 className="rotulo mb-3">Andamento por administradora</h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {c.acompanhamentos.map((a) => (
            <li key={a.administradora} className="rounded-2xl border border-borda p-4">
              <div className="flex items-center justify-between gap-2"><strong>{nomeAdministradora(a.administradora)}</strong><Situacao status={a.status} /></div>
              <p className="mt-2 text-sm text-apoio">Atualizado em {data(a.atualizado_em)}</p>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="rotulo mb-3">Histórico</h3>
        <ol className="space-y-3 border-l-2 border-borda pl-4">
          {c.historico.map((h) => (
            <li key={h.id}>
              <p className="text-sm font-medium">{h.administradora && `${nomeAdministradora(h.administradora)}: `}{h.texto || nomeStatus(h.status_novo)}</p>
              <p className="text-sm text-apoio">{data(h.criado_em)}</p>
            </li>
          ))}
        </ol>
      </div>
    </Cartao>
  )
}

function Pendencia({ p }: { p: C['pendencias'][number] }) {
  const qc = useQueryClient()
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const enviar = useMutation({
    mutationFn: () => responderPendencia({ data: { pendencia: p.id, documentos: anexos.map((a) => a.uri!) } }),
    onSuccess: () => { setAnexos([]); return qc.invalidateQueries({ queryKey: ['andamento'] }) },
  })
  return (
    <div className="rounded-2xl border border-borda p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-medium break-words whitespace-pre-line">{p.descricao}</p>
        <Etiqueta>{{ aberta: 'Aguardando envio', enviada: 'Em conferência', concluida: 'Concluída' }[p.status]}</Etiqueta>
      </div>
      <p className="mt-1 text-sm text-apoio">{nomeAdministradora(p.administradora)} · solicitado em {data(p.criado_em)}</p>
      {p.arquivos.length > 0 && <p className="mt-2 text-sm break-words">Enviado: {p.arquivos.join(', ')}</p>}
      {p.status === 'aberta' && (
        <div className="mt-4 space-y-4">
          <Anexos itens={anexos} mudar={setAnexos} />
          {anexos.length > 0 && <Botao disabled={!prontos(anexos) || enviar.isPending} onClick={() => enviar.mutate()}>Enviar documentos</Botao>}
          {enviar.isError && <Aviso>{mensagem(enviar.error)}</Aviso>}
        </div>
      )}
    </div>
  )
}
