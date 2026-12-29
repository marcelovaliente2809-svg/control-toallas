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
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      causas: {
        Row: {
          activo: boolean
          aplica_a: Database["public"]["Enums"]["tipo_movimiento"]
          creado_en: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          aplica_a: Database["public"]["Enums"]["tipo_movimiento"]
          creado_en?: string
          id?: string
          nombre: string
        }
        Update: {
          activo?: boolean
          aplica_a?: Database["public"]["Enums"]["tipo_movimiento"]
          creado_en?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      conteo_lineas: {
        Row: {
          cantidad_contada: number
          conteo_id: string
          creado_en: string
          diferencia: number | null
          id: string
          saldo_sistema: number | null
          tipo_toalla_id: string
          ubicacion: Database["public"]["Enums"]["ubicacion"]
        }
        ComputedFields: never
        Insert: {
          cantidad_contada: number
          conteo_id: string
          creado_en?: string
          diferencia?: never
          id?: string
          saldo_sistema?: number | null
          tipo_toalla_id: string
          ubicacion: Database["public"]["Enums"]["ubicacion"]
        }
        Update: {
          cantidad_contada?: number
          conteo_id?: string
          creado_en?: string
          diferencia?: never
          id?: string
          saldo_sistema?: number | null
          tipo_toalla_id?: string
          ubicacion?: Database["public"]["Enums"]["ubicacion"]
        }
        Relationships: [
          {
            foreignKeyName: "conteo_lineas_conteo_id_fkey"
            columns: ["conteo_id"]
            isOneToOne: false
            referencedRelation: "conteos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conteo_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conteo_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      conteos: {
        Row: {
          creado_en: string
          creado_por: string
          enviado_en: string | null
          enviado_por: string | null
          es_inicial: boolean
          estado: Database["public"]["Enums"]["estado_conteo"]
          fecha_corte: string
          id: string
          mes: string
          nota_revision: string | null
          revisado_en: string | null
          revisado_por: string | null
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          creado_por: string
          enviado_en?: string | null
          enviado_por?: string | null
          es_inicial?: boolean
          estado?: Database["public"]["Enums"]["estado_conteo"]
          fecha_corte: string
          id?: string
          mes: string
          nota_revision?: string | null
          revisado_en?: string | null
          revisado_por?: string | null
        }
        Update: {
          creado_en?: string
          creado_por?: string
          enviado_en?: string | null
          enviado_por?: string | null
          es_inicial?: boolean
          estado?: Database["public"]["Enums"]["estado_conteo"]
          fecha_corte?: string
          id?: string
          mes?: string
          nota_revision?: string | null
          revisado_en?: string | null
          revisado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conteos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conteos_enviado_por_fkey"
            columns: ["enviado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conteos_revisado_por_fkey"
            columns: ["revisado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      movimientos: {
        Row: {
          cantidad: number
          causa_id: string | null
          conteo_id: string | null
          costo_unitario: number | null
          creado_en: string
          creado_por: string
          destino: Database["public"]["Enums"]["ubicacion"] | null
          documento_ref: string | null
          fecha_movimiento: string
          id: string
          lote_id: string
          nota: string | null
          origen: Database["public"]["Enums"]["ubicacion"] | null
          proveedor: string | null
          revierte_id: string | null
          tipo: Database["public"]["Enums"]["tipo_movimiento"]
          tipo_toalla_id: string
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          causa_id?: string | null
          conteo_id?: string | null
          costo_unitario?: number | null
          creado_en?: string
          creado_por: string
          destino?: Database["public"]["Enums"]["ubicacion"] | null
          documento_ref?: string | null
          fecha_movimiento: string
          id?: string
          lote_id: string
          nota?: string | null
          origen?: Database["public"]["Enums"]["ubicacion"] | null
          proveedor?: string | null
          revierte_id?: string | null
          tipo: Database["public"]["Enums"]["tipo_movimiento"]
          tipo_toalla_id: string
        }
        Update: {
          cantidad?: number
          causa_id?: string | null
          conteo_id?: string | null
          costo_unitario?: number | null
          creado_en?: string
          creado_por?: string
          destino?: Database["public"]["Enums"]["ubicacion"] | null
          documento_ref?: string | null
          fecha_movimiento?: string
          id?: string
          lote_id?: string
          nota?: string | null
          origen?: Database["public"]["Enums"]["ubicacion"] | null
          proveedor?: string | null
          revierte_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_movimiento"]
          tipo_toalla_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_causa_id_fkey"
            columns: ["causa_id"]
            isOneToOne: false
            referencedRelation: "causas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_conteo_id_fkey"
            columns: ["conteo_id"]
            isOneToOne: false
            referencedRelation: "conteos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_revierte_id_fkey"
            columns: ["revierte_id"]
            isOneToOne: true
            referencedRelation: "movimientos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_revierte_id_fkey"
            columns: ["revierte_id"]
            isOneToOne: true
            referencedRelation: "v_movimientos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      perdidas_historicas: {
        Row: {
          actualizado_en: string | null
          actualizado_por: string | null
          cantidad: number
          causa_id: string | null
          costo_estimado: number | null
          creado_en: string
          creado_por: string
          fuente: string | null
          id: string
          mes: string
          naturaleza: Database["public"]["Enums"]["naturaleza_historico"]
          nota: string | null
          tipo_toalla_id: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string | null
          actualizado_por?: string | null
          cantidad: number
          causa_id?: string | null
          costo_estimado?: number | null
          creado_en?: string
          creado_por: string
          fuente?: string | null
          id?: string
          mes: string
          naturaleza: Database["public"]["Enums"]["naturaleza_historico"]
          nota?: string | null
          tipo_toalla_id?: string | null
        }
        Update: {
          actualizado_en?: string | null
          actualizado_por?: string | null
          cantidad?: number
          causa_id?: string | null
          costo_estimado?: number | null
          creado_en?: string
          creado_por?: string
          fuente?: string | null
          id?: string
          mes?: string
          naturaleza?: Database["public"]["Enums"]["naturaleza_historico"]
          nota?: string | null
          tipo_toalla_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "perdidas_historicas_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perdidas_historicas_causa_id_fkey"
            columns: ["causa_id"]
            isOneToOne: false
            referencedRelation: "causas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perdidas_historicas_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perdidas_historicas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perdidas_historicas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      perfiles: {
        Row: {
          activo: boolean
          creado_en: string
          id: string
          nombre: string
          rol: Database["public"]["Enums"]["rol"]
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          creado_en?: string
          id: string
          nombre: string
          rol: Database["public"]["Enums"]["rol"]
        }
        Update: {
          activo?: boolean
          creado_en?: string
          id?: string
          nombre?: string
          rol?: Database["public"]["Enums"]["rol"]
        }
        Relationships: []
      }
      tipos_toalla: {
        Row: {
          activo: boolean
          creado_en: string
          id: string
          nombre: string
          orden: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          creado_en?: string
          id?: string
          nombre: string
          orden?: number
        }
        Update: {
          activo?: boolean
          creado_en?: string
          id?: string
          nombre?: string
          orden?: number
        }
        Relationships: []
      }
    }
    Views: {
      v_movimientos: {
        Row: {
          cantidad: number | null
          causa_id: string | null
          conteo_id: string | null
          costo_unitario: number | null
          creado_en: string | null
          creado_por: string | null
          destino: Database["public"]["Enums"]["ubicacion"] | null
          documento_ref: string | null
          fecha_movimiento: string | null
          id: string | null
          lote_id: string | null
          nota: string | null
          origen: Database["public"]["Enums"]["ubicacion"] | null
          proveedor: string | null
          revertido_por_id: string | null
          revierte_id: string | null
          tipo: Database["public"]["Enums"]["tipo_movimiento"] | null
          tipo_toalla_id: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          causa_id?: string | null
          conteo_id?: string | null
          costo_unitario?: never
          creado_en?: string | null
          creado_por?: string | null
          destino?: Database["public"]["Enums"]["ubicacion"] | null
          documento_ref?: string | null
          fecha_movimiento?: string | null
          id?: string | null
          lote_id?: string | null
          nota?: string | null
          origen?: Database["public"]["Enums"]["ubicacion"] | null
          proveedor?: string | null
          revertido_por_id?: never
          revierte_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_movimiento"] | null
          tipo_toalla_id?: string | null
        }
        Update: {
          cantidad?: number | null
          causa_id?: string | null
          conteo_id?: string | null
          costo_unitario?: never
          creado_en?: string | null
          creado_por?: string | null
          destino?: Database["public"]["Enums"]["ubicacion"] | null
          documento_ref?: string | null
          fecha_movimiento?: string | null
          id?: string | null
          lote_id?: string | null
          nota?: string | null
          origen?: Database["public"]["Enums"]["ubicacion"] | null
          proveedor?: string | null
          revertido_por_id?: never
          revierte_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_movimiento"] | null
          tipo_toalla_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_causa_id_fkey"
            columns: ["causa_id"]
            isOneToOne: false
            referencedRelation: "causas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_conteo_id_fkey"
            columns: ["conteo_id"]
            isOneToOne: false
            referencedRelation: "conteos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_revierte_id_fkey"
            columns: ["revierte_id"]
            isOneToOne: true
            referencedRelation: "movimientos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_revierte_id_fkey"
            columns: ["revierte_id"]
            isOneToOne: true
            referencedRelation: "v_movimientos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      v_saldos: {
        Row: {
          cantidad: number | null
          tipo_toalla_id: string | null
          ubicacion: Database["public"]["Enums"]["ubicacion"] | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _costo_promedio: {
        Args: { p_fecha: string; p_tipo_toalla_id: string }
        Returns: number
      }
      _saldo_minimo: {
        Args: {
          p_delta: number
          p_fecha: string
          p_tipo_toalla_id: string
          p_ubicacion: Database["public"]["Enums"]["ubicacion"]
        }
        Returns: number
      }
      actualizar_perfil: {
        Args: {
          p_activo: boolean
          p_id: string
          p_nombre: string
          p_rol: Database["public"]["Enums"]["rol"]
        }
        Returns: undefined
      }
      costo_promedio: {
        Args: { p_fecha?: string; p_tipo_toalla_id: string }
        Returns: number
      }
      guardar_causa: {
        Args: {
          p_activo?: boolean
          p_aplica_a?: Database["public"]["Enums"]["tipo_movimiento"]
          p_id?: string
          p_nombre: string
        }
        Returns: string
      }
      guardar_tipo_toalla: {
        Args: { p_activo?: boolean; p_id?: string; p_nombre: string }
        Returns: string
      }
      mover_tipo_toalla: {
        Args: { p_direccion: number; p_id: string }
        Returns: undefined
      }
      registrar_lote: {
        Args: {
          p_causa_id?: string
          p_documento_ref?: string
          p_fecha?: string
          p_lineas: Json
          p_nota?: string
          p_origen?: Database["public"]["Enums"]["ubicacion"]
          p_proveedor?: string
          p_tipo: Database["public"]["Enums"]["tipo_movimiento"]
        }
        Returns: string
      }
      revertir_movimiento: {
        Args: { p_id: string; p_motivo: string }
        Returns: string
      }
      rol_actual: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["rol"]
      }
      saldo_al: {
        Args: { p_fecha: string }
        Returns: {
          cantidad: number
          tipo_toalla_id: string
          ubicacion: Database["public"]["Enums"]["ubicacion"]
        }[]
      }
    }
    Enums: {
      estado_conteo: "borrador" | "enviado" | "aprobado" | "rechazado"
      naturaleza_historico: "registrado" | "estimado"
      rol: "compras" | "housekeeping" | "admin"
      tipo_movimiento:
        | "compra"
        | "entrega"
        | "envio_lavanderia"
        | "retorno"
        | "baja"
        | "perdida"
        | "ajuste"
      ubicacion: "bodega" | "en_uso" | "lavanderia"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      estado_conteo: ["borrador", "enviado", "aprobado", "rechazado"],
      naturaleza_historico: ["registrado", "estimado"],
      rol: ["compras", "housekeeping", "admin"],
      tipo_movimiento: [
        "compra",
        "entrega",
        "envio_lavanderia",
        "retorno",
        "baja",
        "perdida",
        "ajuste",
      ],
      ubicacion: ["bodega", "en_uso", "lavanderia"],
    },
  },
} as const
