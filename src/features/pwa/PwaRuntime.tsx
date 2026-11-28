import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/components/ui/button'

export function PwaRuntime() {
  const {
    needRefresh: [needsRefresh, setNeedsRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true })

  if (!needsRefresh) return null

  return (
    <aside
      aria-label="Atualização do Zelo"
      aria-live="polite"
      className="pwa-update-notice"
      role="status"
    >
      <div>
        <h2>Nova versão disponível</h2>
        <p>Atualize o Zelo para usar a versão mais recente.</p>
      </div>
      <div className="pwa-update-notice__actions">
        <Button onClick={() => void updateServiceWorker(true)} size="small">
          Atualizar agora
        </Button>
        <Button
          onClick={() => setNeedsRefresh(false)}
          size="small"
          variant="outline"
        >
          Depois
        </Button>
      </div>
    </aside>
  )
}
