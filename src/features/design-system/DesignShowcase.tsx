import { useState } from 'react'
import { HeartHandshake } from 'lucide-react'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Card } from '../../components/ui/card'
import { Dialog } from '../../components/ui/dialog'
import { EmptyState } from '../../components/ui/empty-state'
import { TextField } from '../../components/ui/text-field'

const colorTokens = [
  { label: 'Fundo', token: '--background' },
  { label: 'Superfície', token: '--card' },
  { label: 'Texto principal', token: '--foreground' },
  { label: 'Texto secundário', token: '--muted-foreground' },
  { label: 'Coral de destaque', token: '--brand-coral' },
  { label: 'Ação primária', token: '--primary' },
  { label: 'Coral suave', token: '--brand-coral-soft' },
  { label: 'Sálvia', token: '--sage' },
  { label: 'Fundo de apoio', token: '--secondary' },
  { label: 'Sucesso (destaque)', token: '--success' },
  { label: 'Sucesso', token: '--success-background' },
  { label: 'Atenção (destaque)', token: '--warning' },
  { label: 'Atenção', token: '--warning-background' },
  { label: 'Erro (destaque)', token: '--destructive' },
  { label: 'Erro', token: '--destructive-background' },
]

function ColorSamples() {
  return (
    <div className="token-grid">
      {colorTokens.map(({ label, token }) => (
        <div
          aria-label={`Amostra de cor: ${label}`}
          className="token-swatch"
          key={token}
          style={{ backgroundColor: `var(${token})` }}
        >
          <span>{label}</span>
          <span>{token}</span>
        </div>
      ))}
    </div>
  )
}

export function DesignShowcase() {
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <div className="design-showcase">
      <header className="showcase-heading">
        <h1>Design system</h1>
        <p>
          Cores, tipografia e componentes do Zelo. Esta página existe somente
          durante o desenvolvimento.
        </p>
      </header>

      <section aria-labelledby="tokens-heading" className="showcase-section">
        <h2 id="tokens-heading">Cores e tokens</h2>
        <ColorSamples />
      </section>

      <section aria-labelledby="type-heading" className="showcase-section">
        <h2 id="type-heading">Tipografia</h2>
        <Card>
          <p className="type-sample type-sample--display">
            Cuidados da família
          </p>
          <p className="type-sample type-sample--body">
            Um lugar tranquilo para acompanhar a saúde de quem você ama.
          </p>
          <p className="showcase-note">
            Plus Jakarta Sans Variable com fallback sans-serif.
          </p>
        </Card>
      </section>

      <section aria-labelledby="buttons-heading" className="showcase-section">
        <h2 id="buttons-heading">Botões e estados</h2>
        <Card>
          <div className="showcase-stack">
            <Button>Ação principal</Button>
            <Button variant="secondary">Apoio</Button>
            <Button variant="outline">Contorno</Button>
            <Button variant="ghost">Neutro</Button>
            <Button variant="destructive">Destrutivo</Button>
            <Button disabled>Desabilitado</Button>
            <Button loading>Salvando</Button>
            <Button size="small">Compacto</Button>
            <Button size="large" variant="secondary">
              Alvo amplo
            </Button>
          </div>
        </Card>
      </section>

      <section aria-labelledby="status-heading" className="showcase-section">
        <h2 id="status-heading">Status e cartões</h2>
        <div className="showcase-grid">
          <Card>
            <div className="showcase-card-content">
              <div>
                <h3 className="showcase-card-title">Exemplo de cartão</h3>
                <p className="showcase-note">
                  Hierarquia clara, borda sutil e espaço confortável.
                </p>
              </div>
              <Badge variant="success">Confirmado</Badge>
            </div>
          </Card>
          <Card>
            <div className="showcase-card-content">
              <div>
                <h3 className="showcase-card-title">Atenção necessária</h3>
                <p className="showcase-note">
                  Ícone e rótulo acompanham a cor de cada estado.
                </p>
              </div>
              <Badge variant="warning">Revisar</Badge>
            </div>
          </Card>
          <Card>
            <div className="showcase-stack">
              <Badge variant="neutral">Pendente</Badge>
              <Badge variant="info">Informação</Badge>
              <Badge variant="error">Cancelado</Badge>
            </div>
          </Card>
        </div>
      </section>

      <section aria-labelledby="fields-heading" className="showcase-section">
        <h2 id="fields-heading">Campos</h2>
        <Card>
          <div className="showcase-field-stack">
            <TextField
              hint="Ajuda curta aparece logo abaixo do campo."
              label="Local do compromisso"
              placeholder="Digite um local"
            />
            <TextField
              defaultValue="Valor demonstrativo"
              error="Confira este campo antes de continuar."
              label="Campo com erro"
            />
            <TextField
              defaultValue="Campo indisponível"
              disabled
              label="Campo desabilitado"
            />
          </div>
        </Card>
      </section>

      <section aria-labelledby="empty-heading" className="showcase-section">
        <h2 id="empty-heading">Estado vazio</h2>
        <EmptyState
          description="Uma mensagem clara ajuda a entender o que está faltando, sem depender de cor ou ilustração."
          icon={HeartHandshake}
          title="Ainda não há informações por aqui"
        />
      </section>

      <section aria-labelledby="dialog-heading" className="showcase-section">
        <h2 id="dialog-heading">Diálogo</h2>
        <Card>
          <p className="showcase-note">
            Use Escape ou o botão de fechar para dispensar o diálogo.
          </p>
          <div className="showcase-dialog-action">
            <Button onClick={() => setDialogOpen(true)}>
              Abrir demonstração
            </Button>
          </div>
        </Card>
      </section>

      <Dialog
        description="Este exemplo mostra a hierarquia, o foco e as ações de um diálogo."
        footer={
          <Button onClick={() => setDialogOpen(false)} variant="secondary">
            Entendi
          </Button>
        }
        onOpenChange={setDialogOpen}
        open={dialogOpen}
        title="Demonstração de diálogo"
      >
        <p className="showcase-note">
          O diálogo usa o elemento nativo do navegador para manter o foco e
          permitir o fechamento pelo teclado.
        </p>
      </Dialog>
    </div>
  )
}
