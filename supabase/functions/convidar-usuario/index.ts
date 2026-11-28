// deno-lint-ignore no-import-prefix
import { createClient } from 'npm:@supabase/supabase-js@2'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (req: Request) => Response | Promise<Response>): void
}

const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8' }

function jsonResponse(
  body: Record<string, boolean | string>,
  status: number,
  corsOrigin: string,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...jsonHeaders,
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Headers':
        'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      Vary: 'Origin',
    },
  })
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const projectUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const appUrl = Deno.env.get('APP_URL')

  if (!projectUrl || !anonKey || !serviceRoleKey || !appUrl) {
    return new Response('Configuração indisponível', { status: 500 })
  }

  let allowedOrigin: string
  let allowedOrigins: Set<string>
  let redirectTo: string
  try {
    const site = new URL(appUrl)
    allowedOrigin = site.origin
    allowedOrigins = new Set([
      allowedOrigin,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ])
    redirectTo = new URL(
      'convite/aceitar',
      `${appUrl.replace(/\/$/, '')}/`,
    ).toString()
  } catch {
    return new Response('Configuração indisponível', { status: 500 })
  }

  const corsOrigin =
    origin && allowedOrigins.has(origin) ? origin : allowedOrigin
  if (origin && !allowedOrigins.has(origin)) {
    return jsonResponse({ error: 'Origem não autorizada.' }, 403, corsOrigin)
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Headers':
          'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        Vary: 'Origin',
      },
    })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405, corsOrigin)
  }

  const authorization = req.headers.get('authorization')
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) {
    return jsonResponse({ error: 'Não autorizado.' }, 401, corsOrigin)
  }

  const userClient = createClient(projectUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Não autorizado.' }, 401, corsOrigin)
  }
  if (userData.user.app_metadata?.zelo_role !== 'admin') {
    return jsonResponse(
      { error: 'Apenas administradores podem convidar.' },
      403,
      corsOrigin,
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'Informe um e-mail válido.' }, 400, corsOrigin)
  }

  const email =
    typeof body === 'object' &&
    body !== null &&
    'email' in body &&
    typeof body.email === 'string'
      ? body.email.trim()
      : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: 'Informe um e-mail válido.' }, 400, corsOrigin)
  }

  const adminClient = createClient(projectUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(
    email,
    {
      data: { zelo_invite_pending: true },
      redirectTo,
    },
  )

  if (inviteError) {
    return jsonResponse(
      { error: 'Não foi possível enviar o convite.' },
      400,
      corsOrigin,
    )
  }

  return jsonResponse({ invited: true }, 200, corsOrigin)
})
