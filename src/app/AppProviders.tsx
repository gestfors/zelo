import { type PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { PwaRuntime } from '@/features/pwa/PwaRuntime'

const queryClient = new QueryClient()

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <PwaRuntime />
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AuthProvider>{children}</AuthProvider>
      </BrowserRouter>
      <Toaster closeButton position="bottom-right" richColors />
    </QueryClientProvider>
  )
}
