import { createFileRoute } from '@tanstack/react-router'
import { timingSafeEqual } from 'node:crypto'
import { verificarAlertas48h } from '~/server/alertas.server'
import { chaveCron } from '~/server/base.server'

export const Route = createFileRoute('/api/cron/alertas')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const recebido = Buffer.from(request.headers.get('authorization') ?? '')
        const certo = Buffer.from(`Bearer ${chaveCron()}`)
        if (recebido.length !== certo.length || !timingSafeEqual(recebido, certo))
          return new Response('Não autorizado', { status: 401 })
        return Response.json(await verificarAlertas48h())
      },
    },
  },
})
