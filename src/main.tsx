import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'
import App from './App'
import { AppProviders } from './app/AppProviders'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Elemento raiz do aplicativo não encontrado.')
}

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
)
