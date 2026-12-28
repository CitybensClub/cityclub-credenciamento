import { createHash } from 'node:crypto'

// Roda de hora em hora e pede ao site para verificar processos parados há 48 horas.
export default async () => {
  const chave = createHash('sha256').update('cron:' + process.env.APP_SECRET).digest('hex')
  const r = await fetch(`${process.env.URL}/api/cron/alertas`, {
    method: 'POST',
    headers: { authorization: `Bearer ${chave}` },
  })
  console.log('verificarAlertas48h', r.status, await r.text())
}

export const config = { schedule: '@hourly' }
