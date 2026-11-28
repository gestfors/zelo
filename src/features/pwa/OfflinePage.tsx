import { RefreshCw, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface OfflinePageProps {
  onCheckConnection: () => void
}

export function OfflinePage({ onCheckConnection }: OfflinePageProps) {
  return (
    <main aria-labelledby="offline-title" className="offline-page">
      <div className="offline-page__content">
        <span aria-hidden="true" className="offline-page__icon">
          <WifiOff size={28} />
        </span>
        <h1 id="offline-title">Sem conexão com a internet</h1>
        <p>
          Para proteger os dados da sua família, o Zelo oculta informações de
          saúde que estavam carregadas anteriormente. Conecte-se para consultar
          registros atualizados.
        </p>
        <Button onClick={onCheckConnection} variant="outline">
          <RefreshCw aria-hidden="true" size={17} />
          Verificar conexão
        </Button>
      </div>
    </main>
  )
}
