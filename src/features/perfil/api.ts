import type { Tables } from '@/types/database.types'
import { getSupabaseClient } from '@/lib/supabase'

export type UserProfile = Tables<'perfis'>

export interface UserProfileResult {
  profile: UserProfile | null
  avatarUrl: string | null
}

const allowedAvatarTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
export const avatarMaxBytes = 5 * 1024 * 1024

export function getAvatarValidationError(file: File) {
  if (!allowedAvatarTypes.has(file.type)) {
    return 'Escolha uma imagem JPG, PNG ou WebP.'
  }
  if (file.size > avatarMaxBytes) {
    return 'A imagem deve ter no máximo 5 MiB.'
  }
  return null
}

function extensionFor(file: File) {
  if (file.type === 'image/jpeg') return 'jpg'
  if (file.type === 'image/png') return 'png'
  return 'webp'
}

async function compressAvatar(file: File) {
  const { default: imageCompression } =
    await import('browser-image-compression')
  const compressed = await imageCompression(file, {
    maxSizeMB: 1,
    maxWidthOrHeight: 512,
    initialQuality: 0.88,
    useWebWorker: true,
    preserveExif: false,
  })

  return new File([compressed], `avatar.${extensionFor(compressed)}`, {
    type: compressed.type || file.type,
    lastModified: file.lastModified,
  })
}

export async function getUserProfile(
  userId: string,
): Promise<UserProfileResult> {
  const client = getSupabaseClient()
  const { data, error } = await client
    .from('perfis')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw new Error('Não foi possível carregar o perfil.')

  let avatarUrl: string | null = null
  if (data?.avatar_path) {
    const { data: signedUrl } = await client.storage
      .from('avatares')
      .createSignedUrl(data.avatar_path, 60 * 60)
    avatarUrl = signedUrl?.signedUrl ?? null
  }

  return { profile: data, avatarUrl }
}

export async function saveUserProfile({
  avatarFile,
  name,
  removeAvatar,
  userId,
  previousAvatarPath,
}: {
  avatarFile: File | null
  name: string
  previousAvatarPath: string | null
  removeAvatar: boolean
  userId: string
}) {
  const client = getSupabaseClient()
  let nextAvatarPath = removeAvatar ? null : previousAvatarPath
  let uploadedAvatarPath: string | null = null

  if (avatarFile) {
    const validationError = getAvatarValidationError(avatarFile)
    if (validationError) throw new Error(validationError)

    let compressed: File
    try {
      compressed = await compressAvatar(avatarFile)
    } catch {
      throw new Error('IMAGE_COMPRESSION_FAILED')
    }

    uploadedAvatarPath = `${userId}/${crypto.randomUUID()}.${extensionFor(compressed)}`
    const { error: uploadError } = await client.storage
      .from('avatares')
      .upload(uploadedAvatarPath, compressed, {
        contentType: compressed.type,
        upsert: false,
      })

    if (uploadError) throw new Error('AVATAR_UPLOAD_FAILED')
    nextAvatarPath = uploadedAvatarPath
  }

  const { error: saveError } = await client.from('perfis').upsert(
    {
      user_id: userId,
      nome: name,
      avatar_path: nextAvatarPath,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )

  if (saveError) {
    if (uploadedAvatarPath) {
      await client.storage.from('avatares').remove([uploadedAvatarPath])
    }
    throw new Error('PROFILE_SAVE_FAILED')
  }

  if (previousAvatarPath && previousAvatarPath !== nextAvatarPath) {
    await client.storage.from('avatares').remove([previousAvatarPath])
  }
}
