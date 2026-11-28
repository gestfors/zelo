import { describe, expect, it, vi } from 'vitest'
import {
  createUserDataBackup,
  fetchAllExportRows,
  type AttachmentMetadataSource,
} from './export-data'
import type { Tables } from '@/types/database.types'

const patient: Tables<'pacientes'> = {
  id: 'patient-1',
  user_id: 'user-1',
  nome: 'Paciente de teste',
  data_nascimento: '1950-02-03',
  telefone: '5511999999999',
  convenio: null,
  observacoes: 'Anotação de exemplo',
  cor: '#A8C5B8',
  ativo: true,
  created_at: '2026-11-28T12:00:00.000Z',
}

const consultation: Tables<'consultas'> = {
  id: 'consultation-1',
  user_id: 'user-1',
  paciente_id: 'patient-1',
  medico: 'Dra. Teste',
  especialidade: 'Clínica geral',
  local: null,
  data_hora: '2026-12-01T13:00:00.000Z',
  status: 'agendado',
  recomendacoes: null,
  proxima_consulta_sugerida: null,
  medicamentos: null,
  lembrete_app: '24h',
  whatsapp_enviado_em: null,
  created_at: '2026-11-28T12:00:00.000Z',
}

const exam: Tables<'exames'> = {
  id: 'exam-1',
  user_id: 'user-1',
  paciente_id: 'patient-1',
  nome_exame: 'Exame de teste',
  medico_solicitante: null,
  local: null,
  data_hora: '2026-12-02T13:00:00.000Z',
  status: 'agendado',
  preparo: null,
  laudo: null,
  lembrete_app: 'nenhum',
  whatsapp_enviado_em: null,
  created_at: '2026-11-28T12:00:00.000Z',
}

const attachmentWithPrivateFields: AttachmentMetadataSource & {
  storage_path: string
  signedUrl: string
} = {
  id: 'attachment-1',
  user_id: 'user-1',
  tipo: 'exame',
  referencia_id: 'exam-1',
  nome_original: 'resultado.pdf',
  mime_type: 'application/pdf',
  tamanho: 1024,
  created_at: '2026-11-28T12:00:00.000Z',
  storage_path: 'user-1/exame/exam-1/result.pdf',
  signedUrl: 'https://storage.example/signed-secret',
}

describe('user data backup', () => {
  it('includes the account records and only attachment metadata', () => {
    const backup = createUserDataBackup({
      userId: 'user-1',
      exportedAt: '2026-11-28T12:30:00.000Z',
      patients: [patient],
      consultations: [consultation],
      exams: [exam],
      attachments: [attachmentWithPrivateFields],
    })

    expect(backup).toMatchObject({
      formato: 'zelo-backup-v1',
      exportado_em: '2026-11-28T12:30:00.000Z',
      usuario_id: 'user-1',
      pacientes: [patient],
      consultas: [consultation],
      exames: [exam],
      anexos: [
        {
          id: 'attachment-1',
          user_id: 'user-1',
          tipo: 'exame',
          referencia_id: 'exam-1',
          nome_original: 'resultado.pdf',
          mime_type: 'application/pdf',
          tamanho: 1024,
          created_at: '2026-11-28T12:00:00.000Z',
        },
      ],
    })
    expect(JSON.stringify(backup)).not.toContain('storage_path')
    expect(JSON.stringify(backup)).not.toContain('signed-secret')
  })

  it('fetches every page in stable id order and does not expose query errors', async () => {
    const rows = Array.from({ length: 1_001 }, (_, index) => ({
      id: String(index).padStart(4, '0'),
    }))
    const fetchPage = vi.fn(async (afterId?: string) => {
      const start = afterId ? Number(afterId) + 1 : 0
      return {
        data: rows.slice(start, start + 500),
        error: null,
        count: rows.length,
      }
    })

    const result = await fetchAllExportRows(fetchPage)
    expect(result).toHaveLength(1_001)
    expect(fetchPage).toHaveBeenCalledTimes(3)
    expect(result[0]?.id).toBe('0000')
    expect(result.at(-1)?.id).toBe('1000')

    await expect(
      fetchAllExportRows(async () => ({
        data: null,
        error: { message: 'permission denied for table pacientes' },
        count: null,
      })),
    ).rejects.toThrow(
      'Não foi possível consultar todos os dados para o backup.',
    )
  })
})
