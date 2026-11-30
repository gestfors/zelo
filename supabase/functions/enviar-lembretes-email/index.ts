// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- Deno resolves npm: specifiers outside the Vite TypeScript project.
// @ts-ignore: Deno/Supabase Edge Functions resolvem módulos npm em tempo de execução.
// deno-lint-ignore no-import-prefix
import { createClient } from 'npm:@supabase/supabase-js@2'
// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- Deno resolves npm: specifiers outside the Vite TypeScript project.
// @ts-ignore: Supabase Edge Functions resolvem mÃ³dulos npm em tempo de execuÃ§Ã£o.
// deno-lint-ignore no-import-prefix
import webpush from 'npm:web-push@3.6.7'
// deno-lint-ignore no-import-prefix
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts'

// Declaração mínima para o analisador TypeScript local reconhecer a API Deno.
declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (req: Request) => Response | Promise<Response>): void
}

type Janela = '7d' | '24h'
type Tipo = 'consulta' | 'exame'
interface Item {
  user_id: string
  tipo: Tipo
  id: string
  janela: Janela
  data_hora: string
  paciente: string
}

interface EventRow {
  id: string
  user_id: string
  data_hora: string
  lembrete_app: string
  pacientes: { nome: string }[] | null
}

interface PushSubscriptionRow {
  id: string
  endpoint: string
  p256dh: string
  auth_secret: string
}

const TZ = 'America/Sao_Paulo'
const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

const fmtData = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: TZ,
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))

const minutosNoHorarioLocal = (d: Date) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d)
  const hour = Number(parts.find((part) => part.type === 'hour')?.value)
  const minute = Number(parts.find((part) => part.type === 'minute')?.value)
  return hour * 60 + minute
}

function escolherJanela(pref: string, horas: number): Janela | null {
  if (horas <= 24) return pref === '24h' || pref === 'ambos' ? '24h' : null
  return pref === '7d' || pref === 'ambos' ? '7d' : null
}

function metadadosErroSeguro(error: unknown) {
  if (!error || typeof error !== 'object') return { name: 'UnknownError' }

  const metadata = error as Record<string, unknown>
  const code = metadata.code
  const responseCode = metadata.responseCode
  const statusCode = metadata.statusCode

  return {
    name: error instanceof Error ? error.name : 'UnknownError',
    ...(typeof code === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(code)
      ? { code }
      : {}),
    ...(typeof responseCode === 'number' ? { responseCode } : {}),
    ...(typeof statusCode === 'number' ? { statusCode } : {}),
  }
}

function isAllowedPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint)
    return (
      url.protocol === 'https:' &&
      [
        'fcm.googleapis.com',
        'fcmregistrations.googleapis.com',
        'updates.push.services.mozilla.com',
        'push.services.mozilla.com',
        'web.push.apple.com',
      ].includes(url.hostname.toLowerCase())
    )
  } catch {
    return false
  }
}

function getAppNavigateUrl() {
  const appUrl = Deno.env.get('APP_URL')
  if (!appUrl) return null

  try {
    const url = new URL(appUrl)
    if (url.protocol !== 'https:') return null
    url.search = ''
    url.hash = ''
    if (!url.pathname.endsWith('/')) url.pathname += '/'
    return url.href
  } catch {
    return null
  }
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) {
    console.error('Execução de lembretes recusada: segredo do cron inválido')
    return new Response('Não autorizado', { status: 401 })
  }

  const agora = new Date()
  const limite = new Date(agora.getTime() + 7 * 24 * 3600 * 1000)
  const itens: Item[] = []

  const consultas = await supabase
    .from('consultas')
    .select('id,user_id,data_hora,lembrete_app,pacientes(nome)')
    .in('status', ['agendado', 'confirmado'])
    .gt('data_hora', agora.toISOString())
    .lte('data_hora', limite.toISOString())
    .neq('lembrete_app', 'nenhum')

  const exames = await supabase
    .from('exames')
    .select('id,user_id,data_hora,lembrete_app,pacientes(nome)')
    .in('status', ['agendado', 'em_preparo'])
    .gt('data_hora', agora.toISOString())
    .lte('data_hora', limite.toISOString())
    .neq('lembrete_app', 'nenhum')

  if (consultas.error || exames.error) {
    console.error('Falha ao consultar eventos para lembretes por e-mail', {
      consultas: consultas.error
        ? { code: consultas.error.code, message: consultas.error.message }
        : null,
      exames: exames.error
        ? { code: exames.error.code, message: exames.error.message }
        : null,
    })
    return new Response('Erro ao consultar dados', { status: 500 })
  }

  const juntar = (rows: EventRow[] | null, tipo: Tipo) => {
    for (const r of rows ?? []) {
      const horas =
        (new Date(r.data_hora).getTime() - agora.getTime()) / 3600000
      const janela = escolherJanela(r.lembrete_app, horas)
      if (janela) {
        itens.push({
          user_id: r.user_id,
          tipo,
          id: r.id,
          janela,
          data_hora: r.data_hora,
          paciente: r.pacientes?.[0]?.nome ?? 'Paciente',
        })
      }
    }
  }
  juntar(consultas.data, 'consulta')
  juntar(exames.data, 'exame')

  const porUsuario = new Map<string, Item[]>()
  for (const i of itens)
    porUsuario.set(i.user_id, [...(porUsuario.get(i.user_id) ?? []), i])

  let smtp: SMTPClient | null = null
  let enviados = 0
  let falhasSmtp = 0
  let pushesEnviados = 0
  let falhasPush = 0
  let inscricoesPushLidas = 0

  for (const [userId, lista] of porUsuario) {
    const { data: cfg, error: configuracaoError } = await supabase
      .from('configuracoes')
      .select('email_lembretes_ativo,email_destino,horario_lembrete')
      .eq('user_id', userId)
      .maybeSingle()

    if (configuracaoError) {
      console.error('Falha ao consultar configurações de e-mail', {
        code: configuracaoError.code,
        message: configuracaoError.message,
      })
      await smtp?.close()
      return new Response('Erro ao consultar configurações', { status: 500 })
    }
    const { data: subscriptions, error: subscriptionsError } = await supabase
      .from('push_subscriptions')
      .select('id,endpoint,p256dh,auth_secret')
      .eq('user_id', userId)

    if (subscriptionsError) {
      console.error('Falha ao consultar inscriÃ§Ãµes de Web Push', {
        code: subscriptionsError.code,
        message: subscriptionsError.message,
      })
      await smtp?.close()
      return new Response('Erro ao consultar inscriÃ§Ãµes push', {
        status: 500,
      })
    }
    inscricoesPushLidas += subscriptions?.length ?? 0

    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY')
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')
    const vapidSubject = Deno.env.get('VAPID_SUBJECT')
    const appNavigateUrl = getAppNavigateUrl()
    const readySubscriptions = (subscriptions ?? []).filter(
      (subscription: PushSubscriptionRow) =>
        isAllowedPushEndpoint(subscription.endpoint),
    )

    if (readySubscriptions.length > 0) {
      if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
        falhasPush += readySubscriptions.length * lista.length
        console.error('Secrets VAPID nÃ£o configurados para Web Push')
      } else {
        for (const subscription of readySubscriptions as PushSubscriptionRow[]) {
          for (const item of lista) {
            const { error: reservationError } = await supabase
              .from('lembretes_push_enviados')
              .insert({
                user_id: userId,
                subscription_id: subscription.id,
                tipo_evento: item.tipo,
                evento_id: item.id,
                janela: item.janela,
                data_hora_evento: item.data_hora,
              })

            if (reservationError?.code === '23505') continue
            if (reservationError) {
              falhasPush += 1
              console.error('Falha ao reservar envio de Web Push', {
                code: reservationError.code,
                message: reservationError.message,
              })
              continue
            }

            try {
              const payload = appNavigateUrl
                ? {
                    web_push: 8030,
                    notification: {
                      title: 'Zelo',
                      lang: 'pt-BR',
                      dir: 'ltr',
                      body: 'Voc\u00ea tem um lembrete no Zelo.',
                      navigate: appNavigateUrl,
                      silent: false,
                      icon: new URL(
                        'icons/zelo-192.png',
                        appNavigateUrl,
                      ).href,
                      badge: new URL(
                        'icons/zelo-192.png',
                        appNavigateUrl,
                      ).href,
                    },
                  }
                : { version: 1 }

              await webpush.sendNotification(
                {
                  endpoint: subscription.endpoint,
                  keys: {
                    p256dh: subscription.p256dh,
                    auth: subscription.auth_secret,
                  },
                },
                JSON.stringify(payload),
                {
                  TTL: 24 * 60 * 60,
                  urgency: 'high',
                  vapidDetails: {
                    subject: vapidSubject,
                    publicKey: vapidPublicKey,
                    privateKey: vapidPrivateKey,
                  },
                },
              )
              pushesEnviados += 1
            } catch (error) {
              falhasPush += 1
              const metadata = metadadosErroSeguro(error)
              console.error('Falha ao enviar Web Push', metadata)
              const statusCode = metadata.statusCode

              if (statusCode === 404 || statusCode === 410) {
                const { error: deleteSubscriptionError } = await supabase
                  .from('push_subscriptions')
                  .delete()
                  .eq('id', subscription.id)
                if (deleteSubscriptionError) {
                  console.error('Falha ao remover inscriÃ§Ã£o push expirada', {
                    code: deleteSubscriptionError.code,
                    message: deleteSubscriptionError.message,
                  })
                }
                // This endpoint is gone; stop using it after deleting its row.
                break
              }

              const { error: releaseError } = await supabase
                .from('lembretes_push_enviados')
                .delete()
                .eq('subscription_id', subscription.id)
                .eq('tipo_evento', item.tipo)
                .eq('evento_id', item.id)
                .eq('janela', item.janela)
                .eq('data_hora_evento', item.data_hora)
              if (releaseError) {
                console.error('Falha ao liberar Web Push para nova tentativa', {
                  code: releaseError.code,
                  message: releaseError.message,
                })
              }
            }
          }
        }
      }
    }

    if (!cfg?.email_lembretes_ativo) continue
    const [horaMinima = '09', minutoMinimo = '00'] = String(
      cfg.horario_lembrete ?? '09:00',
    ).split(':')
    const limiteMinutos = Number(horaMinima) * 60 + Number(minutoMinimo)
    if (minutosNoHorarioLocal(agora) < limiteMinutos) continue

    let destino =
      typeof cfg.email_destino === 'string' && cfg.email_destino.trim()
        ? cfg.email_destino.trim()
        : null
    if (!destino) {
      const { data, error: usuarioError } =
        await supabase.auth.admin.getUserById(userId)
      if (usuarioError) {
        console.error('Falha ao consultar destinatário de e-mail', {
          code: usuarioError.code,
          message: usuarioError.message,
        })
        await smtp?.close()
        return new Response('Erro ao consultar destinatário', { status: 500 })
      }
      destino = data.user?.email ?? null
    }
    if (!destino) continue

    const novos: Item[] = []
    for (const i of lista) {
      const { error } = await supabase.from('lembretes_email_enviados').insert({
        user_id: userId,
        tipo_evento: i.tipo,
        evento_id: i.id,
        janela: i.janela,
        data_hora_evento: i.data_hora,
      })
      if (!error) {
        novos.push(i)
      } else if (error.code !== '23505') {
        console.error('Falha ao registrar envio de lembrete', {
          code: error.code,
          message: error.message,
        })
        await smtp?.close()
        return new Response('Erro ao registrar lembrete', { status: 500 })
      }
    }
    if (novos.length === 0) continue

    try {
      smtp ??= new SMTPClient({
        connection: {
          hostname: Deno.env.get('SMTP_HOST')!,
          port: Number(Deno.env.get('SMTP_PORT') ?? 465),
          tls: true,
          auth: {
            username: Deno.env.get('SMTP_USER')!,
            password: Deno.env.get('SMTP_PASS')!,
          },
        },
      })

      const linhas = novos
        .sort((a, b) => a.data_hora.localeCompare(b.data_hora))
        .map(
          (i) =>
            `• ${i.tipo === 'consulta' ? 'Consulta' : 'Exame'} — ${i.paciente} — ${fmtData(i.data_hora)}`,
        )
      const appUrl = Deno.env.get('APP_URL') ?? ''

      await smtp.send({
        from: Deno.env.get('SMTP_FROM')!,
        to: destino,
        subject: 'Zelo: lembrete de compromissos de saúde',
        content: [
          'Você tem compromissos de saúde chegando:',
          '',
          ...linhas,
          '',
          `Veja os detalhes no Zelo: ${appUrl}`,
        ].join('\n'),
      })
      enviados += novos.length
    } catch (error) {
      falhasSmtp += novos.length
      console.error(
        'Falha ao enviar lembrete por SMTP',
        metadadosErroSeguro(error),
      )

      for (const i of novos) {
        const { error } = await supabase
          .from('lembretes_email_enviados')
          .delete()
          .eq('user_id', userId)
          .eq('tipo_evento', i.tipo)
          .eq('evento_id', i.id)
          .eq('janela', i.janela)
          .eq('data_hora_evento', i.data_hora)
        if (error) {
          console.error('Falha ao liberar lembrete para nova tentativa', {
            code: error.code,
            message: error.message,
          })
          await smtp.close()
          return new Response('Erro ao liberar envio para nova tentativa', {
            status: 500,
          })
        }
      }
    }
  }

  await smtp?.close()
  console.info('Resumo agregado dos lembretes', {
    consultas_elegiveis: consultas.data?.length ?? 0,
    exames_elegiveis: exames.data?.length ?? 0,
    lembretes_processados: itens.length,
    inscricoes_push: inscricoesPushLidas,
    emails_enviados: enviados,
    falhas_smtp: falhasSmtp,
    push_aceitos_pelo_provedor: pushesEnviados,
    falhas_push: falhasPush,
  })
  return new Response(
    JSON.stringify({
      enviados,
      falhas_smtp: falhasSmtp,
      push_enviados: pushesEnviados,
      falhas_push: falhasPush,
    }),
    { headers: { 'Content-Type': 'application/json' } },
  )
})
