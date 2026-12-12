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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          updated_at: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      brand: {
        Row: {
          call_completed_at: string | null
          call_conversation_id: string | null
          call_started_at: string | null
          fields: NonNullable<Json>
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          call_completed_at?: string | null
          call_conversation_id?: string | null
          call_started_at?: string | null
          fields?: NonNullable<Json>
          updated_at?: string | null
          user_id: string
        }
        Update: {
          call_completed_at?: string | null
          call_conversation_id?: string | null
          call_started_at?: string | null
          fields?: NonNullable<Json>
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          id: string
          name: string
          props: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          props?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          props?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          created_at: string | null
          id: string
          message: string
          page: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          message: string
          page?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string
          page?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gap_reports: {
        Row: {
          created_at: string | null
          data: NonNullable<Json>
          id: string
          user_id: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data: NonNullable<Json>
          id?: string
          user_id: string
          verdict: string
        }
        Update: {
          created_at?: string | null
          data?: NonNullable<Json>
          id?: string
          user_id?: string
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "gap_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_events: {
        Row: {
          created_at: string | null
          id: string
          kind: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          kind: string
          text: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          kind?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          caption: string | null
          created_at: string | null
          day: string
          details: Json | null
          format: string
          id: string
          image_prompt: string | null
          pillar: string | null
          platform: string
          play: string | null
          point_of_view: string | null
          position: number
          reel_script: string | null
          status: string
          story_answer: string | null
          story_question: string | null
          title: string
          topic: string | null
          updated_at: string | null
          user_id: string
          week_id: string
          why: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string | null
          day: string
          details?: Json | null
          format: string
          id?: string
          image_prompt?: string | null
          pillar?: string | null
          platform: string
          play?: string | null
          point_of_view?: string | null
          position: number
          reel_script?: string | null
          status?: string
          story_answer?: string | null
          story_question?: string | null
          title: string
          topic?: string | null
          updated_at?: string | null
          user_id: string
          week_id: string
          why?: string | null
        }
        Update: {
          caption?: string | null
          created_at?: string | null
          day?: string
          details?: Json | null
          format?: string
          id?: string
          image_prompt?: string | null
          pillar?: string | null
          platform?: string
          play?: string | null
          point_of_view?: string | null
          position?: number
          reel_script?: string | null
          status?: string
          story_answer?: string | null
          story_question?: string | null
          title?: string
          topic?: string | null
          updated_at?: string | null
          user_id?: string
          week_id?: string
          why?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_week_id_user_id_fkey"
            columns: ["week_id", "user_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      scrapes: {
        Row: {
          apify_run_id: string | null
          created_at: string | null
          error: string | null
          id: string
          platform: string
          raw: Json | null
          status: string
          summary: Json | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apify_run_id?: string | null
          created_at?: string | null
          error?: string | null
          id?: string
          platform: string
          raw?: Json | null
          status?: string
          summary?: Json | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          apify_run_id?: string | null
          created_at?: string | null
          error?: string | null
          id?: string
          platform?: string
          raw?: Json | null
          status?: string
          summary?: Json | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scrapes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          created_at: string | null
          handle: string
          id: string
          is_role_model: boolean
          platform: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          handle: string
          id?: string
          is_role_model?: boolean
          platform: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          handle?: string
          id?: string
          is_role_model?: boolean
          platform?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_bank: {
        Row: {
          created_at: string | null
          id: string
          kind: string
          source: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          kind: string
          source?: string
          text: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          kind?: string
          source?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_bank_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_events: {
        Row: {
          created_at: string | null
          id: string
          kind: string
          units: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          kind: string
          units?: number
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          kind?: string
          units?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weeks: {
        Row: {
          created_at: string | null
          id: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string | null
          id?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weeks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
