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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      adr_cases: {
        Row: {
          age_group: string
          case_number: string
          created_at: string
          department: string
          history: string
          id: string
          institution_id: string | null
          lab_findings: string
          management: string
          notes: string
          onset_date: string | null
          outcome: string
          owner_id: string
          patient_code: string
          reaction: string
          report_date: string
          serious: boolean
          setting: string
          sex: string
          soc: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_group?: string
          case_number: string
          created_at?: string
          department?: string
          history?: string
          id?: string
          institution_id?: string | null
          lab_findings?: string
          management?: string
          notes?: string
          onset_date?: string | null
          outcome?: string
          owner_id?: string
          patient_code: string
          reaction: string
          report_date?: string
          serious?: boolean
          setting?: string
          sex?: string
          soc?: string
          updated_at?: string
        }
        Update: {
          age_group?: string
          case_number?: string
          created_at?: string
          department?: string
          history?: string
          id?: string
          institution_id?: string | null
          lab_findings?: string
          management?: string
          notes?: string
          onset_date?: string | null
          outcome?: string
          owner_id?: string
          patient_code?: string
          reaction?: string
          report_date?: string
          serious?: boolean
          setting?: string
          sex?: string
          soc?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "adr_cases_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          case_id: string | null
          case_owner: string | null
          changed_at: string
          changed_by: string | null
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          case_id?: string | null
          case_owner?: string | null
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          case_id?: string | null
          case_owner?: string | null
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string
          table_name?: string
        }
        Relationships: []
      }
      case_assessments: {
        Row: {
          answers: NonNullable<Json>
          assessed_by: string | null
          case_id: string
          created_at: string
          id: string
          result: string
          scale: string
          score: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answers: NonNullable<Json>
          assessed_by?: string | null
          case_id: string
          created_at?: string
          id?: string
          result: string
          scale: string
          score?: number | null
          updated_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          assessed_by?: string | null
          case_id?: string
          created_at?: string
          id?: string
          result?: string
          scale?: string
          score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_assessments_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "adr_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_drugs: {
        Row: {
          action: string
          brand_name: string
          case_id: string
          created_at: string
          dose: string
          frequency: string
          id: string
          indication: string
          name: string
          position: number
          role: string
          route: string
          start_date: string | null
          stop_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          brand_name?: string
          case_id: string
          created_at?: string
          dose?: string
          frequency?: string
          id?: string
          indication?: string
          name: string
          position?: number
          role?: string
          route?: string
          start_date?: string | null
          stop_date?: string | null
          updated_at?: string
        }
        Update: {
          action?: string
          brand_name?: string
          case_id?: string
          created_at?: string
          dose?: string
          frequency?: string
          id?: string
          indication?: string
          name?: string
          position?: number
          role?: string
          route?: string
          start_date?: string | null
          stop_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_drugs_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "adr_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_followups: {
        Row: {
          case_id: string
          created_at: string
          followup_date: string
          id: string
          note: string
          recorded_by: string | null
          status: string
          treatment_change: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          followup_date: string
          id?: string
          note?: string
          recorded_by?: string | null
          status: string
          treatment_change?: string
        }
        Update: {
          case_id?: string
          created_at?: string
          followup_date?: string
          id?: string
          note?: string
          recorded_by?: string | null
          status?: string
          treatment_change?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_followups_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "adr_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_seriousness: {
        Row: {
          case_id: string
          created_at: string
          criteria: string[]
          evidence: string
          id: string
          not_serious: boolean
          review_date: string | null
          reviewed_by: string | null
          reviewer: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          criteria?: string[]
          evidence?: string
          id?: string
          not_serious?: boolean
          review_date?: string | null
          reviewed_by?: string | null
          reviewer?: string
          updated_at?: string
        }
        Update: {
          case_id?: string
          created_at?: string
          criteria?: string[]
          evidence?: string
          id?: string
          not_serious?: boolean
          review_date?: string | null
          reviewed_by?: string | null
          reviewer?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_seriousness_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: true
            referencedRelation: "adr_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      institutions: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          approval_status: string
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          institution_id: string | null
          reviewed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          institution_id?: string | null
          reviewed_at?: string | null
          updated_at?: string
        }
        Update: {
          approval_status?: string
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          institution_id?: string | null
          reviewed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_edit_case: { Args: { _case_id: string }; Returns: boolean }
      can_read_case: { Args: { _case_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved: { Args: { _user_id: string }; Returns: boolean }
      my_institution: { Args: Record<PropertyKey, never>; Returns: string }
      save_adr_case: { Args: { p: Json }; Returns: string }
      set_user_approval: {
        Args: { _status: string; _user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "reviewer" | "user"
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
    Enums: {
      app_role: ["admin", "reviewer", "user"],
    },
  },
} as const
