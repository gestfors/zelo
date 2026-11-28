import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/AuthContext'
import { deleteEvent, type EventKind } from './api'

interface EventDeleteActionProps {
  kind: EventKind
  eventId: string
  compact?: boolean
  onDeleted?: () => void
}

export function EventDeleteAction({
  compact = false,
  eventId,
  kind,
  onDeleted,
}: EventDeleteActionProps) {
  const { session } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const label = kind === 'consulta' ? 'consulta' : 'exame'
  const demonstrative = kind === 'consulta' ? 'desta consulta' : 'deste exame'

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!session?.user.id) throw new Error('Sessão indisponível.')
      return deleteEvent(session.user.id, kind, eventId)
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events', kind] }),
        queryClient.invalidateQueries({ queryKey: ['event', kind] }),
        queryClient.invalidateQueries({ queryKey: ['reminders'] }),
        queryClient.invalidateQueries({ queryKey: ['reminder-history'] }),
        queryClient.invalidateQueries({ queryKey: ['sent-email-reminders'] }),
      ])
      setIsDialogOpen(false)
      toast.success(`${label === 'consulta' ? 'Consulta' : 'Exame'} excluído.`)
      if (onDeleted) onDeleted()
      else if (!compact)
        navigate(kind === 'consulta' ? '/consultas' : '/exames')
    },
    onError: () => {
      toast.error(
        `Não foi possível excluir o ${label}. Confira sua conexão e tente novamente.`,
      )
    },
  })

  return (
    <>
      <Button
        aria-label={`Excluir ${label}`}
        className="event-delete-action"
        onClick={() => setIsDialogOpen(true)}
        size="small"
        title={`Excluir ${label}`}
        variant="destructive"
      >
        <Trash2 aria-hidden="true" size={17} />
        {!compact && `Excluir ${label}`}
      </Button>

      <Dialog
        description={`O registro e os anexos ${demonstrative} serão excluídos permanentemente.`}
        footer={
          <>
            <Button
              disabled={deleteMutation.isPending}
              onClick={() => setIsDialogOpen(false)}
              variant="outline"
            >
              Manter registro
            </Button>
            <Button
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
              variant="destructive"
            >
              Excluir {label}
            </Button>
          </>
        }
        onOpenChange={setIsDialogOpen}
        open={isDialogOpen}
        title={`Excluir ${label}?`}
      >
        <p className="dialog-copy">
          Esta ação não pode ser desfeita. Os arquivos anexados também serão
          removidos.
        </p>
      </Dialog>
    </>
  )
}
