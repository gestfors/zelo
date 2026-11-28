import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Paperclip,
  Trash2,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDateTime } from '@/lib/dates'
import {
  attachmentMaxBytes,
  deleteAttachment,
  getAttachmentSignedUrl,
  getAttachmentValidationError,
  listAttachments,
  uploadAttachment,
  type Attachment,
} from './attachments-api'
import type { EventKind } from './api'

interface AttachmentsPanelProps {
  kind: EventKind
  eventId: string
}

interface UploadSummary {
  uploaded: number
  failed: number
  cleanupFailed: boolean
  compressionFailed: boolean
}

function formatBytes(bytes: number | null) {
  if (!bytes) return 'Tamanho indisponível'
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AttachmentsPanel({ eventId, kind }: AttachmentsPanelProps) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedForDeletion, setSelectedForDeletion] =
    useState<Attachment | null>(null)
  const userId = session?.user.id
  const queryKey = ['attachments', userId, kind, eventId]
  const attachmentsQuery = useQuery({
    queryKey,
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return listAttachments(userId, kind, eventId)
    },
    enabled: Boolean(userId && eventId),
  })

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]): Promise<UploadSummary> => {
      if (!userId) throw new Error('Sessão indisponível.')

      let uploaded = 0
      let failed = 0
      let cleanupFailed = false
      let compressionFailed = false

      for (const file of files) {
        try {
          await uploadAttachment(userId, kind, eventId, file)
          uploaded += 1
        } catch (error) {
          failed += 1
          if (
            error instanceof Error &&
            error.message === 'UPLOAD_OBJECT_CLEANUP_FAILED'
          ) {
            cleanupFailed = true
          }
          if (
            error instanceof Error &&
            error.message === 'IMAGE_COMPRESSION_FAILED'
          ) {
            compressionFailed = true
          }
        }
      }

      return { uploaded, failed, cleanupFailed, compressionFailed }
    },
    onSuccess: async (result) => {
      if (result.uploaded > 0) {
        await queryClient.invalidateQueries({ queryKey })
      }

      if (result.cleanupFailed) {
        toast.error(
          'O registro do anexo falhou e um arquivo pode ter permanecido no armazenamento. Revise o armazenamento antes de tentar novamente.',
        )
      } else if (result.compressionFailed) {
        toast.error(
          result.uploaded > 0
            ? 'Parte dos arquivos foi enviada. Converta as imagens que falharam para JPG ou PNG e tente novamente.'
            : 'Não foi possível comprimir uma imagem neste navegador. Converta-a para JPG ou PNG e tente novamente.',
        )
      } else if (result.failed > 0) {
        toast.error(
          result.uploaded > 0
            ? 'Parte dos anexos foi enviada; outros não puderam ser processados.'
            : 'Não foi possível enviar os anexos. Confira o formato e tente novamente.',
        )
      } else {
        toast.success(
          result.uploaded === 1
            ? 'Anexo enviado.'
            : `${result.uploaded} anexos enviados.`,
        )
      }
    },
    onError: () => {
      toast.error('Não foi possível iniciar o envio dos anexos.')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (attachment: Attachment) => {
      if (!userId) throw new Error('Sessão indisponível.')
      return deleteAttachment(userId, attachment)
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey })
      setSelectedForDeletion(null)
      if (result.complete) {
        toast.success('Anexo removido.')
      } else {
        toast.error(
          'O arquivo foi removido, mas o registro do anexo continua salvo. Atualize e tente novamente.',
        )
      }
    },
    onError: () => {
      toast.error('Não foi possível remover o arquivo. O registro foi mantido.')
    },
  })

  async function openSignedFile(attachment: Attachment, download = false) {
    const newWindow = window.open('about:blank', '_blank')
    if (!newWindow) {
      toast.error('Permita a abertura de uma nova aba para acessar o anexo.')
      return
    }

    try {
      if (!userId) throw new Error('Sessão indisponível.')
      const signedUrl = await getAttachmentSignedUrl(
        userId,
        attachment.id,
        download ? attachment.nome_original : undefined,
      )
      newWindow.opener = null
      newWindow.location.replace(signedUrl)
    } catch {
      newWindow.close()
      toast.error('Não foi possível abrir o anexo. Tente novamente.')
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return

    const selectedFiles = Array.from(files)
    const invalidFile = selectedFiles.find(getAttachmentValidationError)
    if (invalidFile) {
      const error = getAttachmentValidationError(invalidFile)
      if (error) toast.error(error)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    uploadMutation.mutate(selectedFiles)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <Card className="attachments-panel">
      <header className="attachments-panel__header">
        <div>
          <h2>Anexos</h2>
          <p>Arquivos privados, acessíveis apenas pela sua conta.</p>
        </div>
        <Button
          disabled={uploadMutation.isPending}
          loading={uploadMutation.isPending}
          onClick={() => fileInputRef.current?.click()}
          variant="secondary"
        >
          <Paperclip aria-hidden="true" size={17} />
          Adicionar arquivos
        </Button>
        <input
          accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
          aria-label="Selecionar PDFs ou imagens"
          className="visually-hidden"
          multiple
          onChange={(event) => handleFiles(event.target.files)}
          ref={fileInputRef}
          type="file"
        />
      </header>
      <p className="attachments-panel__hint">
        PDF ou imagens JPG, PNG, WebP e HEIC · até{' '}
        {attachmentMaxBytes / (1024 * 1024)} MiB por arquivo.
      </p>

      {attachmentsQuery.isLoading && (
        <p aria-live="polite" className="detail-loading">
          Carregando anexos…
        </p>
      )}
      {attachmentsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os anexos.</p>
          <Button
            onClick={() => void attachmentsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}
      {attachmentsQuery.isSuccess && attachmentsQuery.data.length === 0 && (
        <p className="attachments-empty">
          Ainda não há arquivos anexados a este registro.
        </p>
      )}
      {attachmentsQuery.isSuccess && attachmentsQuery.data.length > 0 && (
        <ul className="attachment-list">
          {attachmentsQuery.data.map((attachment) => (
            <li className="attachment-item" key={attachment.id}>
              <span aria-hidden="true" className="attachment-item__icon">
                {attachment.mime_type?.startsWith('image/') ? (
                  <FileImage size={19} />
                ) : (
                  <FileText size={19} />
                )}
              </span>
              <div className="attachment-item__details">
                <strong>{attachment.nome_original}</strong>
                <span>
                  {formatBytes(attachment.tamanho)} ·{' '}
                  {formatDateTime(attachment.created_at)}
                </span>
              </div>
              <div className="attachment-item__actions">
                <Button
                  aria-label={`Visualizar ${attachment.nome_original}`}
                  onClick={() => void openSignedFile(attachment)}
                  size="small"
                  variant="ghost"
                >
                  <ExternalLink aria-hidden="true" size={16} />
                  Visualizar
                </Button>
                <Button
                  aria-label={`Baixar ${attachment.nome_original}`}
                  onClick={() => void openSignedFile(attachment, true)}
                  size="small"
                  variant="ghost"
                >
                  <Download aria-hidden="true" size={16} />
                  Baixar
                </Button>
                <Button
                  aria-label={`Excluir ${attachment.nome_original}`}
                  onClick={() => setSelectedForDeletion(attachment)}
                  size="small"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" size={16} />
                  Excluir
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        description="O arquivo será removido do armazenamento privado e do registro."
        footer={
          <>
            <Button
              onClick={() => setSelectedForDeletion(null)}
              variant="outline"
            >
              Voltar
            </Button>
            <Button
              loading={deleteMutation.isPending}
              onClick={() => {
                if (selectedForDeletion) {
                  deleteMutation.mutate(selectedForDeletion)
                }
              }}
              variant="destructive"
            >
              Excluir anexo
            </Button>
          </>
        }
        onOpenChange={(open) => {
          if (!open) setSelectedForDeletion(null)
        }}
        open={Boolean(selectedForDeletion)}
        title="Excluir anexo?"
      >
        <p className="dialog-copy">
          {selectedForDeletion?.nome_original
            ? `O arquivo “${selectedForDeletion.nome_original}” será removido.`
            : 'O arquivo será removido.'}{' '}
          Essa ação não pode ser desfeita.
        </p>
      </Dialog>
    </Card>
  )
}
