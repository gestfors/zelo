import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const configuration =
  supabaseUrl && supabaseAnonKey
    ? { url: supabaseUrl, anonKey: supabaseAnonKey }
    : null

export const isSupabaseConfigured = configuration !== null

export const supabase: SupabaseClient<Database> | null = configuration
  ? createClient<Database>(configuration.url, configuration.anonKey)
  : null

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error('O Supabase não está configurado neste ambiente.')
  }

  return supabase
}
