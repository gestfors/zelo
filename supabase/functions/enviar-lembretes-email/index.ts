// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- Deno resolves npm: specifiers outside the Vite TypeScript project.
// @ts-ignore: Deno/Supabase Edge Functions resolvem módulos npm em tempo de execução.
// deno-lint-ignore no-import-prefix
import { createClient } from 'npm:@supabase/supabase-js@2'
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

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) {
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

  for (const [userId, lista] of porUsuario) {
    const { data: cfg, error: configuracaoError } = await supabase
      .from('configuracoes')
      .select('email_lembretes_ativo,email_destino,horario_lembrete')
      .eq('user_id', userId)
      .maybeSingle()

    if (configuracaoError) {
      await smtp?.close()
      return new Response('Erro ao consultar configurações', { status: 500 })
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
        await smtp?.close()
        return new Response('Erro ao registrar lembrete', { status: 500 })
      }
    }
    if (novos.length === 0) continue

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

    try {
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
    } catch {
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
          await smtp.close()
          return new Response('Erro ao liberar envio para nova tentativa', {
            status: 500,
          })
        }
      }
    }
  }

  await smtp?.close()
  return new Response(JSON.stringify({ enviados }), {
    headers: { 'Content-Type': 'application/json' },
  })
})
