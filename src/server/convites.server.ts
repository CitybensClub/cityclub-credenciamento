import { supa } from './base.server'
import { enviar, site } from './email.server'

export async function enviarLinkSenha(email: string, convite: boolean) {
  const auth = supa().auth.admin
  let tipo: 'invite' | 'recovery' = 'invite'
  let r = await auth.generateLink({ type: 'invite', email })
  if (r.error) {
    tipo = 'recovery'
    r = await auth.generateLink({ type: 'recovery', email })
  }
  if (r.error || !r.data.properties) throw new Error('Não foi possível gerar o link de acesso.')
  const url = `${site()}/definir-senha#tipo=${tipo}&token=${r.data.properties.hashed_token}`
  await enviar([email], {
    tipo: convite ? 'convite_operador' : 'link_senha',
    assunto: convite ? 'Seu acesso ao painel CityClub' : 'Definir senha do painel CityClub',
    titulo: convite ? 'Você foi convidado para o painel de credenciamento' : 'Defina sua senha',
    linhas: ['Use o botão abaixo para criar sua senha. O link vale por tempo limitado e só funciona uma vez.',
      'Se você não esperava este e-mail, pode ignorar.'],
    botao: { texto: 'Criar senha', url },
  })
}
