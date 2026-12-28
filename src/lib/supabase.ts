import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let cliente: SupabaseClient | undefined
/** Usado só para login e envio de arquivos. As tabelas não são acessíveis por aqui. */
export const navegador = () =>
  (cliente ??= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY))
