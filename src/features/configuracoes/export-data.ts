import { getSupabaseClient } from '@/lib/supabase'
import type { Tables } from '@/types/database.types'

const exportPageSize = 500
const exportQueryError =
  'Não foi possível consultar todos os dados para o backup.'

type ExportRow = { id: string }

interface PageResult<T> {
  data: T[] | null
  error: { message: string } | null
  count: number | null
}

export async function fetchAllExportRows<T extends ExportRow>(
  fetchPage: (afterId?: string) => PromiseLike<PageResult<T>>,
): Promise<T[]> {
  const rows: T[] = []
  let afterId: string | undefined
  let expectedCount: number | null = null

  while (true) {
    const { count, data, error } = await fetchPage(afterId)
    if (error || !data || count === null) throw new Error(exportQueryError)
    if (expectedCount === null) expectedCount = count

    rows.push(...data)
    if (rows.length >= expectedCount) return rows

    const nextAfterId = data[data.length - 1]?.id
    if (!nextAfterId || nextAfterId === afterId) {
      throw new Error(exportQueryError)
    }
    afterId = nextAfterId
  }
}

export type AttachmentMetadataSource = Pick<
  Tables<'anexos'>,
  | 'id'
  | 'user_id'
  | 'tipo'
  | 'referencia_id'
  | 'nome_original'
  | 'mime_type'
  | 'tamanho'
  | 'created_at'
>

export interface UserDataBackupInput {
  userId: string
  exportedAt: string
  patients: Tables<'pacientes'>[]
  consultations: Tables<'consultas'>[]
  exams: Tables<'exames'>[]
  attachments: AttachmentMetadataSource[]
}

export interface UserDataBackup {
  formato: 'zelo-backup-v1'
  exportado_em: string
  usuario_id: string
  pacientes: Tables<'pacientes'>[]
  consultas: Tables<'consultas'>[]
  exames: Tables<'exames'>[]
  anexos: AttachmentMetadataSource[]
}

export function createUserDataBackup({
  attachments,
  consultations,
  exams,
  exportedAt,
  patients,
  userId,
}: UserDataBackupInput): UserDataBackup {
  return {
    formato: 'zelo-backup-v1',
    exportado_em: exportedAt,
    usuario_id: userId,
    pacientes: patients,
    consultas: consultations,
    exames: exams,
    anexos: attachments.map(
      ({
        created_at,
        id,
        mime_type,
        nome_original,
        referencia_id,
        tamanho,
        tipo,
        user_id,
      }) => ({
        id,
        user_id,
        tipo,
        referencia_id,
        nome_original,
        mime_type,
        tamanho,
        created_at,
      }),
    ),
  }
}

export async function getUserDataBackup(userId: string) {
  const client = getSupabaseClient()
  const [patients, consultations, exams, attachments] = await Promise.all([
    fetchAllExportRows((afterId) => {
      let query = client
        .from('pacientes')
        .select(
          'id,user_id,nome,data_nascimento,telefone,convenio,observacoes,cor,ativo,created_at',
          { count: 'exact' },
        )
        .eq('user_id', userId)
        .order('id', { ascending: true })
        .limit(exportPageSize)

      if (afterId) query = query.gt('id', afterId)
      return query
    }),
    fetchAllExportRows((afterId) => {
      let query = client
        .from('consultas')
        .select(
          'id,user_id,paciente_id,medico,especialidade,local,data_hora,status,recomendacoes,proxima_consulta_sugerida,medicamentos,lembrete_app,whatsapp_enviado_em,created_at',
          { count: 'exact' },
        )
        .eq('user_id', userId)
        .order('id', { ascending: true })
        .limit(exportPageSize)

      if (afterId) query = query.gt('id', afterId)
      return query
    }),
    fetchAllExportRows((afterId) => {
      let query = client
        .from('exames')
        .select(
          'id,user_id,paciente_id,nome_exame,medico_solicitante,local,data_hora,status,preparo,laudo,lembrete_app,whatsapp_enviado_em,created_at',
          { count: 'exact' },
        )
        .eq('user_id', userId)
        .order('id', { ascending: true })
        .limit(exportPageSize)

      if (afterId) query = query.gt('id', afterId)
      return query
    }),
    fetchAllExportRows((afterId) => {
      let query = client
        .from('anexos')
        .select(
          'id,user_id,tipo,referencia_id,nome_original,mime_type,tamanho,created_at',
          { count: 'exact' },
        )
        .eq('user_id', userId)
        .order('id', { ascending: true })
        .limit(exportPageSize)

      if (afterId) query = query.gt('id', afterId)
      return query
    }),
  ])

  return createUserDataBackup({
    userId,
    exportedAt: new Date().toISOString(),
    patients,
    consultations,
    exams,
    attachments,
  })
}

export function downloadUserDataBackup(backup: UserDataBackup) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = `zelo-backup-${backup.exportado_em.replace(/[:.]/g, '-')}.json`
  anchor.style.display = 'none'
  document.body.appendChild(anchor)

  try {
    anchor.click()
  } finally {
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }
}
