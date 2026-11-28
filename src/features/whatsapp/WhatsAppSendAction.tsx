import { Check, MessageCircle, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { EventRecord } from '@/features/consultas-exames/api'
import type { Patient } from '@/features/pacientes/api'
import { formatDateTime } from '@/lib/dates'
import { useUpdateWhatsAppSentAt } from './hooks'
import {
  createWhatsAppUrl,
  getWhatsAppTemplateData,
  renderWhatsAppTemplate,
} from './model'

interface WhatsAppSendActionProps {
  event: EventRecord
  patient?: Patient
  patientLoading?: boolean
  patientError?: boolean
  template: string
  showNotice?: boolean
}

function getPhoneMessage(
  patient: Patient | undefined,
  patientLoading: boolean,
  patientError: boolean,
) {
  if (patientLoading) return 'Carregando telefone do paciente…'
  if (patientError) return 'Não foi possível carregar o telefone do paciente.'
  if (!patient) return 'O paciente deste evento está indisponível.'
  if (!patient.telefone) {
    return 'Este paciente não tem telefone cadastrado.'
  }
  return 'O telefone cadastrado é inválido.'
}

export function WhatsAppSendAction({
  event,
  patient,
  patientError = false,
  patientLoading = false,
  showNotice = false,
  template,
}: WhatsAppSendActionProps) {
  const [hasOpenedWhatsApp, setHasOpenedWhatsApp] = useState(false)
  const updateSentAt = useUpdateWhatsAppSentAt()
  const message = renderWhatsAppTemplate(
    template,
    getWhatsAppTemplateData(event, patient?.nome ?? ''),
  )
  const whatsAppUrl = message.trim()
    ? createWhatsAppUrl(patient?.telefone, message)
    : null
  const sentAt = event.record.whatsapp_enviado_em

  function updateSentStatus(nextSentAt: string | null) {
    updateSentAt.mutate(
      { kind: event.kind, eventId: event.record.id, sentAt: nextSentAt },
      {
        onSuccess: () => {
          setHasOpenedWhatsApp(false)
          toast.success(
            nextSentAt
              ? 'Envio marcado como realizado.'
              : 'Marcação de envio desfeita.',
          )
        },
        onError: () => {
          toast.error('Não foi possível atualizar a marcação. Tente novamente.')
        },
      },
    )
  }

  return (
    <div className="whatsapp-send-action">
      {whatsAppUrl ? (
        <a
          className="ui-button ui-button--primary ui-button--small"
          href={whatsAppUrl}
          onClick={() => setHasOpenedWhatsApp(true)}
          rel="noopener noreferrer"
          target="_blank"
        >
          <MessageCircle aria-hidden="true" size={16} />
          Enviar no WhatsApp
        </a>
      ) : (
        <div className="whatsapp-send-action__missing">
          <p>
            {!message.trim()
              ? 'O modelo não gerou uma mensagem. Revise-o em Configurações → Lembretes.'
              : getPhoneMessage(patient, patientLoading, patientError)}
          </p>
          {patient && !patient.telefone && (
            <Link className="whatsapp-patient-link" to="/pacientes">
              Cadastrar telefone
            </Link>
          )}
          {patient?.telefone && (
            <Link className="whatsapp-patient-link" to="/pacientes">
              Corrigir telefone
            </Link>
          )}
        </div>
      )}

      {sentAt ? (
        <div className="whatsapp-send-action__sent">
          <Badge variant="success">Marcado como enviado</Badge>
          <time dateTime={sentAt}>em {formatDateTime(sentAt)}</time>
          <Button
            disabled={updateSentAt.isPending}
            loading={updateSentAt.isPending}
            onClick={() => updateSentStatus(null)}
            size="small"
            variant="outline"
          >
            <Undo2 aria-hidden="true" size={15} />
            Desfazer
          </Button>
        </div>
      ) : (
        hasOpenedWhatsApp &&
        whatsAppUrl && (
          <Button
            disabled={updateSentAt.isPending}
            loading={updateSentAt.isPending}
            onClick={() => updateSentStatus(new Date().toISOString())}
            size="small"
            variant="secondary"
          >
            <Check aria-hidden="true" size={15} />
            Marcar como enviado
          </Button>
        )
      )}

      {showNotice && (
        <p className="whatsapp-send-action__notice">
          Abrir o WhatsApp não confirma o envio. PDF e anexos não são incluídos
          automaticamente; envie-os manualmente quando necessário.
        </p>
      )}
    </div>
  )
}
