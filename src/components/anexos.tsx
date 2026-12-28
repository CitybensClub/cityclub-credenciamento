import { FileText, LoaderCircle, Paperclip, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { MAX_ARQUIVOS, MAX_TOTAL, TIPOS_ARQUIVO, extensao } from '~/lib/constantes'
import { navegador } from '~/lib/supabase'
import { autorizarUpload } from '~/server/publico'
import { mensagem, tamanho } from './ui'

export type Anexo = { id: string; nome: string; tamanho: number; uri?: string; erro?: string }

/** Envia cada arquivo direto para a pasta privada, sem passar pelo servidor do site. */
export function Anexos({ itens, mudar }: { itens: Anexo[]; mudar: (f: (a: Anexo[]) => Anexo[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [aviso, setAviso] = useState('')

  async function adicionar(lista: FileList | null) {
    setAviso('')
    let total = itens.reduce((s, i) => s + i.tamanho, 0)
    let qtd = itens.length
    const novos: { a: Anexo; f: File }[] = []
    for (const f of lista ?? []) {
      if (!(extensao(f.name) in TIPOS_ARQUIVO)) { setAviso(`${f.name}: formato não aceito.`); continue }
      if (!f.size) { setAviso(`${f.name}: arquivo vazio.`); continue }
      if (qtd >= MAX_ARQUIVOS) { setAviso(`O limite é de ${MAX_ARQUIVOS} arquivos.`); break }
      if (total + f.size > MAX_TOTAL) { setAviso(`${f.name} não coube: o limite é de 50 MB no total.`); continue }
      total += f.size; qtd++
      novos.push({ f, a: { id: crypto.randomUUID(), nome: f.name, tamanho: f.size } })
    }
    if (input.current) input.current.value = ''
    mudar((l) => [...l, ...novos.map((n) => n.a)])
    for (const { a, f } of novos) {
      const atualizar = (p: Partial<Anexo>) => mudar((l) => l.map((x) => (x.id === a.id ? { ...x, ...p } : x)))
      try {
        const { file_uri, token, mime } = await autorizarUpload({ data: { nome: f.name } })
        const { error } = await navegador().storage.from('documentos')
          .uploadToSignedUrl(file_uri, token, new File([f], f.name, { type: mime }), { contentType: mime })
        if (error) throw new Error('Falha no envio. Remova e anexe de novo.')
        atualizar({ uri: file_uri })
      } catch (e) {
        atualizar({ erro: mensagem(e) })
      }
    }
  }

  return (
    <div>
      <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void adicionar(e.dataTransfer.files) }}
        className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-borda bg-suave px-4 py-8 text-center hover:border-amarelo">
        <Paperclip size={22} />
        <span className="font-semibold">Escolher arquivos</span>
        <span className="text-sm text-apoio">PDF, imagem, Word ou Excel. Até {MAX_ARQUIVOS} arquivos e 50 MB no total.</span>
      </button>
      <input ref={input} type="file" multiple hidden data-testid="arquivos" accept={Object.keys(TIPOS_ARQUIVO).map((e) => '.' + e).join(',')} onChange={(e) => void adicionar(e.target.files)} />
      {aviso && <p role="alert" className="mt-3 text-sm text-perigo">{aviso}</p>}
      {itens.length > 0 && (
        <ul className="mt-4 divide-y divide-borda rounded-2xl border border-borda">
          {itens.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-4 py-2">
              {i.uri || i.erro ? <FileText size={18} className="shrink-0" /> : <LoaderCircle size={18} className="shrink-0 animate-spin" />}
              <div className="min-w-0 grow">
                <p className="truncate text-sm font-medium">{i.nome}</p>
                <p className={`text-sm ${i.erro ? 'text-perigo' : 'text-apoio'}`}>{i.erro ?? (i.uri ? tamanho(i.tamanho) : 'Enviando…')}</p>
              </div>
              <button type="button" aria-label={`Remover ${i.nome}`} onClick={() => mudar((l) => l.filter((x) => x.id !== i.id))} className="grid size-11 shrink-0 place-items-center text-apoio hover:text-perigo"><Trash2 size={18} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
export const prontos = (a: Anexo[]) => a.length > 0 && a.every((i) => i.uri)
