import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'
import { useAuth } from './AuthContext'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'

function getReturnPath(state: unknown) {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return undefined
  }

  const from = state.from
  if (typeof from !== 'object' || from === null || !('pathname' in from)) {
    return undefined
  }

  return typeof from.pathname === 'string' ? from.pathname : undefined
}

export function LoginPage() {
  const { status } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const returnPath = getReturnPath(location.state)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')

    if (!supabase) {
      setFormError(
        'Configure o Supabase no arquivo .env.local antes de entrar.',
      )
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        setFormError(
          'Não foi possível entrar. Confira seus dados e tente novamente.',
        )
        return
      }

      navigate(returnPath || '/', { replace: true })
    } catch {
      setFormError('Não foi possível entrar. Tente novamente em instantes.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section aria-labelledby="login-title" className="auth-panel">
        <Link aria-label="Zelo, início" className="auth-brand" to="/">
          Zelo
        </Link>
        <h1 id="login-title">Acesse o Zelo</h1>
        <p className="auth-intro">
          Entre com o e-mail e a senha da sua conta familiar.
        </p>

        {!isSupabaseConfigured && (
          <p className="auth-message" role="status">
            Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY em .env.local
            para habilitar o acesso.
          </p>
        )}
        {status === 'error' && (
          <p className="auth-message auth-message--error" role="alert">
            Não foi possível verificar sua sessão. Tente entrar novamente.
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <TextField
            autoComplete="email"
            disabled={!isSupabaseConfigured || isSubmitting}
            label="E-mail"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
          <TextField
            autoComplete="current-password"
            disabled={!isSupabaseConfigured || isSubmitting}
            label="Senha"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {formError && (
            <p className="auth-message auth-message--error" role="alert">
              {formError}
            </p>
          )}
          <Button
            disabled={!isSupabaseConfigured}
            loading={isSubmitting}
            type="submit"
          >
            Entrar
          </Button>
        </form>

        <p className="auth-footnote">
          O acesso é somente por convite. Ao receber o seu, use o link do e-mail
          para criar sua senha.
        </p>
      </section>
    </main>
  )
}
