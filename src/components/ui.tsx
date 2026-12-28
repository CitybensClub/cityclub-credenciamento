import { X } from 'lucide-react'
import { cloneElement, useEffect, useId, useRef, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { nomeStatus } from '~/lib/constantes'

const VARIANTES = {
  amarelo: 'bg-amarelo text-preto hover:brightness-95',
  preto: 'bg-preto text-white hover:opacity-85 dark:border dark:border-borda',
  contorno: 'border border-borda bg-cartao text-texto hover:bg-suave',
  perigo: 'border border-perigo bg-perigo-suave text-perigo',
}
export function Botao({ variante = 'amarelo', className = '', ...p }: ComponentProps<'button'> & { variante?: keyof typeof VARIANTES }) {
  return (
    <button type="button" {...p}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold tracking-wider uppercase transition ${VARIANTES[variante]} ${className}`} />
  )
}

/** Rótulo + campo + erro, ligados para leitores de tela. */
export function Campo({ rotulo, erro, ajuda, className = '', children }: {
  rotulo: string; erro?: string; ajuda?: string; className?: string; children: ReactElement<Record<string, unknown>>
}) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="rotulo mb-1.5 block">{rotulo}</label>
      {cloneElement(children, { id, 'aria-invalid': !!erro, 'aria-describedby': erro || ajuda ? `${id}-a` : undefined })}
      {(erro || ajuda) && <p id={`${id}-a`} className={`mt-1.5 text-sm ${erro ? 'text-perigo' : 'text-apoio'}`}>{erro || ajuda}</p>}
    </div>
  )
}

export function Cartao({ className = '', ...p }: ComponentProps<'section'>) {
  return <section {...p} className={`rounded-2xl border border-borda bg-cartao p-5 sm:p-7 ${className}`} />
}

const COR: Record<string, string> = {
  recebido: 'bg-destaque text-destaque-texto',
  em_analise: 'bg-info-suave text-info',
  aprovado: 'bg-sucesso-suave text-sucesso',
  reprovado: 'bg-perigo-suave text-perigo',
}
export const Situacao = ({ status }: { status: string }) => (
  <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold tracking-wider whitespace-nowrap uppercase ${COR[status]}`}>{nomeStatus(status)}</span>
)
export const Etiqueta = ({ children }: { children: ReactNode }) => (
  <span className="inline-block rounded-full bg-destaque px-2.5 py-0.5 text-xs font-semibold tracking-wide whitespace-nowrap text-destaque-texto uppercase">{children}</span>
)

export function Aviso({ tipo = 'erro', children }: { tipo?: 'erro' | 'ok' | 'info'; children: ReactNode }) {
  const c = { erro: 'bg-perigo-suave text-perigo', ok: 'bg-sucesso-suave text-sucesso', info: 'bg-info-suave text-info' }[tipo]
  return <p role={tipo === 'erro' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${c}`}>{children}</p>
}

export const Titulo = ({ sobre, titulo, children }: { sobre: string; titulo: string; children?: ReactNode }) => (
  <header className="mb-7">
    <p className="sobretitulo mb-3">{sobre}</p>
    <h1 className="text-2xl font-bold sm:text-3xl">{titulo}</h1>
    {children && <p className="mt-2 max-w-2xl text-apoio">{children}</p>}
  </header>
)

export function Confirmar({ aberto, fechar, titulo, texto, acao, confirmar, ocupado, erro }: {
  aberto: boolean; fechar: () => void; titulo: string; texto: string; acao: string; confirmar: () => void; ocupado?: boolean; erro?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { aberto ? ref.current?.showModal() : ref.current?.close() }, [aberto])
  return (
    <dialog ref={ref} onClose={fechar} className="m-auto w-[min(92vw,440px)] rounded-2xl bg-cartao p-6 text-texto">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-xl font-bold">{titulo}</h2>
        <button type="button" aria-label="Fechar" onClick={fechar} className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center"><X size={20} /></button>
      </div>
      <p className="mt-2 text-apoio">{texto}</p>
      {erro && <div className="mt-4"><Aviso>{erro}</Aviso></div>}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Botao variante="contorno" onClick={fechar}>Cancelar</Botao>
        <Botao variante="perigo" onClick={confirmar} disabled={ocupado}>{acao}</Botao>
      </div>
    </dialog>
  )
}

export const data = (d: Date | string) =>
  new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
export const tamanho = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace('.', ',')} MB`)

/** Transforma o erro do servidor em frase para a pessoa. */
export function mensagem(e: unknown) {
  const m = e instanceof Error ? e.message : ''
  if (m.startsWith('[')) { try { return JSON.parse(m)[0].message as string } catch { /* segue */ } }
  if (m === 'SEM_LOGIN') return 'Sua sessão terminou. Entre novamente.'
  if (!m || /fetch|network|HTTPError|connect|ECONN|column|relation|Variável|_URL/i.test(m)) return 'Não foi possível concluir agora. Tente de novo em instantes.'
  return m
}
