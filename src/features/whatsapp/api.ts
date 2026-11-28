import type { EventKind } from '@/features/consultas-exames/api'
import { getSupabaseClient } from '@/lib/supabase'

function assertQuerySuccess(
  error: { message: string } | null,
  message: string,
) {
  if (error) throw new Error(message)
}

export async function saveWhatsAppSentAt(
  userId: string,
  kind: EventKind,
  eventId: string,
  sentAt: string | null,
) {
  const client = getSupabaseClient()

  if (kind === 'consulta') {
    const { error } = await client
      .from('consultas')
      .update({ whatsapp_enviado_em: sentAt })
      .eq('user_id', userId)
      .eq('id', eventId)
      .select('id')
      .single()
    assertQuerySuccess(error, 'Não foi possível atualizar o envio.')
    return
  }

  const { error } = await client
    .from('exames')
    .update({ whatsapp_enviado_em: sentAt })
    .eq('user_id', userId)
    .eq('id', eventId)
    .select('id')
    .single()
  assertQuerySuccess(error, 'Não foi possível atualizar o envio.')
}

export async function saveWhatsAppTemplate(userId: string, template: string) {
  const client = getSupabaseClient()
  const { data: existing, error: lookupError } = await client
    .from('configuracoes')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  assertQuerySuccess(
    lookupError,
    'Não foi possível salvar o modelo do WhatsApp.',
  )

  if (existing) {
    const { error } = await client
      .from('configuracoes')
      .update({ template_whatsapp: template })
      .eq('user_id', userId)
    assertQuerySuccess(error, 'Não foi possível salvar o modelo do WhatsApp.')
    return
  }

  const { error } = await client
    .from('configuracoes')
    .insert({ user_id: userId, template_whatsapp: template })
  assertQuerySuccess(error, 'Não foi possível salvar o modelo do WhatsApp.')
}
