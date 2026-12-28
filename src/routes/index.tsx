import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { Pagina } from '~/components/layout'

export const Route = createFileRoute('/')({ component: Inicio })

const PASSOS = [
  ['Dados do sócio administrador', 'Nome, CPF, endereço completo, celular e e-mail de contato.'],
  ['Dados da empresa', 'Razão social, nome fantasia, CNPJ, inscrição municipal e contatos.'],
  ['Documentação', 'Arquivos em PDF, JPG ou PNG anexados ao final do formulário.'],
]

function Inicio() {
  return (
    <Pagina suave={false}>
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_320px] lg:gap-16 lg:py-4">
        <div>
          <p className="sobretitulo mb-6">CityClub · Rede de parceiros</p>
          <h1 className="text-[clamp(1.9rem,8.2vw,4rem)] leading-[1.02] font-extrabold uppercase lg:text-[3.6rem]" style={{ fontStretch: '112%' }}>
            Credenciamento<br /><span className="underline decoration-amarelo decoration-[5px] underline-offset-[10px]">de parceiros</span>
          </h1>
          <p className="mt-9 max-w-xl text-lg leading-relaxed text-apoio">
            Seja bem-vindo à CityClub! Este é o canal oficial para iniciar seu processo de credenciamento como parceiro.
            Preencha as informações solicitadas e anexe os documentos necessários para que nossa equipe possa receber seu cadastro.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Link to="/credenciamento" className="inline-flex min-h-13 items-center gap-3 rounded-full bg-amarelo px-7 text-base font-semibold tracking-wider text-preto uppercase shadow-lg shadow-amarelo/25 hover:brightness-95">
              Iniciar credenciamento <ArrowRight size={18} />
            </Link>
            <p className="text-sm leading-relaxed text-apoio">Cerca de 10 minutos<br />Documentos em PDF, JPG ou PNG</p>
          </div>
        </div>
        <aside className="rounded-3xl bg-preto bg-[radial-gradient(circle_at_top_right,#ffd40033,transparent_45%)] p-8 text-white">
          <p className="font-mono text-xs tracking-[0.2em] text-amarelo uppercase">Antes de começar</p>
          <h2 className="mt-4 text-2xl leading-tight font-semibold">Tenha estas informações em mãos</h2>
          <ol className="mt-7 space-y-5">
            {PASSOS.map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="pt-0.5 font-mono text-xs text-amarelo">0{i + 1}</span>
                <div><p className="text-sm font-semibold">{t}</p><p className="mt-1 text-sm leading-relaxed text-white/65">{d}</p></div>
              </li>
            ))}
          </ol>
          <p className="mt-7 border-t border-white/15 pt-5 text-sm leading-relaxed text-white/65">Administradoras disponíveis nesta etapa: Âncora, Banco do Brasil, Itaú e Santander.</p>
        </aside>
      </div>
    </Pagina>
  )
}
