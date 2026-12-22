export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1'
  }
  public: {
    Tables: {
      acessos_pacientes: {
        Row: {
          aceito_em: string | null
          criado_em: string
          email_convidado: string | null
          id: string
          paciente_id: string
          revogado_em: string | null
          usuario_paciente_id: string
        }
        Insert: {
          aceito_em?: string | null
          criado_em?: string
          email_convidado?: string | null
          id?: string
          paciente_id: string
          revogado_em?: string | null
          usuario_paciente_id: string
        }
        Update: {
          aceito_em?: string | null
          criado_em?: string
          email_convidado?: string | null
          id?: string
          paciente_id?: string
          revogado_em?: string | null
          usuario_paciente_id?: string
        }
        Relationships: []
      }
      anexos: {
        Row: {
          created_at: string
          id: string
          mime_type: string | null
          nome_original: string
          referencia_id: string
          storage_path: string
          tamanho: number | null
          tipo: Database['public']['Enums']['tipo_evento']
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          mime_type?: string | null
          nome_original: string
          referencia_id: string
          storage_path: string
          tamanho?: number | null
          tipo: Database['public']['Enums']['tipo_evento']
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string | null
          nome_original?: string
          referencia_id?: string
          storage_path?: string
          tamanho?: number | null
          tipo?: Database['public']['Enums']['tipo_evento']
          user_id?: string
        }
        Relationships: []
      }
      configuracoes: {
        Row: {
          email_destino: string | null
          email_lembretes_ativo: boolean
          horario_lembrete: string
          notificacoes_ativas: boolean
          template_whatsapp: string | null
          user_id: string
        }
        Insert: {
          email_destino?: string | null
          email_lembretes_ativo?: boolean
          horario_lembrete?: string
          notificacoes_ativas?: boolean
          template_whatsapp?: string | null
          user_id?: string
        }
        Update: {
          email_destino?: string | null
          email_lembretes_ativo?: boolean
          horario_lembrete?: string
          notificacoes_ativas?: boolean
          template_whatsapp?: string | null
          user_id?: string
        }
        Relationships: []
      }
      consultas: {
        Row: {
          created_at: string
          data_hora: string
          especialidade: string | null
          id: string
          lembrete_app: Database['public']['Enums']['lembrete_app_pref']
          local: string | null
          medicamentos: string | null
          medico: string
          paciente_id: string
          proxima_consulta_sugerida: string | null
          recomendacoes: string | null
          status: Database['public']['Enums']['status_consulta']
          user_id: string
          whatsapp_enviado_em: string | null
        }
        Insert: {
          created_at?: string
          data_hora: string
          especialidade?: string | null
          id?: string
          lembrete_app?: Database['public']['Enums']['lembrete_app_pref']
          local?: string | null
          medicamentos?: string | null
          medico: string
          paciente_id: string
          proxima_consulta_sugerida?: string | null
          recomendacoes?: string | null
          status?: Database['public']['Enums']['status_consulta']
          user_id?: string
          whatsapp_enviado_em?: string | null
        }
        Update: {
          created_at?: string
          data_hora?: string
          especialidade?: string | null
          id?: string
          lembrete_app?: Database['public']['Enums']['lembrete_app_pref']
          local?: string | null
          medicamentos?: string | null
          medico?: string
          paciente_id?: string
          proxima_consulta_sugerida?: string | null
          recomendacoes?: string | null
          status?: Database['public']['Enums']['status_consulta']
          user_id?: string
          whatsapp_enviado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'consultas_paciente_id_fkey'
            columns: ['paciente_id']
            isOneToOne: false
            referencedRelation: 'pacientes'
            referencedColumns: ['id']
          },
        ]
      }
      exames: {
        Row: {
          created_at: string
          data_hora: string
          id: string
          laudo: string | null
          lembrete_app: Database['public']['Enums']['lembrete_app_pref']
          local: string | null
          medico_solicitante: string | null
          nome_exame: string
          paciente_id: string
          preparo: string | null
          status: Database['public']['Enums']['status_exame']
          user_id: string
          whatsapp_enviado_em: string | null
        }
        Insert: {
          created_at?: string
          data_hora: string
          id?: string
          laudo?: string | null
          lembrete_app?: Database['public']['Enums']['lembrete_app_pref']
          local?: string | null
          medico_solicitante?: string | null
          nome_exame: string
          paciente_id: string
          preparo?: string | null
          status?: Database['public']['Enums']['status_exame']
          user_id?: string
          whatsapp_enviado_em?: string | null
        }
        Update: {
          created_at?: string
          data_hora?: string
          id?: string
          laudo?: string | null
          lembrete_app?: Database['public']['Enums']['lembrete_app_pref']
          local?: string | null
          medico_solicitante?: string | null
          nome_exame?: string
          paciente_id?: string
          preparo?: string | null
          status?: Database['public']['Enums']['status_exame']
          user_id?: string
          whatsapp_enviado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'exames_paciente_id_fkey'
            columns: ['paciente_id']
            isOneToOne: false
            referencedRelation: 'pacientes'
            referencedColumns: ['id']
          },
        ]
      }
      lembretes_email_enviados: {
        Row: {
          data_hora_evento: string
          enviado_em: string
          evento_id: string
          id: string
          janela: Database['public']['Enums']['janela_lembrete']
          tipo_evento: Database['public']['Enums']['tipo_evento']
          user_id: string
        }
        Insert: {
          data_hora_evento: string
          enviado_em?: string
          evento_id: string
          id?: string
          janela: Database['public']['Enums']['janela_lembrete']
          tipo_evento: Database['public']['Enums']['tipo_evento']
          user_id: string
        }
        Update: {
          data_hora_evento?: string
          enviado_em?: string
          evento_id?: string
          id?: string
          janela?: Database['public']['Enums']['janela_lembrete']
          tipo_evento?: Database['public']['Enums']['tipo_evento']
          user_id?: string
        }
        Relationships: []
      }
      lembretes_push_enviados: {
        Row: {
          data_hora_evento: string
          enviado_em: string
          evento_id: string
          id: string
          janela: Database['public']['Enums']['janela_lembrete']
          subscription_id: string
          tipo_evento: Database['public']['Enums']['tipo_evento']
          user_id: string
        }
        Insert: {
          data_hora_evento: string
          enviado_em?: string
          evento_id: string
          id?: string
          janela: Database['public']['Enums']['janela_lembrete']
          subscription_id: string
          tipo_evento: Database['public']['Enums']['tipo_evento']
          user_id: string
        }
        Update: {
          data_hora_evento?: string
          enviado_em?: string
          evento_id?: string
          id?: string
          janela?: Database['public']['Enums']['janela_lembrete']
          subscription_id?: string
          tipo_evento?: Database['public']['Enums']['tipo_evento']
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lembretes_push_enviados_subscription_id_fkey'
            columns: ['subscription_id']
            isOneToOne: false
            referencedRelation: 'push_subscriptions'
            referencedColumns: ['id']
          },
        ]
      }
      lembretes_dispensados: {
        Row: {
          dispensado_ate: string | null
          evento_id: string
          id: string
          janela: Database['public']['Enums']['janela_lembrete']
          lido_em: string | null
          tipo_evento: Database['public']['Enums']['tipo_evento']
          user_id: string
        }
        Insert: {
          dispensado_ate?: string | null
          evento_id: string
          id?: string
          janela: Database['public']['Enums']['janela_lembrete']
          lido_em?: string | null
          tipo_evento: Database['public']['Enums']['tipo_evento']
          user_id?: string
        }
        Update: {
          dispensado_ate?: string | null
          evento_id?: string
          id?: string
          janela?: Database['public']['Enums']['janela_lembrete']
          lido_em?: string | null
          tipo_evento?: Database['public']['Enums']['tipo_evento']
          user_id?: string
        }
        Relationships: []
      }
      pacientes: {
        Row: {
          ativo: boolean
          convenio: string | null
          cor: string
          created_at: string
          data_nascimento: string | null
          id: string
          nome: string
          observacoes: string | null
          telefone: string | null
          user_id: string
        }
        Insert: {
          ativo?: boolean
          convenio?: string | null
          cor?: string
          created_at?: string
          data_nascimento?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          ativo?: boolean
          convenio?: string | null
          cor?: string
          created_at?: string
          data_nascimento?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      perfis: {
        Row: {
          avatar_path: string | null
          created_at: string
          nome: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_path?: string | null
          created_at?: string
          nome: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          nome?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth_secret: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth_secret: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth_secret?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      solicitacoes_alteracao_paciente: {
        Row: {
          created_at: string
          dados_propostos: Json
          entidade: 'perfil' | 'consulta' | 'exame'
          evento_id: string | null
          id: string
          operacao: 'adicionar' | 'editar' | 'cancelar'
          paciente_id: string
          revisado_em: string | null
          revisado_por: string | null
          solicitante_user_id: string
          status: 'pendente' | 'aprovada' | 'rejeitada'
        }
        Insert: {
          created_at?: string
          dados_propostos: Json
          entidade: 'perfil' | 'consulta' | 'exame'
          evento_id?: string | null
          id?: string
          operacao: 'adicionar' | 'editar' | 'cancelar'
          paciente_id: string
          revisado_em?: string | null
          revisado_por?: string | null
          solicitante_user_id: string
          status?: 'pendente' | 'aprovada' | 'rejeitada'
        }
        Update: {
          created_at?: string
          dados_propostos?: Json
          entidade?: 'perfil' | 'consulta' | 'exame'
          evento_id?: string | null
          id?: string
          operacao?: 'adicionar' | 'editar' | 'cancelar'
          paciente_id?: string
          revisado_em?: string | null
          revisado_por?: string | null
          solicitante_user_id?: string
          status?: 'pendente' | 'aprovada' | 'rejeitada'
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      solicitar_alteracao_paciente: {
        Args: {
          p_dados_propostos: Json
          p_entidade: string
          p_evento_id: string | null
          p_operacao: string
          p_paciente_id: string
        }
        Returns: string
      }
      revisar_solicitacao_paciente: {
        Args: { p_decisao: string; p_solicitacao_id: string }
        Returns: undefined
      }
      ativar_acesso_paciente: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      revogar_acesso_paciente: {
        Args: { p_acesso_id: string }
        Returns: number
      }
      registrar_inscricao_push: {
        Args: {
          p_auth_secret: string
          p_endpoint: string
          p_p256dh: string
        }
        Returns: string
      }
      remover_inscricao_push: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
    }
    Enums: {
      janela_lembrete: '7d' | '24h'
      lembrete_app_pref: 'nenhum' | '7d' | '24h' | 'ambos'
      status_consulta: 'agendado' | 'confirmado' | 'realizado' | 'cancelado'
      status_exame:
        | 'agendado'
        | 'em_preparo'
        | 'realizado'
        | 'aguardando_resultado'
        | 'resultado_disponivel'
        | 'cancelado'
      tipo_evento: 'consulta' | 'exame'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      janela_lembrete: ['7d', '24h'],
      lembrete_app_pref: ['nenhum', '7d', '24h', 'ambos'],
      status_consulta: ['agendado', 'confirmado', 'realizado', 'cancelado'],
      status_exame: [
        'agendado',
        'em_preparo',
        'realizado',
        'aguardando_resultado',
        'resultado_disponivel',
        'cancelado',
      ],
      tipo_evento: ['consulta', 'exame'],
    },
  },
} as const
