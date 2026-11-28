import type { Tables } from '@/types/database.types'
import { getSupabaseClient } from '@/lib/supabase'
import type { EventKind } from './api'

export type Attachment = Tables<'anexos'>

export const attachmentMaxBytes = 10 * 1024 * 1024

const allowedMimeTypes = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
])

export function getAttachmentValidationError(file: File) {
  if (!allowedMimeTypes.has(file.type)) {
    return 'Escolha um PDF ou uma imagem JPG, PNG, WebP ou HEIC.'
  }
  if (file.size > attachmentMaxBytes) {
    return 'Cada arquivo deve ter no máximo 10 MiB.'
  }
  return null
}

async function prepareFile(file: File) {
  if (!file.type.startsWith('image/')) return file

  const { default: imageCompression } =
    await import('browser-image-compression')
  const compressed = await imageCompression(file, {
    maxSizeMB: 9.5,
    maxWidthOrHeight: 3200,
    initialQuality: 0.9,
    useWebWorker: true,
    preserveExif: false,
  })

  if (compressed.size > attachmentMaxBytes) {
    throw new Error('IMAGE_TOO_LARGE_AFTER_COMPRESSION')
  }

  return new File([compressed], file.name, {
    type: compressed.type || file.type,
    lastModified: file.lastModified,
  })
}

function extensionFor(file: File) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (extension && /^[a-z0-9]{1,8}$/.test(extension)) return extension

  if (file.type === 'application/pdf') return 'pdf'
  if (file.type === 'image/jpeg') return 'jpg'
  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/webp') return 'webp'
  return 'heic'
}

export async function listAttachments(
  userId: string,
  kind: EventKind,
  eventId: string,
) {
  const { data, error } = await getSupabaseClient()
    .from('anexos')
    .select('*')
    .eq('user_id', userId)
    .eq('tipo', kind)
    .eq('referencia_id', eventId)
    .order('created_at', { ascending: false })

  if (error) throw new Error('Não foi possível carregar os anexos.')
  return data
}

export async function uploadAttachment(
  userId: string,
  kind: EventKind,
  eventId: string,
  file: File,
) {
  const validationError = getAttachmentValidationError(file)
  if (validationError) throw new Error(validationError)

  let preparedFile: File
  try {
    preparedFile = await prepareFile(file)
  } catch {
    throw new Error('IMAGE_COMPRESSION_FAILED')
  }
  const path = `${userId}/${kind}/${eventId}/${crypto.randomUUID()}.${extensionFor(preparedFile)}`
  const client = getSupabaseClient()
  const { error: uploadError } = await client.storage
    .from('anexos')
    .upload(path, preparedFile, {
      contentType: preparedFile.type,
      upsert: false,
    })

  if (uploadError) throw new Error('Não foi possível enviar o anexo.')

  const { error: metadataError } = await client.from('anexos').insert({
    user_id: userId,
    tipo: kind,
    referencia_id: eventId,
    storage_path: path,
    nome_original: file.name,
    mime_type: file.type,
    tamanho: preparedFile.size,
  })

  if (metadataError) {
    const { error: cleanupError } = await client.storage
      .from('anexos')
      .remove([path])

    if (cleanupError) {
      throw new Error('UPLOAD_OBJECT_CLEANUP_FAILED')
    }
    throw new Error('UPLOAD_METADATA_FAILED')
  }
}

export async function getAttachmentSignedUrl(
  userId: string,
  attachmentId: string,
  downloadName?: string,
) {
  const client = getSupabaseClient()
  const { data: attachment, error: metadataError } = await client
    .from('anexos')
    .select('storage_path')
    .eq('id', attachmentId)
    .eq('user_id', userId)
    .maybeSingle()

  if (metadataError || !attachment) {
    throw new Error('Não foi possível localizar este anexo.')
  }

  const { data, error } = downloadName
    ? await client.storage
        .from('anexos')
        .createSignedUrl(attachment.storage_path, 60, {
          download: downloadName,
        })
    : await client.storage
        .from('anexos')
        .createSignedUrl(attachment.storage_path, 60)

  if (error) throw new Error('Não foi possível abrir o anexo.')
  return data.signedUrl
}

export type DeleteAttachmentResult =
  { complete: true } | { complete: false; reason: 'metadata' }

export async function deleteAttachment(
  userId: string,
  attachment: Attachment,
): Promise<DeleteAttachmentResult> {
  const client = getSupabaseClient()
  const { error: storageError } = await client.storage
    .from('anexos')
    .remove([attachment.storage_path])

  if (storageError) throw new Error('Não foi possível remover o arquivo.')

  const { data, error } = await client
    .from('anexos')
    .delete()
    .eq('id', attachment.id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()

  if (error || !data) return { complete: false, reason: 'metadata' }
  return { complete: true }
}
