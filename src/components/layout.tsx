import { Link } from '@tanstack/react-router'
import { Lock, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'

export const Logo = ({ className = 'h-9' }) => <img src="/logo.png" alt="CityClub" className={`${className} w-auto rounded-lg`} />

export function Cabecalho({ children }: { children?: ReactNode }) {
  return (
    <header className="bg-preto pt-[env(safe-area-inset-top)] text-white">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label="Página inicial"><Logo /></Link>
        {children ?? (
          <nav className="flex items-center gap-2 sm:gap-5">
            <span className="hidden text-xs font-semibold tracking-[0.2em] text-white/60 uppercase md:block">Portal de parceiros</span>
            <Link to="/consulta" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold tracking-wide text-white/80 uppercase hover:text-white">Consultar</Link>
            <Link to="/admin" aria-label="Área restrita" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold tracking-wide uppercase hover:border-amarelo">
              <Lock size={15} /> <span className="hidden sm:inline">Área restrita</span>
            </Link>
          </nav>
        )}
      </div>
    </header>
  )
}

function trocarTema() {
  const escuro = document.documentElement.classList.toggle('dark')
  try { localStorage.setItem('tema', escuro ? 'escuro' : 'claro') } catch { /* sem armazenamento */ }
}

export function Rodape() {
  return (
    <footer className="mt-auto bg-preto pb-[env(safe-area-inset-bottom)] text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-7 sm:px-6">
        <Logo className="h-7" />
        <p className="text-sm text-white/65">© {new Date().getFullYear()} CityClub · Todos os direitos reservados.</p>
        <div className="flex flex-wrap items-center gap-x-5 text-sm font-semibold tracking-wide uppercase">
          <Link to="/consulta" className="inline-flex min-h-11 items-center underline decoration-amarelo decoration-2 underline-offset-4">Consultar credenciamento</Link>
          <Link to="/admin" className="inline-flex min-h-11 items-center underline decoration-amarelo decoration-2 underline-offset-4">Área administrativa</Link>
          <button type="button" onClick={trocarTema} aria-label="Alternar tema claro ou escuro" className="grid size-11 place-items-center">
            <Moon size={18} className="dark:hidden" /><Sun size={18} className="hidden dark:block" />
          </button>
        </div>
      </div>
    </footer>
  )
}

export const Pagina = ({ children, estreita, suave = true }: { children: ReactNode; estreita?: boolean; suave?: boolean }) => (
  <div className="flex min-h-dvh flex-col">
    <Cabecalho />
    <main className={`grow ${suave ? 'bg-suave' : ''}`}>
      <div className={`mx-auto px-4 py-10 sm:px-6 sm:py-14 ${estreita ? 'max-w-3xl' : 'max-w-6xl'}`}>{children}</div>
    </main>
    <Rodape />
  </div>
)
