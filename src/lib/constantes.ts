export const ADMINISTRADORAS = [
  { id: 'ancora', nome: 'Âncora' },
  { id: 'bb', nome: 'Banco do Brasil' },
  { id: 'itau', nome: 'Itaú' },
  { id: 'santander', nome: 'Santander' },
] as const
export type AdministradoraId = (typeof ADMINISTRADORAS)[number]['id']
export const nomeAdministradora = (id: string | null) =>
  ADMINISTRADORAS.find((a) => a.id === id)?.nome ?? 'Geral'

export const STATUS = [
  { id: 'recebido', nome: 'Recebido' },
  { id: 'em_analise', nome: 'Em análise' },
  { id: 'aprovado', nome: 'Aprovado' },
  { id: 'reprovado', nome: 'Reprovado' },
] as const
export type StatusId = (typeof STATUS)[number]['id']
export const nomeStatus = (id: string | null) => STATUS.find((s) => s.id === id)?.nome ?? ''

export const MAX_ARQUIVOS = 25
export const MAX_TOTAL = 50 * 1024 * 1024

export const TIPOS_ARQUIVO: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}
export const extensao = (nome: string) => nome.split('.').pop()?.toLowerCase() ?? ''

export const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
