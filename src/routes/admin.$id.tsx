import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { zip } from 'fflate'
import { ArrowLeft, Download, FileText, FolderDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Aviso, Botao, Campo, Cartao, Etiqueta, Situacao, data, mensagem, tamanho } from '~/components/ui'
import { ADMINISTRADORAS, STATUS, nomeAdministradora, nomeStatus, type AdministradoraId, type StatusId } from '~/lib/constantes'
import { mascaraCep, mascaraCnpj, mascaraCpf, mascaraTelefone, type Endereco } from '~/lib/validacao'
import { atualizarAcompanhamento, criarPendencia, detalhe, linksDocumentos, mudarPendencia, mudarStatus } from '~/server/admin'
import { usePerfil } from './admin'

export const Route = createFileRoute('/admin/$id')({ component: Detalhe })
type D = NonNullable<Awaited<ReturnType<typeof detalhe>>>

const Dado = ({ r, children }: { r: string; children: ReactNode }) => (
  <div className="min-w-0"><dt className="rotulo">{r}</dt><dd className="mt-1 break-words">{children}</dd></div>
)
const endereco = (e: Endereco) => `${e.logradouro}, ${e.numero}${e.complemento ? ' ' + e.complemento : ''}, ${e.bairro}, ${e.cidade}/${e.uf}, CEP ${mascaraCep(e.cep)}`

/** Mutação que recarrega a tela do credenciamento ao terminar. */
function useAcao<T, R>(id: string, fn: (v: T) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['detalhe', id] }), qc.invalidateQueries({ queryKey: ['lista'] })]) })
}

function Detalhe() {
  const { id } = Route.useParams()
  const master = usePerfil().data?.master ?? false
  const q = useQuery({ queryKey: ['detalhe', id], queryFn: () => detalhe({ data: id }) })
  const status = useAcao(id, (s: StatusId) => mudarStatus({ data: { id, status: s } }))
  const voltar = <Link to="/admin" className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold"><ArrowLeft size={16} /> Credenciamentos</Link>
  if (q.isPending) return <p className="text-apoio">Carregando…</p>
  if (q.isError) return <>{voltar}<Aviso>{mensagem(q.error)}</Aviso></>
  if (!q.data) return <>{voltar}<Aviso>Credenciamento não encontrado ou fora do seu acesso.</Aviso></>
  const c = q.data
  return (
    <>
      {voltar}
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-sm">{c.protocolo}</p>
          <h1 className="mt-1 text-2xl font-bold break-words sm:text-3xl">{c.nome_fantasia}</h1>
          <p className="mt-1 text-sm text-apoio">Enviado por {c.enviado_por_nome} ({c.enviado_por_email}) em {data(c.criado_em)}</p>
        </div>
        {master ? (
          <Campo rotulo="Situação geral">
            <select className="campo !w-52 font-semibold" value={c.status} disabled={status.isPending} onChange={(e) => status.mutate(e.target.value as StatusId)}>
              {STATUS.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </Campo>
        ) : <Situacao status={c.status} />}
      </header>
      {status.isError && <div className="mb-5"><Aviso>{mensagem(status.error)}</Aviso></div>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Cartao>
            <h2 className="mb-5 text-lg font-bold">Acompanhamento por administradora</h2>
            <div className="space-y-4">{c.acompanhamentos.map((a) => <Acompanhamento key={a.administradora + String(a.atualizado_em)} id={id} a={a} master={master} />)}</div>
          </Cartao>
          <Pendencias c={c} master={master} />
          <Cartao>
            <h2 className="mb-5 text-lg font-bold">Empresa</h2>
            <dl className="grid gap-5 sm:grid-cols-2">
              <Dado r="Razão social">{c.razao_social}</Dado><Dado r="CNPJ"><span className="font-mono">{mascaraCnpj(c.cnpj)}</span></Dado>
              <Dado r="Inscrição municipal">{c.inscricao_municipal}</Dado><Dado r="Telefone">{mascaraTelefone(c.telefone)}</Dado>
              <Dado r="E-mail">{c.email}</Dado><Dado r="Coordenador">{c.coordenador} · {c.regiao}</Dado>
              <div className="sm:col-span-2"><Dado r="Endereço">{endereco(c.endereco)}</Dado></div>
            </dl>
          </Cartao>
          <Cartao>
            <h2 className="mb-5 text-lg font-bold">{c.socios.length > 1 ? 'Sócios administradores' : 'Sócio administrador'}</h2>
            <div className="divide-y divide-borda">
              {c.socios.map((s) => (
                <dl key={s.cpf} className="grid gap-5 py-5 first:pt-0 last:pb-0 sm:grid-cols-2">
                  <Dado r="Nome">{s.nome}</Dado><Dado r="CPF"><span className="font-mono">{mascaraCpf(s.cpf)}</span></Dado>
                  <Dado r="Celular">{mascaraTelefone(s.celular)}</Dado><Dado r="E-mail">{s.email}</Dado>
                  <div className="sm:col-span-2"><Dado r="Endereço">{endereco(s.endereco)}</Dado></div>
                </dl>
              ))}
            </div>
          </Cartao>
        </div>
        <div className="space-y-5">
          <Documentos c={c} master={master} />
          <Cartao>
            <h2 className="mb-4 text-lg font-bold">Histórico</h2>
            <ol className="space-y-4 border-l-2 border-borda pl-4">
              {c.historico.map((h) => (
                <li key={h.id} className="text-sm">
                  <p className="font-semibold">
                    {h.administradora ? nomeAdministradora(h.administradora) : 'Geral'}
                    {h.status_novo && h.status_anterior && h.status_novo !== h.status_anterior && `: ${nomeStatus(h.status_anterior)} → ${nomeStatus(h.status_novo)}`}
                  </p>
                  {h.texto && <p className="mt-0.5 break-words whitespace-pre-line">{h.texto}</p>}
                  <p className="mt-0.5 text-apoio">{h.autor_nome} · {data(h.criado_em)}</p>
                </li>
              ))}
            </ol>
          </Cartao>
        </div>
      </div>
    </>
  )
}

function Acompanhamento({ id, a, master }: { id: string; a: D['acompanhamentos'][number]; master: boolean }) {
  const [status, setStatus] = useState(a.status as StatusId)
  const [obs, setObs] = useState(a.observacao)
  const [visivel, setVisivel] = useState(false)
  const salvar = useAcao(id, () => atualizarAcompanhamento({ data: { id, administradora: a.administradora as AdministradoraId, status, observacao: obs, visivel } }))
  const nome = nomeAdministradora(a.administradora)
  return (
    <div data-testid={`acomp-${a.administradora}`} className="rounded-2xl border border-borda p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{nome}</h3><Situacao status={a.status} /></div>
      <p className="mt-1 text-sm text-apoio">{a.responsavel ? `Responsável: ${a.responsavel} · ` : ''}Atualizado em {data(a.atualizado_em)}</p>
      {!master ? a.observacao && <p className="mt-3 whitespace-pre-line">{a.observacao}</p> : (
        <form className="mt-4 grid gap-3 sm:grid-cols-[170px_1fr]" onSubmit={(e) => { e.preventDefault(); salvar.mutate(undefined) }}>
          <Campo rotulo="Status"><select className="campo" value={status} onChange={(e) => setStatus(e.target.value as StatusId)}>{STATUS.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
          <Campo rotulo="Observação"><textarea className="campo" rows={2} maxLength={2000} value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-preto dark:accent-amarelo" checked={visivel} onChange={(e) => setVisivel(e.target.checked)} /> Mostrar a observação ao parceiro</label>
            <Botao type="submit" variante="preto" disabled={salvar.isPending}>Salvar</Botao>
          </div>
          {salvar.isError && <div className="sm:col-span-2"><Aviso>{mensagem(salvar.error)}</Aviso></div>}
        </form>
      )}
    </div>
  )
}

function Pendencias({ c, master }: { c: D; master: boolean }) {
  const [descricao, setDescricao] = useState('')
  const [adm, setAdm] = useState<AdministradoraId | ''>('')
  const criar = useAcao(c.id, async () => { const r = await criarPendencia({ data: { id: c.id, administradora: adm || null, descricao } }); setDescricao(''); return r })
  const mudar = useAcao(c.id, (v: { pendencia: string; acao: 'concluir' | 'reabrir' }) => mudarPendencia({ data: v }))
  if (!master && !c.pendencias.length) return null
  return (
    <Cartao>
      <h2 className="mb-5 text-lg font-bold">Pendências documentais</h2>
      {c.pendencias.length > 0 && (
        <ul className="mb-5 space-y-3">
          {c.pendencias.map((p) => (
            <li key={p.id} className="rounded-2xl border border-borda p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="min-w-0 font-medium break-words whitespace-pre-line">{p.descricao}</p>
                <Etiqueta>{{ aberta: 'Aguardando parceiro', enviada: 'Documento recebido', concluida: 'Concluída' }[p.status]}</Etiqueta>
              </div>
              <p className="mt-1 text-sm text-apoio">{nomeAdministradora(p.administradora)} · {p.criado_por}, {data(p.criado_em)}</p>
              {master && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {p.status !== 'concluida' && <Botao variante="contorno" disabled={mudar.isPending} onClick={() => mudar.mutate({ pendencia: p.id, acao: 'concluir' })}>Concluir</Botao>}
                  {p.status !== 'aberta' && <Botao variante="contorno" disabled={mudar.isPending} onClick={() => mudar.mutate({ pendencia: p.id, acao: 'reabrir' })}>Pedir de novo</Botao>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {mudar.isError && <Aviso>{mensagem(mudar.error)}</Aviso>}
      {master && (
        <form className="grid gap-3 rounded-2xl bg-suave p-4" onSubmit={(e) => { e.preventDefault(); criar.mutate(undefined) }}>
          <Campo rotulo="Solicitar documento ao parceiro"><textarea className="campo" rows={2} required minLength={3} maxLength={1000} placeholder="Ex.: contrato social atualizado" value={descricao} onChange={(e) => setDescricao(e.target.value)} /></Campo>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Campo rotulo="Administradora" className="grow basis-44"><select className="campo" value={adm} onChange={(e) => setAdm(e.target.value as AdministradoraId)}><option value="">Geral</option>{ADMINISTRADORAS.filter((a) => c.acompanhamentos.some((x) => x.administradora === a.id)).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></Campo>
            <Botao type="submit" disabled={criar.isPending}>{criar.isPending ? 'Enviando…' : 'Solicitar'}</Botao>
          </div>
          {criar.isError && <Aviso>{mensagem(criar.error)}</Aviso>}
          {criar.data && (criar.data.emailEnviado ? <Aviso tipo="ok">Solicitação enviada para {c.email}.</Aviso> : <Aviso>A solicitação foi registrada, mas o e-mail não saiu. Avise o parceiro por outro canal.</Aviso>)}
        </form>
      )}
    </Cartao>
  )
}

function Documentos({ c, master }: { c: D; master: boolean }) {
  const baixar = useMutation({
    mutationFn: async (documento: string) => {
      const [l] = await linksDocumentos({ data: { credenciamento: c.id, documento } })
      location.assign(l.url)
    },
  })
  const tudo = useMutation({
    mutationFn: async () => {
      const links = await linksDocumentos({ data: { credenciamento: c.id, documento: null } })
      const arquivos: Record<string, Uint8Array> = {}
      for (const [i, l] of links.entries()) {
        const r = await fetch(l.url)
        if (!r.ok) throw new Error(`Não foi possível baixar ${l.nome}.`)
        arquivos[`${String(i + 1).padStart(2, '0')} - ${l.nome.replace(/[\\/:*?"<>|]/g, '_')}`] = new Uint8Array(await r.arrayBuffer())
      }
      const bytes = await new Promise<Uint8Array>((ok, erro) => zip(arquivos, { level: 0 }, (e, d) => (e ? erro(e) : ok(d))))
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }))
      a.download = `${c.protocolo}.zip`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
    },
  })
  return (
    <Cartao>
      <h2 className="mb-4 text-lg font-bold">Documentos ({c.documentos.length})</h2>
      <ul className="divide-y divide-borda">
        {c.documentos.map((d) => (
          <li key={d.id} className="flex items-center gap-3 py-1.5">
            <FileText size={18} className="shrink-0" />
            <div className="min-w-0 grow"><p className="truncate text-sm font-medium" title={d.nome}>{d.nome}</p><p className="text-sm text-apoio">{tamanho(d.tamanho)}{d.pendencia_id && ' · pendência'}</p></div>
            <button type="button" aria-label={`Baixar ${d.nome}`} disabled={baixar.isPending} onClick={() => baixar.mutate(d.id)} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-suave"><Download size={18} /></button>
          </li>
        ))}
      </ul>
      {master && <Botao variante="contorno" className="mt-4 w-full" disabled={tudo.isPending} onClick={() => tudo.mutate()}><FolderDown size={17} /> {tudo.isPending ? 'Preparando…' : 'Baixar tudo em ZIP'}</Botao>}
      {(baixar.isError || tudo.isError) && <div className="mt-3"><Aviso>{mensagem(baixar.error ?? tudo.error)}</Aviso></div>}
    </Cartao>
  )
}
