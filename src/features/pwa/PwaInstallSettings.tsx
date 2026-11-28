import { Download, Smartphone } from 'lucide-react'
import { Card } from '@/components/ui/card'

export function PwaInstallSettings() {
  return (
    <section aria-labelledby="install-zelo-title">
      <Card className="pwa-install-settings">
        <header className="settings-section__header">
          <div className="pwa-install-settings__heading">
            <span className="notification-settings__icon">
              <Download aria-hidden="true" size={21} />
            </span>
            <div>
              <h3 id="install-zelo-title">Instalar o Zelo</h3>
              <p>
                Adicione o app à tela inicial para abrir em uma janela própria.
              </p>
            </div>
          </div>
        </header>

        <ol className="pwa-install-steps">
          <li>
            <Download aria-hidden="true" size={18} />
            <div>
              <h4>Chrome, Edge e navegadores compatíveis</h4>
              <p>
                Abra o menu do navegador e escolha “Instalar app” ou “Adicionar
                à tela inicial”. O nome da opção pode variar.
              </p>
            </div>
          </li>
          <li>
            <Smartphone aria-hidden="true" size={18} />
            <div>
              <h4>iPhone ou iPad</h4>
              <p>
                No Safari, toque em Compartilhar → Adicionar à Tela de Início →
                Adicionar.
              </p>
            </div>
          </li>
        </ol>

        <p className="pwa-install-settings__privacy">
          O Zelo pode abrir sem conexão, mas consultas, exames e anexos exigem
          internet. Nenhum dado de saúde é guardado pelo modo offline.
        </p>
      </Card>
    </section>
  )
}
