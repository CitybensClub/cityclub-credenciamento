import { nomeAdministradora } from '~/lib/constantes'
import { arquivos } from './base.server'
import { db } from './db.server'
import { emailsInternos, enviar, site } from './email.server'

/** Avisa uma única vez sobre cada administradora parada há 48 horas. Uma atualização reinicia o prazo. */
export async function verificarAlertas48h() {
  const sql = db()
  // Marcar antes de enviar impede e-mail duplicado se duas execuções coincidirem.
  const parados = await sql`
    update app.acompanhamentos a set alertado_em = now()
    from app.credenciamentos c, app.coordenadores o
    where c.id = a.credenciamento_id and o.id = c.coordenador_id
      and a.alertado_em is null and a.atualizado_em < now() - interval '48 hours'
      and a.status not in ('aprovado','reprovado') and c.status not in ('aprovado','reprovado')
    returning a.id, a.administradora, c.id as cid, c.protocolo, c.nome_fantasia, o.email as coord_email`
  const grupos = Map.groupBy(parados, (p) => p.cid as string)
  const internos = grupos.size ? await emailsInternos() : []
  for (const [cid, g] of grupos) {
    const entregues = await enviar([...internos, g[0].coord_email], {
      tipo: 'alerta_48h', credenciamento_id: cid, assunto: `48 horas sem movimentação: ${g[0].protocolo}`,
      titulo: `${g[0].nome_fantasia} está sem movimentação`,
      linhas: [`Protocolo ${g[0].protocolo}`, `Sem atualização há mais de 48 horas em: ${g.map((x) => nomeAdministradora(x.administradora)).join(', ')}`],
      botao: { texto: 'Abrir no painel', url: `${site()}/admin/${cid}` },
    })
    // Nada saiu: libera para tentar de novo na próxima hora.
    if (!entregues) await sql`update app.acompanhamentos set alertado_em = null where id in ${sql(g.map((x) => x.id))}`
  }
  await sql`update app.configuracao set ultima_verificacao = now()`

  // Limpeza: arquivos anexados e nunca enviados, códigos, sessões e contadores vencidos.
  const velhos = await sql`delete from app.uploads where criado_em < now() - interval '1 day' returning file_uri`
  for (let i = 0; i < velhos.length; i += 100)
    await arquivos().remove(velhos.slice(i, i + 100).map((v) => v.file_uri))
  await sql`delete from app.limites where janela < now() - interval '1 day'`
  await sql`delete from app.consulta_sessoes where expira_em < now()`
  await sql`delete from app.consulta_acessos where criado_em < now() - interval '1 day'`
  return { credenciamentos: grupos.size, administradoras: parados.length }
}
