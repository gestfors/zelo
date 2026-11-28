import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, RotateCcw, UserRound } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TextField } from '@/components/ui/text-field'
import { useAuth } from '@/features/auth/AuthContext'
import { useUserProfile } from './hooks'
import { getAvatarValidationError, saveUserProfile } from './api'

const profileSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, 'Informe seu nome.')
    .max(100, 'Use no máximo 100 caracteres.'),
})

type ProfileValues = z.infer<typeof profileSchema>

function getAccountName(
  user: NonNullable<ReturnType<typeof useAuth>['session']>['user'],
) {
  const fullName = user.user_metadata.full_name
  const name = user.user_metadata.name
  if (typeof fullName === 'string' && fullName.trim()) return fullName.trim()
  if (typeof name === 'string' && name.trim()) return name.trim()
  return user.email?.split('@')[0] ?? ''
}

export function ProfileSettings() {
  const { session } = useAuth()
  const user = session?.user
  const userId = user?.id
  const email = user?.email ?? ''
  const accountName = user ? getAccountName(user) : ''
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const profileQuery = useUserProfile(userId)
  const profile = profileQuery.data?.profile ?? null
  const imagePreview = useMemo(
    () => (avatarFile ? URL.createObjectURL(avatarFile) : null),
    [avatarFile],
  )
  const avatarUrl = removeAvatar
    ? null
    : (imagePreview ?? profileQuery.data?.avatarUrl ?? null)
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { nome: accountName },
  })

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  useEffect(() => {
    reset({ nome: profile?.nome ?? accountName })
  }, [accountName, profile?.nome, reset])

  const saveProfile = useMutation({
    mutationFn: async ({ nome }: ProfileValues) => {
      if (!userId) throw new Error('Sessão indisponível.')
      await saveUserProfile({
        avatarFile,
        name: nome.trim(),
        previousAvatarPath: profile?.avatar_path ?? null,
        removeAvatar,
        userId,
      })
    },
    onSuccess: async () => {
      setAvatarFile(null)
      setRemoveAvatar(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
      await queryClient.invalidateQueries({
        queryKey: ['user-profile', userId],
      })
      toast.success('Perfil atualizado.')
    },
    onError: (error) => {
      if (error.message === 'IMAGE_COMPRESSION_FAILED') {
        toast.error('Não foi possível preparar a imagem. Escolha outra foto.')
        return
      }
      if (error.message === 'AVATAR_UPLOAD_FAILED') {
        toast.error('Não foi possível enviar a foto. Tente novamente.')
        return
      }
      toast.error(
        'Não foi possível salvar o perfil. Confira a conexão e a configuração do Supabase.',
      )
    },
  })

  function handleAvatarSelection(file: File | undefined) {
    if (!file) return
    const validationError = getAvatarValidationError(file)
    if (validationError) {
      toast.error(validationError)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    setAvatarFile(file)
    setRemoveAvatar(false)
  }

  const initials = (profile?.nome ?? accountName)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('pt-BR'))
    .join('')

  return (
    <section aria-labelledby="profile-settings-title">
      <Card className="profile-settings">
        <header className="settings-section__header">
          <div className="profile-settings__heading">
            <span className="notification-settings__icon">
              <UserRound aria-hidden="true" size={21} />
            </span>
            <div>
              <h3 id="profile-settings-title">Meu perfil</h3>
              <p>Personalize seu nome e sua foto no Zelo.</p>
            </div>
          </div>
        </header>

        {profileQuery.isError && (
          <div className="data-error" role="alert">
            <p>
              Não foi possível carregar o perfil. Confira se executou a consulta
              SQL de perfis e avatares no Supabase.
            </p>
            <Button
              onClick={() => void profileQuery.refetch()}
              variant="outline"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        <form
          className="profile-settings__form"
          onSubmit={handleSubmit((values) => saveProfile.mutate(values))}
        >
          <div className="profile-settings__avatar-row">
            <span
              aria-label="Prévia da foto do perfil"
              className="profile-avatar"
            >
              {avatarUrl ? (
                <img alt="" src={avatarUrl} />
              ) : initials ? (
                <span aria-hidden="true">{initials}</span>
              ) : (
                <UserRound aria-hidden="true" size={26} />
              )}
            </span>
            <div className="profile-settings__avatar-actions">
              <input
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) =>
                  handleAvatarSelection(event.currentTarget.files?.[0])
                }
                ref={fileInputRef}
                type="file"
              />
              <Button
                onClick={() => fileInputRef.current?.click()}
                type="button"
                variant="outline"
              >
                <ImagePlus aria-hidden="true" size={17} />
                Escolher foto
              </Button>
              {(profile?.avatar_path || avatarFile) && !removeAvatar && (
                <Button
                  onClick={() => {
                    setAvatarFile(null)
                    setRemoveAvatar(true)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  type="button"
                  variant="ghost"
                >
                  <RotateCcw aria-hidden="true" size={16} />
                  Remover foto
                </Button>
              )}
              <p>JPG, PNG ou WebP. Máximo de 5 MiB.</p>
            </div>
          </div>

          <div className="profile-settings__fields">
            <TextField
              autoComplete="name"
              error={errors.nome?.message}
              label="Nome"
              maxLength={100}
              placeholder="Seu nome"
              required
              {...register('nome')}
            />
            <TextField
              autoComplete="email"
              label="E-mail da conta"
              readOnly
              value={email}
            />
          </div>

          <div className="profile-settings__actions">
            <Button
              disabled={profileQuery.isLoading || profileQuery.isError}
              loading={saveProfile.isPending}
              type="submit"
            >
              Salvar perfil
            </Button>
          </div>
        </form>
      </Card>
    </section>
  )
}
