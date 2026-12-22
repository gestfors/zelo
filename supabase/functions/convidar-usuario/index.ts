// deno-lint-ignore no-import-prefix
import { createClient } from 'npm:@supabase/supabase-js@2'
import { parseInviteRequest } from './validation.ts'
import { decidePatientInvite } from './invite-flow.ts'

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

  const inviteRequest = parseInviteRequest(body)
  if (!inviteRequest) {
    return jsonResponse({ error: 'Informe um e-mail válido.' }, 400, corsOrigin)
  }
  const { email, patientId } = inviteRequest

  const adminClient = createClient(projectUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Link de acesso (magic link) enviado pelo SMTP do Auth para a página de
  // aceite. É o caminho para contas que já existem e já confirmaram o
  // e-mail: o GoTrue recusa um novo inviteUserByEmail para usuário já
  // registrado, e generateLink sozinho não envia e-mail nenhum.
  // shouldCreateUser false garante que nenhuma conta é criada aqui.
  async function sendAccessLink() {
    const anonClient = createClient(projectUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { error } = await anonClient.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
    })
    return error
  }

  async function findUserByEmail() {
    const target = email.toLowerCase()
    for (let page = 1; page <= 20; page += 1) {
      const { data, error } = await adminClient.auth.admin.listUsers({
        page,
        perPage: 1000,
      })
      if (error) return { user: null, error }
      const found = data.users.find(
        (candidate) => candidate.email?.toLowerCase() === target,
      )
      if (found) return { user: found, error: null }
      if (data.users.length < 1000) break
    }
    return { user: null, error: null }
  }

  if (patientId) {
    const { data: patient, error: patientError } = await userClient
      .from('pacientes')
      .select('id')
      .eq('id', patientId)
      .eq('user_id', userData.user.id)
      .maybeSingle()

    if (patientError) {
      return jsonResponse(
        { error: 'Não foi possível validar o paciente.' },
        500,
        corsOrigin,
      )
    }
    if (!patient) {
      return jsonResponse(
        { error: 'Paciente não encontrado ou sem permissão.' },
        404,
        corsOrigin,
      )
    }

    const { data: existingAccess, error: accessError } = await adminClient
      .from('acessos_pacientes')
      .select('usuario_paciente_id, aceito_em')
      .eq('paciente_id', patientId)
      .is('revogado_em', null)
      .maybeSingle()

    if (accessError) {
      return jsonResponse(
        { error: 'O acesso individual ainda não está configurado.' },
        503,
        corsOrigin,
      )
    }

    // Conta Auth do e-mail convidado: pelo vínculo existente, quando houver,
    // ou pela busca por e-mail (caso do reconvite após revogação, em que não
    // há vínculo ativo mas a conta continua existindo).
    let accountUser: {
      id: string
      email?: string
      email_confirmed_at?: string
    } | null
    if (existingAccess) {
      const { data: linkedUser } = await adminClient.auth.admin.getUserById(
        existingAccess.usuario_paciente_id,
      )
      accountUser = linkedUser.user
    } else {
      const { user, error: findError } = await findUserByEmail()
      if (findError) {
        return jsonResponse(
          { error: 'Não foi possível validar o convite.' },
          500,
          corsOrigin,
        )
      }
      accountUser = user
    }

    let accountLinkedPatientId: string | null = null
    if (accountUser && !existingAccess) {
      const { data: userAccess, error: userAccessError } = await adminClient
        .from('acessos_pacientes')
        .select('paciente_id')
        .eq('usuario_paciente_id', accountUser.id)
        .is('revogado_em', null)
        .maybeSingle()
      if (userAccessError) {
        return jsonResponse(
          { error: 'O acesso individual ainda não está configurado.' },
          503,
          corsOrigin,
        )
      }
      accountLinkedPatientId = userAccess?.paciente_id ?? null
    }

    const action = decidePatientInvite({
      patientLink: existingAccess
        ? {
            emailMatches:
              accountUser?.email?.toLowerCase() === email.toLowerCase(),
            accepted: Boolean(existingAccess.aceito_em),
          }
        : null,
      account: accountUser
        ? {
            emailConfirmed: Boolean(accountUser.email_confirmed_at),
            linkedPatientId: existingAccess
              ? patientId
              : accountLinkedPatientId,
          }
        : null,
      patientId,
    })

    if (action.kind === 'already-linked') {
      return jsonResponse(
        { invited: false, patient_linked: true },
        200,
        corsOrigin,
      )
    }
    if (action.kind === 'conflict-patient') {
      return jsonResponse(
        { error: 'Este paciente já tem um acesso individual vinculado.' },
        409,
        corsOrigin,
      )
    }
    if (action.kind === 'conflict-account') {
      return jsonResponse(
        {
          error: 'Esta conta já está vinculada como paciente de outro perfil.',
        },
        409,
        corsOrigin,
      )
    }

    if (action.kind === 'resend-invite') {
      // Convite ainda pendente para o mesmo e-mail: reenvia o link. O
      // vínculo continua pendente (sem leitura) até o paciente aceitar e
      // definir a própria senha.
      const { error: resendError } =
        await adminClient.auth.admin.inviteUserByEmail(email, {
          data: { zelo_invite_pending: true },
          redirectTo,
        })
      // Se o GoTrue recusar (conta já registrada/confirmada), cai para o
      // link de acesso em vez de deixar o reenvio sem saída.
      const error = resendError ? await sendAccessLink() : null
      if (error) {
        return jsonResponse(
          { error: 'Não foi possível reenviar o convite.' },
          400,
          corsOrigin,
        )
      }
      await adminClient
        .from('acessos_pacientes')
        .update({ email_convidado: email })
        .eq('paciente_id', patientId)
        .is('revogado_em', null)
      return jsonResponse(
        { invited: true, patient_linked: true, resent: true },
        200,
        corsOrigin,
      )
    }

    if (action.kind === 'send-access-link') {
      if (action.createLink && accountUser) {
        // Reconvidar quem já tem conta (ex.: acesso revogado): o vínculo
        // nasce pendente, sem leitura, e só ativa no aceite pelo link.
        const { error: linkError } = await adminClient
          .from('acessos_pacientes')
          .insert({
            paciente_id: patientId,
            usuario_paciente_id: accountUser.id,
            email_convidado: email,
          })
        if (linkError) {
          if (linkError.code === '23505') {
            return jsonResponse(
              {
                error:
                  'Esta conta já está vinculada como paciente de outro perfil.',
              },
              409,
              corsOrigin,
            )
          }
          return jsonResponse(
            { error: 'Não foi possível criar o vínculo do paciente.' },
            500,
            corsOrigin,
          )
        }
      }

      const sendError = await sendAccessLink()
      if (sendError) {
        // O vínculo pendente já existe (ou já existia): o botão de reenviar
        // na gestão de convites permite tentar de novo sem duplicar nada.
        return jsonResponse(
          {
            error:
              'O vínculo foi registrado, mas não foi possível enviar o link de acesso. Reenvie pela gestão de convites.',
          },
          400,
          corsOrigin,
        )
      }

      await adminClient
        .from('acessos_pacientes')
        .update({ email_convidado: email })
        .eq('paciente_id', patientId)
        .is('revogado_em', null)
      return jsonResponse(
        {
          invited: true,
          patient_linked: true,
          resent: !action.createLink,
          reinvited: action.reinvited,
        },
        200,
        corsOrigin,
      )
    }

    // invite-new-account: e-mail sem conta, convite normal do Auth. O
    // vínculo nasce pendente (aceito_em nulo): não concede leitura de
    // nenhum dado até o paciente aceitar o convite, definir a própria senha
    // e ativar o acesso pela RPC ativar_acesso_paciente.
    const { data: invitation, error: inviteError } =
      await adminClient.auth.admin.inviteUserByEmail(email, {
        data: { zelo_invite_pending: true },
        redirectTo,
      })

    if (inviteError) {
      return jsonResponse(
        { error: 'Não foi possível enviar o convite.' },
        400,
        corsOrigin,
      )
    }

    const invitedUserId = invitation.user?.id
    if (!invitedUserId) {
      return jsonResponse(
        {
          error:
            'O convite foi iniciado, mas não foi possível confirmar o vínculo. Verifique antes de reenviar.',
        },
        500,
        corsOrigin,
      )
    }

    const { error: linkError } = await adminClient
      .from('acessos_pacientes')
      .insert({
        paciente_id: patientId,
        usuario_paciente_id: invitedUserId,
        email_convidado: email,
      })

    if (linkError) {
      if (linkError.code === '23505') {
        const { data: conflictingAccess } = await adminClient
          .from('acessos_pacientes')
          .select('usuario_paciente_id, aceito_em')
          .eq('paciente_id', patientId)
          .is('revogado_em', null)
          .maybeSingle()
        if (conflictingAccess) {
          const { data: linkedUser } = await adminClient.auth.admin.getUserById(
            conflictingAccess.usuario_paciente_id,
          )
          if (linkedUser.user?.email?.toLowerCase() === email.toLowerCase()) {
            return jsonResponse(
              {
                invited: !conflictingAccess.aceito_em,
                patient_linked: true,
                resent: !conflictingAccess.aceito_em,
              },
              200,
              corsOrigin,
            )
          }
          return jsonResponse(
            { error: 'Este paciente já tem um acesso individual vinculado.' },
            409,
            corsOrigin,
          )
        }
        const { data: userAccess } = await adminClient
          .from('acessos_pacientes')
          .select('paciente_id')
          .eq('usuario_paciente_id', invitedUserId)
          .is('revogado_em', null)
          .maybeSingle()
        if (userAccess) {
          return jsonResponse(
            {
              error:
                'Esta conta já está vinculada como paciente de outro perfil.',
            },
            409,
            corsOrigin,
          )
        }
      }
      return jsonResponse(
        {
          error:
            'O convite foi iniciado, mas não foi possível confirmar o vínculo. Verifique antes de reenviar.',
        },
        500,
        corsOrigin,
      )
    }

    return jsonResponse(
      { invited: true, patient_linked: true },
      200,
      corsOrigin,
    )
  }

  // Convite genérico (sem paciente): comportamento original, sem vínculo.
  const { error: inviteError } =
    await adminClient.auth.admin.inviteUserByEmail(email, {
      data: { zelo_invite_pending: true },
      redirectTo,
    })

  if (inviteError) {
    return jsonResponse(
      { error: 'Não foi possível enviar o convite.' },
      400,
      corsOrigin,
    )
  }

  return jsonResponse({ invited: true }, 200, corsOrigin)
})
