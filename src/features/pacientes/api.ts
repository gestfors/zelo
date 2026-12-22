import type { Tables } from '@/types/database.types'
import { getSupabaseClient } from '@/lib/supabase'
import { normalizeBrazilianPhone } from '@/lib/phone'
import type { PatientFormValues } from './schema'

export type Patient = Tables<'pacientes'>

export async function listPatients(userId: string) {
  const { data, error } = await getSupabaseClient()
    .from('pacientes')
    .select('*')
    .eq('user_id', userId)
    .order('nome', { ascending: true })

  if (error) throw new Error('Não foi possível carregar os pacientes.')

  return data
}

export async function savePatient(
  userId: string,
  values: PatientFormValues,
  patientId?: string,
) {
  const payload = {
    nome: values.nome.trim(),
    data_nascimento: values.data_nascimento || null,
    telefone: normalizeBrazilianPhone(values.telefone),
    convenio: values.convenio?.trim() || null,
    observacoes: values.observacoes?.trim() || null,
    cor: values.cor,
  }
  const client = getSupabaseClient()

  if (patientId) {
    const { data, error } = await client
      .from('pacientes')
      .update(payload)
      .eq('id', patientId)
      .eq('user_id', userId)
      .select('*')
      .single()

    if (error) throw new Error('Não foi possível salvar este paciente.')
    return data
  }

  const { data, error } = await client
    .from('pacientes')
    .insert({ ...payload, user_id: userId, ativo: true })
    .select('*')
    .single()

  if (error) throw new Error('Não foi possível cadastrar este paciente.')
  return data
}

export async function invitePatientAccount(
  patientId: string,
  email: string,
): Promise<'invited' | 'resent' | 'already-linked'> {
  const { data, error } = await getSupabaseClient().functions.invoke<{
    invited: boolean
    patient_linked: boolean
    resent?: boolean
  }>('convidar-usuario', {
    body: { email, patient_id: patientId },
  })

  if (error || data?.patient_linked !== true) {
    throw new Error('Não foi possível concluir o convite do paciente.')
  }

  if (!data.invited) return 'already-linked'
  return data.resent ? 'resent' : 'invited'
}

export async function setPatientActive(
  userId: string,
  patientId: string,
  active: boolean,
) {
  const { data, error } = await getSupabaseClient()
    .from('pacientes')
    .update({ ativo: active })
    .eq('id', patientId)
    .eq('user_id', userId)
    .select('id')
    .single()

  if (error || !data) {
    throw new Error('Não foi possível atualizar o paciente.')
  }
}
