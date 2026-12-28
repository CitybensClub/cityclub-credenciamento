import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Check, CircleCheck } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { z } from 'zod'
import { Anexos, prontos, type Anexo } from '~/components/anexos'
import { Pagina } from '~/components/layout'
import { Aviso, Botao, Campo, Cartao, Titulo, mensagem } from '~/components/ui'
import { ADMINISTRADORAS, UFS, nomeAdministradora, type AdministradoraId } from '~/lib/constantes'
import {
  administradorasEtapa, coordenadorEtapa, empresaEtapa, mascaraCep, mascaraCnpj, mascaraCpf, mascaraTelefone,
  remetenteEtapa, sociosSchema, type Endereco,
} from '~/lib/validacao'
import { enviarCredenciamento, listarCoordenadores } from '~/server/publico'

export const Route = createFileRoute('/credenciamento')({ component: Formulario })

const ETAPAS = ['Sócio', 'Empresa', 'Coordenador', 'Administradoras', 'Documentos', 'Revisão']
const enderecoVazio = (): Endereco => ({ cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' })
const socioVazio = () => ({ nome: '', cpf: '', celular: '', email: '', endereco: enderecoVazio() })
const inicial = {
  socios: [socioVazio()],
  empresa: { razao_social: '', nome_fantasia: '', cnpj: '', inscricao_municipal: '', telefone: '', email: '', endereco: enderecoVazio() },
  coordenador_id: null as number | null,
  administradoras: [] as AdministradoraId[],
  enviado_por: { nome: '', email: '' },
}
type Dados = typeof inicial
type Erros = Record<string, string>
const ESQUEMAS: (z.ZodType | null)[] = [sociosSchema, empresaEtapa, coordenadorEtapa, administradorasEtapa, null, remetenteEtapa]

function CamposEndereco({ v, mudar, erros, base }: { v: Endereco; mudar: (e: Endereco) => void; erros: Erros; base: string }) {
  const c = (k: keyof Endereco, rotulo: string, extra: object = {}, classe = '') => (
    <Campo rotulo={rotulo} erro={erros[`${base}.${k}`]} className={classe}>
      <input className="campo" value={v[k]} onChange={(e) => mudar({ ...v, [k]: k === 'cep' ? mascaraCep(e.target.value) : e.target.value })} {...extra} />
    </Campo>
  )
  return (
    <>
      {c('cep', 'CEP', { inputMode: 'numeric', placeholder: '00000-000' }, 'sm:col-span-2')}
      {c('logradouro', 'Endereço', { placeholder: 'Rua, avenida…' }, 'sm:col-span-4')}
      {c('numero', 'Número', {}, 'sm:col-span-2')}
      {c('complemento', 'Complemento (opcional)', {}, 'sm:col-span-4')}
      {c('bairro', 'Bairro', {}, 'sm:col-span-2')}
      {c('cidade', 'Cidade', {}, 'sm:col-span-3')}
      <Campo rotulo="UF" erro={erros[`${base}.uf`]} className="sm:col-span-1">
        <select className="campo" value={v.uf} onChange={(e) => mudar({ ...v, uf: e.target.value })}>
          <option value="" />{UFS.map((u) => <option key={u}>{u}</option>)}
        </select>
      </Campo>
    </>
  )
}

const Bloco = ({ letra, titulo, texto, children }: { letra: string; titulo: string; texto: string; children: ReactNode }) => (
  <Cartao>
    <div className="mb-6 flex gap-4 border-b border-borda pb-6">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-preto font-mono text-xs text-amarelo">{letra}</span>
      <div><h2 className="text-lg font-semibold">{titulo}</h2><p className="mt-1 text-apoio">{texto}</p></div>
    </div>
    {children}
  </Cartao>
)

function Formulario() {
  const [etapa, setEtapa] = useState(0)
  const [d, setD] = useState<Dados>(inicial)
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [erros, setErros] = useState<Erros>({})
  const topo = useRef<HTMLDivElement>(null)
  const coords = useQuery({ queryKey: ['coordenadores'], queryFn: () => listarCoordenadores() })
  const envio = useMutation({
    mutationFn: () => enviarCredenciamento({ data: { ...d, coordenador_id: d.coordenador_id!, documentos: anexos.map((a) => a.uri!) } }),
  })

  useEffect(() => {
    if (envio.isSuccess || JSON.stringify(d) === JSON.stringify(inicial)) return
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', aviso)
    return () => removeEventListener('beforeunload', aviso)
  }, [d, envio.isSuccess])

  const ir = (n: number) => { setEtapa(n); setErros({}); envio.reset(); topo.current?.scrollIntoView({ block: 'start' }) }

  function validar() {
    const e: Erros = {}
    const r = ESQUEMAS[etapa]?.safeParse(d)
    r?.error?.issues.forEach((i) => { e[i.path.join('.')] ??= i.message })
    if (etapa === 4 && !prontos(anexos))
      e.documentos = !anexos.length ? 'Anexe ao menos um documento.' : anexos.some((a) => a.erro) ? 'Remova os arquivos com falha e anexe de novo.' : 'Aguarde o fim do envio dos arquivos.'
    setErros(e)
    if (Object.keys(e).length) { setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return false }
    return true
  }
  function continuar() {
    if (!validar()) return
    if (etapa === 5) return envio.mutate()
    if (etapa === 4 && !d.enviado_por.nome) setD({ ...d, enviado_por: { nome: d.socios[0].nome, email: d.socios[0].email } })
    ir(etapa + 1)
  }

  if (envio.isSuccess)
    return (
      <Pagina estreita>
        <Cartao className="py-12 text-center">
          <CircleCheck size={48} className="mx-auto text-sucesso" />
          <h1 className="mt-5 text-2xl font-bold sm:text-3xl">Credenciamento enviado</h1>
          <p className="mt-2 text-apoio">Guarde o número do seu protocolo:</p>
          <p data-testid="protocolo" className="mx-auto mt-5 w-fit rounded-2xl bg-preto px-7 py-4 font-mono text-2xl text-amarelo">{envio.data.protocolo}</p>
          <p className="mx-auto mt-5 max-w-md text-apoio">Enviamos a confirmação para {d.empresa.email}. Use o protocolo ou o CNPJ para acompanhar o andamento.</p>
          <Link to="/consulta" className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-amarelo px-6 text-sm font-semibold tracking-wider text-preto uppercase">Acompanhar <ArrowRight size={16} /></Link>
        </Cartao>
      </Pagina>
    )

  const socio = (i: number, p: Partial<Dados['socios'][0]>) => setD({ ...d, socios: d.socios.map((s, j) => (j === i ? { ...s, ...p } : s)) })
  const empresa = (p: Partial<Dados['empresa']>) => setD({ ...d, empresa: { ...d.empresa, ...p } })
  const campoEmpresa = (k: 'razao_social' | 'nome_fantasia' | 'cnpj' | 'inscricao_municipal' | 'telefone' | 'email', rotulo: string, extra: object = {}, mascara = (v: string) => v, ajuda?: string) => (
    <Campo rotulo={rotulo} erro={erros[`empresa.${k}`]} ajuda={ajuda} className="sm:col-span-3">
      <input className="campo" value={d.empresa[k]} onChange={(e) => empresa({ [k]: mascara(e.target.value) })} {...extra} />
    </Campo>
  )
  const coord = coords.data?.find((c) => c.id === d.coordenador_id)

  return (
    <Pagina estreita>
      <div ref={topo} />
      <Titulo sobre="Formulário de credenciamento" titulo="Credenciamento de Parceiros">Preencha as etapas, anexe a documentação e revise antes de enviar.</Titulo>

      <nav aria-label="Etapas" className="mb-5 rounded-2xl border border-borda bg-cartao p-4 sm:p-5">
        <p className="mb-3 text-sm font-semibold sm:hidden">Etapa {etapa + 1} de 6: {ETAPAS[etapa]}</p>
        <ol className="flex justify-between gap-1">
          {ETAPAS.map((nome, i) => (
            <li key={nome} className="min-w-0 flex-1 text-center">
              <button type="button" disabled={i >= etapa} onClick={() => ir(i)} aria-current={i === etapa ? 'step' : undefined} aria-label={nome} className="w-full disabled:opacity-100">
                <span className={`mx-auto grid size-8 place-items-center rounded-full border font-mono text-xs ${i === etapa ? 'border-amarelo bg-amarelo text-preto ring-4 ring-amarelo/25' : i < etapa ? 'border-preto bg-preto text-amarelo' : 'border-borda text-apoio'}`}>
                  {i < etapa ? <Check size={14} /> : i + 1}
                </span>
                <span className={`mt-2 hidden text-xs font-semibold sm:block ${i === etapa ? 'text-texto' : 'text-apoio'}`}>{nome}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <form noValidate onSubmit={(e) => { e.preventDefault(); continuar() }}>
        {etapa === 0 && (
          <Bloco letra="A" titulo="Dados dos sócios administradores" texto="Informe de um a três sócios administradores.">
            <fieldset className="mb-7 rounded-2xl border border-borda bg-suave p-4">
              <legend className="sr-only">Quantidade de sócios administradores</legend>
              <p className="rotulo mb-2">Quantidade de sócios administradores</p>
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3].map((n) => (
                  <button key={n} type="button" aria-pressed={d.socios.length === n}
                    onClick={() => setD({ ...d, socios: Array.from({ length: n }, (_, i) => d.socios[i] ?? socioVazio()) })}
                    className={`min-h-11 rounded-full border text-sm font-semibold tracking-wide uppercase ${d.socios.length === n ? 'border-preto bg-preto text-white dark:border-amarelo' : 'border-borda bg-cartao text-apoio'}`}>
                    {n} sócio{n > 1 && 's'}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="space-y-9">
              {d.socios.map((s, i) => (
                <fieldset key={i}>
                  <legend className="mb-4 text-sm font-bold tracking-wider uppercase">Sócio administrador {i + 1}</legend>
                  <div className="grid gap-4 sm:grid-cols-6">
                    <Campo rotulo="Nome completo" erro={erros[`socios.${i}.nome`]} className="sm:col-span-4"><input className="campo" value={s.nome} onChange={(e) => socio(i, { nome: e.target.value })} /></Campo>
                    <Campo rotulo="CPF" erro={erros[`socios.${i}.cpf`]} className="sm:col-span-2"><input className="campo font-mono" inputMode="numeric" placeholder="000.000.000-00" value={s.cpf} onChange={(e) => socio(i, { cpf: mascaraCpf(e.target.value) })} /></Campo>
                    <Campo rotulo="Celular" erro={erros[`socios.${i}.celular`]} className="sm:col-span-3"><input className="campo" type="tel" placeholder="(00) 00000-0000" value={s.celular} onChange={(e) => socio(i, { celular: mascaraTelefone(e.target.value) })} /></Campo>
                    <Campo rotulo="E-mail" erro={erros[`socios.${i}.email`]} className="sm:col-span-3"><input className="campo" type="email" value={s.email} onChange={(e) => socio(i, { email: e.target.value })} /></Campo>
                    <CamposEndereco v={s.endereco} mudar={(endereco) => socio(i, { endereco })} erros={erros} base={`socios.${i}.endereco`} />
                  </div>
                </fieldset>
              ))}
            </div>
          </Bloco>
        )}
        {etapa === 1 && (
          <Bloco letra="B" titulo="Dados da empresa" texto="Use os dados iguais aos do cartão CNPJ.">
            <div className="grid gap-4 sm:grid-cols-6">
              {campoEmpresa('razao_social', 'Razão social')}
              {campoEmpresa('nome_fantasia', 'Nome fantasia')}
              {campoEmpresa('cnpj', 'CNPJ', { placeholder: '00.000.000/0000-00', autoCapitalize: 'characters' }, mascaraCnpj)}
              {campoEmpresa('inscricao_municipal', 'Inscrição municipal', {}, undefined, 'Se não tiver, escreva “Isento”.')}
              {campoEmpresa('telefone', 'Telefone', { type: 'tel', placeholder: '(00) 0000-0000' }, mascaraTelefone)}
              {campoEmpresa('email', 'E-mail da empresa', { type: 'email' }, undefined, 'O código de consulta será enviado para este e-mail.')}
              <CamposEndereco v={d.empresa.endereco} mudar={(endereco) => empresa({ endereco })} erros={erros} base="empresa.endereco" />
            </div>
          </Bloco>
        )}
        {etapa === 2 && (
          <Bloco letra="C" titulo="Coordenador responsável" texto="Escolha o coordenador que atende a sua região.">
            {coords.isError && <Aviso>{mensagem(coords.error)}</Aviso>}
            <div role="radiogroup" aria-label="Coordenador" className="grid gap-3 sm:grid-cols-2">
              {coords.data?.map((c) => (
                <label key={c.id} className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border p-4 ${c.id === d.coordenador_id ? 'border-amarelo bg-destaque text-destaque-texto' : 'border-borda'}`}>
                  <input type="radio" name="coordenador" className="size-5 accent-preto dark:accent-amarelo" checked={c.id === d.coordenador_id} onChange={() => setD({ ...d, coordenador_id: c.id })} />
                  <span><span className="block font-semibold">{c.nome}</span><span className="text-sm opacity-75">{c.regiao}</span></span>
                </label>
              ))}
            </div>
            {erros.coordenador_id && <p role="alert" className="mt-4 text-sm text-perigo">{erros.coordenador_id}</p>}
          </Bloco>
        )}
        {etapa === 3 && (
          <Bloco letra="D" titulo="Administradoras" texto="Marque uma ou mais administradoras para o credenciamento.">
            <div className="grid gap-3 sm:grid-cols-2">
              {ADMINISTRADORAS.map((a) => {
                const on = d.administradoras.includes(a.id)
                return (
                  <label key={a.id} className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border p-4 font-semibold ${on ? 'border-amarelo bg-destaque text-destaque-texto' : 'border-borda'}`}>
                    <input type="checkbox" className="size-5 accent-preto dark:accent-amarelo" checked={on} onChange={() => setD({ ...d, administradoras: on ? d.administradoras.filter((x) => x !== a.id) : [...d.administradoras, a.id] })} />{a.nome}
                  </label>
                )
              })}
            </div>
            {erros.administradoras && <p role="alert" className="mt-4 text-sm text-perigo">{erros.administradoras}</p>}
          </Bloco>
        )}
        {etapa === 4 && (
          <Bloco letra="E" titulo="Documentos" texto="Anexe a documentação da empresa e dos sócios. Os arquivos ficam em área privada.">
            <Anexos itens={anexos} mudar={setAnexos} />
            {erros.documentos && <p role="alert" className="mt-4 text-sm text-perigo">{erros.documentos}</p>}
          </Bloco>
        )}
        {etapa === 5 && (
          <Bloco letra="F" titulo="Revisão e envio" texto="Confira os dados. Para corrigir, volte à etapa correspondente.">
            <dl className="divide-y divide-borda">
              {([
                [0, 'Sócios', d.socios.map((s) => `${s.nome} · CPF ${s.cpf}`)],
                [1, 'Empresa', [d.empresa.razao_social, d.empresa.nome_fantasia, `CNPJ ${d.empresa.cnpj}`, `${d.empresa.telefone} · ${d.empresa.email}`,
                  `${d.empresa.endereco.logradouro}, ${d.empresa.endereco.numero}, ${d.empresa.endereco.cidade}/${d.empresa.endereco.uf}`]],
                [2, 'Coordenador', [`${coord?.nome} · ${coord?.regiao}`]],
                [3, 'Administradoras', [d.administradoras.map(nomeAdministradora).join(', ')]],
                [4, 'Documentos', anexos.map((a) => a.nome)],
              ] as [number, string, string[]][]).map(([n, t, linhas]) => (
                <div key={t} className="grid gap-x-4 gap-y-1 py-4 sm:grid-cols-[150px_1fr_auto]">
                  <dt className="rotulo pt-0.5">{t}</dt>
                  <dd className="min-w-0 space-y-1 break-words">{linhas.map((l, i) => <p key={i}>{l}</p>)}</dd>
                  <dd><button type="button" onClick={() => ir(n)} className="min-h-11 text-sm font-semibold underline decoration-amarelo decoration-2 underline-offset-4 sm:-mt-2.5">Corrigir</button></dd>
                </div>
              ))}
            </dl>
            <fieldset className="mt-3 rounded-2xl bg-suave p-4">
              <legend className="sr-only">Quem está enviando</legend>
              <p className="mb-3 font-semibold">Quem está enviando este cadastro?</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo rotulo="Seu nome" erro={erros['enviado_por.nome']}><input className="campo" value={d.enviado_por.nome} onChange={(e) => setD({ ...d, enviado_por: { ...d.enviado_por, nome: e.target.value } })} /></Campo>
                <Campo rotulo="Seu e-mail" erro={erros['enviado_por.email']}><input className="campo" type="email" value={d.enviado_por.email} onChange={(e) => setD({ ...d, enviado_por: { ...d.enviado_por, email: e.target.value } })} /></Campo>
              </div>
            </fieldset>
          </Bloco>
        )}
        {envio.isError && <div className="mt-5"><Aviso>{mensagem(envio.error)}</Aviso></div>}
        <div className="mt-6 flex justify-between gap-3">
          {etapa > 0 ? <Botao variante="contorno" onClick={() => ir(etapa - 1)} disabled={envio.isPending}><ArrowLeft size={16} /> Voltar</Botao> : <span />}
          <Botao type="submit" disabled={envio.isPending}>{etapa === 5 ? (envio.isPending ? 'Enviando…' : 'Enviar credenciamento') : 'Continuar'} <ArrowRight size={16} /></Botao>
        </div>
      </form>
    </Pagina>
  )
}
