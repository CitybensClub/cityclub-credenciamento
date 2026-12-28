import postgres from 'postgres'

let conexao: postgres.Sql | undefined
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não configurada')
  // prepare:false é exigido pelo "transaction pooler" do Supabase.
  conexao ??= postgres(process.env.DATABASE_URL, { prepare: false, max: 3, idle_timeout: 20 })
  return conexao
}
export type Tx = postgres.Sql | postgres.TransactionSql
