import { z } from 'zod'
import { ADMINISTRADORAS, MAX_ARQUIVOS, STATUS, TIPOS_ARQUIVO, UFS, extensao } from './constantes'

export const digitos = (v: string) => v.replace(/\D/g, '')
/** CNPJ aceita letras desde julho de 2026 (formato alfanumérico da Receita). */
export const limparCnpj = (v: string) => v.toUpperCase().replace(/[^0-9A-Z]/g, '')

export function cpfValido(v: string) {
  const d = digitos(v)
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false
  const dv = (n: number) => {
    let s = 0
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i)
    return ((s * 10) % 11) % 10
  }
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}

export function cnpjValido(v: string) {
  const c = limparCnpj(v)
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1+$/.test(c)) return false
  const dv = (n: number) => {
    let s = 0
    for (let i = n - 1, peso = 2; i >= 0; i--, peso = peso === 9 ? 2 : peso + 1)
      s += (c.charCodeAt(i) - 48) * peso
    const r = s % 11
    return r < 2 ? 0 : 11 - r
  }
  return dv(12) === Number(c[12]) && dv(13) === Number(c[13])
}

export const mascaraCpf = (v: string) =>
  digitos(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2')
export const mascaraCnpj = (v: string) => {
  const c = limparCnpj(v).slice(0, 14)
  return [c.slice(0, 2), c.slice(2, 5) && '.' + c.slice(2, 5), c.slice(5, 8) && '.' + c.slice(5, 8),
    c.slice(8, 12) && '/' + c.slice(8, 12), c.slice(12) && '-' + c.slice(12)].join('')
}
export const mascaraCep = (v: string) => digitos(v).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2')
export const mascaraTelefone = (v: string) => {
  const d = digitos(v).slice(0, 11)
  if (d.length < 3) return d
  const corte = d.length > 10 ? 7 : 6
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}${d.length > corte ? '-' + d.slice(corte) : ''}`
}

const texto = (rotulo: string, max = 160) =>
  z.string().trim().min(1, `Informe ${rotulo}`).max(max, 'Texto muito longo')
const email = z.string().trim().toLowerCase().max(160).pipe(z.email('E-mail inválido'))
const telefone = z.string().refine((v) => [10, 11].includes(digitos(v).length), 'Informe o DDD e o número')

export const enderecoSchema = z.object({
  cep: z.string().refine((v) => digitos(v).length === 8, 'CEP inválido'),
  logradouro: texto('o logradouro'),
  numero: texto('o número', 20),
  complemento: z.string().trim().max(80),
  bairro: texto('o bairro', 80),
  cidade: texto('a cidade', 80),
  uf: z.string().refine((v) => UFS.includes(v), 'Escolha a UF'),
})
export const socioSchema = z.object({
  nome: texto('o nome completo'),
  cpf: z.string().refine(cpfValido, 'CPF inválido'),
  celular: telefone,
  email,
  endereco: enderecoSchema,
})
export const sociosSchema = z.object({ socios: z.array(socioSchema).min(1).max(3) })
  .superRefine(({ socios }, ctx) => {
    socios.forEach((s, i) => {
      if (socios.findIndex((o) => digitos(o.cpf) === digitos(s.cpf)) < i)
        ctx.addIssue({ code: 'custom', path: ['socios', i, 'cpf'], message: 'CPF repetido' })
    })
  })
export const empresaSchema = z.object({
  razao_social: texto('a razão social'),
  nome_fantasia: texto('o nome fantasia'),
  cnpj: z.string().refine(cnpjValido, 'CNPJ inválido'),
  inscricao_municipal: texto('a inscrição municipal (ou “Isento”)', 40),
  telefone,
  email,
  endereco: enderecoSchema,
})
export const empresaEtapa = z.object({ empresa: empresaSchema })
export const coordenadorEtapa = z.object({ coordenador_id: z.number({ error: 'Escolha o coordenador' }).int() })
const administradoraId = z.enum(ADMINISTRADORAS.map((a) => a.id) as ['ancora', 'bb', 'itau', 'santander'])
export const administradorasEtapa = z.object({
  administradoras: z.array(administradoraId).min(1, 'Escolha ao menos uma administradora').max(4)
    .refine((a) => new Set(a).size === a.length),
})
export const arquivosSchema = z.array(z.string().max(300)).min(1, 'Anexe ao menos um documento').max(MAX_ARQUIVOS)
export const remetenteEtapa = z.object({ enviado_por: z.object({ nome: texto('seu nome'), email }) })

export const envioSchema = z.object({
  ...sociosSchema.shape, ...empresaEtapa.shape, ...coordenadorEtapa.shape,
  ...administradorasEtapa.shape, ...remetenteEtapa.shape, documentos: arquivosSchema,
})
export type Envio = z.infer<typeof envioSchema>
export type Socio = z.infer<typeof socioSchema>
export type Endereco = z.infer<typeof enderecoSchema>

export const pedidoUploadSchema = z.object({
  nome: z.string().min(1).max(200).refine((n) => extensao(n) in TIPOS_ARQUIVO, 'Formato não aceito'),
})
export const statusId = z.enum(STATUS.map((s) => s.id) as ['recebido', 'em_analise', 'aprovado', 'reprovado'])
export const administradoraSchema = administradoraId
export const emailSchema = email
