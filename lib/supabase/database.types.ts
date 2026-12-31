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
          requiere_habitacion: boolean
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          aplica_a: Database["public"]["Enums"]["tipo_movimiento"]
          creado_en?: string
          id?: string
          nombre: string
          requiere_habitacion?: boolean
        }
        Update: {
          activo?: boolean
          aplica_a?: Database["public"]["Enums"]["tipo_movimiento"]
          creado_en?: string
          id?: string
          nombre?: string
          requiere_habitacion?: boolean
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
          habitacion: string | null
          id: string
          lote_id: string
          nota: string | null
          origen: Database["public"]["Enums"]["ubicacion"] | null
          proveedor: string | null
          recepcion_id: string | null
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
          habitacion?: string | null
          id?: string
          lote_id: string
          nota?: string | null
          origen?: Database["public"]["Enums"]["ubicacion"] | null
          proveedor?: string | null
          recepcion_id?: string | null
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
          habitacion?: string | null
          id?: string
          lote_id?: string
          nota?: string | null
          origen?: Database["public"]["Enums"]["ubicacion"] | null
          proveedor?: string | null
          recepcion_id?: string | null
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
            foreignKeyName: "movimientos_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "recepciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "v_recepciones"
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
      orden_cierres: {
        Row: {
          cantidad: number
          creado_en: string
          creado_por: string
          id: string
          motivo: string
          orden_id: string
          tipo_toalla_id: string
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          creado_en?: string
          creado_por: string
          id?: string
          motivo: string
          orden_id: string
          tipo_toalla_id: string
        }
        Update: {
          cantidad?: number
          creado_en?: string
          creado_por?: string
          id?: string
          motivo?: string
          orden_id?: string
          tipo_toalla_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orden_cierres_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_cierres_orden_id_tipo_toalla_id_fkey"
            columns: ["orden_id", "tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "_orden_lineas_calculo"
            referencedColumns: ["orden_id", "tipo_toalla_id"]
          },
          {
            foreignKeyName: "orden_cierres_orden_id_tipo_toalla_id_fkey"
            columns: ["orden_id", "tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "orden_compra_lineas"
            referencedColumns: ["orden_id", "tipo_toalla_id"]
          },
          {
            foreignKeyName: "orden_cierres_orden_id_tipo_toalla_id_fkey"
            columns: ["orden_id", "tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_orden_lineas"
            referencedColumns: ["orden_id", "tipo_toalla_id"]
          },
        ]
      }
      orden_compra_lineas: {
        Row: {
          cantidad: number
          costo_unitario: number
          creado_en: string
          id: string
          orden_id: string
          tipo_toalla_id: string
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          costo_unitario: number
          creado_en?: string
          id?: string
          orden_id: string
          tipo_toalla_id: string
        }
        Update: {
          cantidad?: number
          costo_unitario?: number
          creado_en?: string
          id?: string
          orden_id?: string
          tipo_toalla_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orden_compra_lineas_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes_compra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "v_ordenes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      ordenes_compra: {
        Row: {
          creado_en: string
          creado_por: string
          documento_ref: string | null
          fecha_pedido: string
          id: string
          nota: string | null
          numero: number
          proveedor: string | null
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          creado_por: string
          documento_ref?: string | null
          fecha_pedido: string
          id?: string
          nota?: string | null
          numero?: never
          proveedor?: string | null
        }
        Update: {
          creado_en?: string
          creado_por?: string
          documento_ref?: string | null
          fecha_pedido?: string
          id?: string
          nota?: string | null
          numero?: never
          proveedor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ordenes_compra_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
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
      recepcion_revisiones: {
        Row: {
          creado_en: string
          creado_por: string
          id: string
          nota: string | null
          recepcion_id: string
          resultado: Database["public"]["Enums"]["resultado_revision"]
          secuencia: number
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          creado_por: string
          id?: string
          nota?: string | null
          recepcion_id: string
          resultado: Database["public"]["Enums"]["resultado_revision"]
          secuencia?: never
        }
        Update: {
          creado_en?: string
          creado_por?: string
          id?: string
          nota?: string | null
          recepcion_id?: string
          resultado?: Database["public"]["Enums"]["resultado_revision"]
          secuencia?: never
        }
        Relationships: [
          {
            foreignKeyName: "recepcion_revisiones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepcion_revisiones_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "recepciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepcion_revisiones_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "v_recepciones"
            referencedColumns: ["id"]
          },
        ]
      }
      recepciones: {
        Row: {
          creado_en: string
          creado_por: string
          documento_ref: string | null
          fecha_recepcion: string
          id: string
          nota: string | null
          orden_id: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          creado_por: string
          documento_ref?: string | null
          fecha_recepcion: string
          id?: string
          nota?: string | null
          orden_id: string
        }
        Update: {
          creado_en?: string
          creado_por?: string
          documento_ref?: string | null
          fecha_recepcion?: string
          id?: string
          nota?: string | null
          orden_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recepciones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepciones_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes_compra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepciones_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "v_ordenes"
            referencedColumns: ["id"]
          },
        ]
      }
      revision_costos: {
        Row: {
          costo_unitario: number
          creado_en: string
          creado_por: string
          id: string
          motivo: string
          revision_id: string
          secuencia: number
          tipo_toalla_id: string
        }
        ComputedFields: never
        Insert: {
          costo_unitario: number
          creado_en?: string
          creado_por: string
          id?: string
          motivo: string
          revision_id: string
          secuencia?: never
          tipo_toalla_id: string
        }
        Update: {
          costo_unitario?: number
          creado_en?: string
          creado_por?: string
          id?: string
          motivo?: string
          revision_id?: string
          secuencia?: never
          tipo_toalla_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "revision_costos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revision_costos_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "recepcion_revisiones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revision_costos_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revision_costos_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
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
      _costos_corregidos: {
        Row: {
          costo_unitario: number | null
          motivo: string | null
          recepcion_id: string | null
          tipo_toalla_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "recepcion_revisiones_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "recepciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepcion_revisiones_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "v_recepciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revision_costos_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revision_costos_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      _orden_lineas_calculo: {
        Row: {
          cantidad: number | null
          cerrada: number | null
          costo_unitario: number | null
          orden_id: string | null
          pendiente: number | null
          recibida: number | null
          tipo_toalla_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "orden_compra_lineas_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes_compra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "v_ordenes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      v_en_pedido: {
        Row: {
          cantidad: number | null
          tipo_toalla_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "orden_compra_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      v_movimientos: {
        Row: {
          cantidad: number | null
          causa_id: string | null
          conteo_id: string | null
          costo_unitario: number | null
          costo_vigente: number | null
          creado_en: string | null
          creado_por: string | null
          destino: Database["public"]["Enums"]["ubicacion"] | null
          documento_ref: string | null
          fecha_movimiento: string | null
          habitacion: string | null
          id: string | null
          lote_id: string | null
          nota: string | null
          origen: Database["public"]["Enums"]["ubicacion"] | null
          proveedor: string | null
          recepcion_id: string | null
          revertido_por_id: string | null
          revierte_id: string | null
          tipo: Database["public"]["Enums"]["tipo_movimiento"] | null
          tipo_toalla_id: string | null
        }
        ComputedFields: never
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
            foreignKeyName: "movimientos_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "recepciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "v_recepciones"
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
      v_orden_lineas: {
        Row: {
          cantidad: number | null
          cerrada: number | null
          costo_unitario: number | null
          orden_id: string | null
          pendiente: number | null
          recibida: number | null
          tipo_toalla_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "orden_compra_lineas_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes_compra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "v_ordenes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "tipos_toalla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orden_compra_lineas_tipo_toalla_id_fkey"
            columns: ["tipo_toalla_id"]
            isOneToOne: false
            referencedRelation: "v_saldos"
            referencedColumns: ["tipo_toalla_id"]
          },
        ]
      }
      v_ordenes: {
        Row: {
          cerrada: number | null
          creado_en: string | null
          creado_por: string | null
          documento_ref: string | null
          estado: string | null
          fecha_pedido: string | null
          id: string | null
          monto: number | null
          nota: string | null
          numero: number | null
          pedida: number | null
          pendiente: number | null
          por_revisar: number | null
          proveedor: string | null
          recibida: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ordenes_compra_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_recepciones: {
        Row: {
          creado_en: string | null
          creado_por: string | null
          documento_ref: string | null
          fecha_recepcion: string | null
          id: string | null
          nota: string | null
          orden_id: string | null
          orden_numero: number | null
          proveedor: string | null
          resultado: Database["public"]["Enums"]["resultado_revision"] | null
          revertida: boolean | null
          revisado_en: string | null
          revisado_por: string | null
          revision_nota: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "recepcion_revisiones_creado_por_fkey"
            columns: ["revisado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepciones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepciones_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes_compra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepciones_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "v_ordenes"
            referencedColumns: ["id"]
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
      _validar_fecha_movimiento: {
        Args: { p_fecha: string; p_rol: Database["public"]["Enums"]["rol"] }
        Returns: undefined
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
      cerrar_pendiente: {
        Args: {
          p_motivo: string
          p_orden_id: string
          p_tipo_toalla_id?: string
        }
        Returns: number
      }
      costo_promedio: {
        Args: { p_fecha?: string; p_tipo_toalla_id: string }
        Returns: number
      }
      crear_orden_compra: {
        Args: {
          p_documento_ref?: string
          p_fecha_pedido?: string
          p_lineas: Json
          p_nota?: string
          p_proveedor?: string
        }
        Returns: string
      }
      guardar_causa: {
        Args: {
          p_activo?: boolean
          p_aplica_a?: Database["public"]["Enums"]["tipo_movimiento"]
          p_id?: string
          p_nombre: string
          p_requiere_habitacion?: boolean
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
          p_fecha?: string
          p_habitacion?: string
          p_lineas: Json
          p_nota?: string
          p_origen?: Database["public"]["Enums"]["ubicacion"]
          p_tipo: Database["public"]["Enums"]["tipo_movimiento"]
        }
        Returns: string
      }
      registrar_recepcion: {
        Args: {
          p_documento_ref?: string
          p_fecha?: string
          p_lineas: Json
          p_nota?: string
          p_orden_id: string
        }
        Returns: string
      }
      revertir_movimiento: {
        Args: { p_id: string; p_motivo: string }
        Returns: string
      }
      revisar_recepcion: {
        Args: {
          p_costos?: Json
          p_motivo_costo?: string
          p_nota?: string
          p_recepcion_id: string
          p_resultado: Database["public"]["Enums"]["resultado_revision"]
        }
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
      resultado_revision: "conforme" | "con_novedad"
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
      resultado_revision: ["conforme", "con_novedad"],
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
