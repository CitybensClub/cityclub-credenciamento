import { env } from './base.server'
import { db } from './db.server'

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export const site = () => env('SITE_URL').replace(/\/$/, '')

type Mensagem = {
  tipo: string
  assunto: string
  titulo: string
  linhas: string[]
  destaque?: string
  botao?: { texto: string; url: string }
  credenciamento_id?: string | null
}

const corpo = (m: Mensagem) => `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f4f2;padding:24px;font-family:Arial,sans-serif;color:#0a0a0a">
<table role="presentation" width="100%" style="max-width:560px;margin:auto;background:#fff;border-radius:16px;overflow:hidden" cellspacing="0">
<tr><td style="background:#0a0a0a;color:#ffd400;padding:20px 28px;font-weight:bold;letter-spacing:1px">CITYCLUB</td></tr>
<tr><td style="padding:28px"><h1 style="font-size:20px;margin:0 0 16px">${esc(m.titulo)}</h1>
${m.linhas.map((l) => `<p style="font-size:15px;line-height:1.5;margin:0 0 12px">${esc(l)}</p>`).join('')}
${m.destaque ? `<p style="font:bold 28px monospace;letter-spacing:4px;background:#fff6c2;border-radius:12px;padding:16px;text-align:center">${esc(m.destaque)}</p>` : ''}
${m.botao ? `<p style="margin:24px 0 0"><a href="${esc(m.botao.url)}" style="background:#ffd400;color:#0a0a0a;padding:14px 24px;border-radius:999px;text-decoration:none;font-weight:bold">${esc(m.botao.texto)}</a></p>` : ''}
</td></tr></table></body></html>`

/** Envia a mensagem, registra cada tentativa e devolve quantas foram entregues ao Resend. */
export async function enviar(para: string[], m: Mensagem) {
  const unicos = [...new Set(para.map((p) => p.toLowerCase()))]
  const ok = await Promise.all(unicos.map(async (destinatario) => {
    let erro: string | null = null
    try {
      const r = await fetch(process.env.RESEND_URL ?? 'https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${env('RESEND_API_KEY')}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: env('EMAIL_REMETENTE'), to: [destinatario], subject: m.assunto, html: corpo(m) }),
        signal: AbortSignal.timeout(8000),
      })
      if (!r.ok) erro = `${r.status} ${(await r.text()).slice(0, 300)}`
    } catch (e) {
      erro = String(e).slice(0, 300)
    }
    await db()`insert into app.notificacoes ${db()({
      credenciamento_id: m.credenciamento_id ?? null, tipo: m.tipo, destinatario, assunto: m.assunto,
      status: erro ? 'erro' : 'enviado', erro,
    })}`
    return !erro
  }))
  return ok.filter(Boolean).length
}

export async function emailsInternos() {
  const l = await db()`
    select email_institucional as email from app.configuracao
    union select email from app.operadores where master and ativo`
  return l.map((x) => x.email as string)
}
