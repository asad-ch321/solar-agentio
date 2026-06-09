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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          chatbot_id: string
          created_at: string
          email: string
          id: string
          name: string
          notes: string | null
          phone: string | null
          requested_at: string
          status: string
          updated_at: string
        }
        Insert: {
          chatbot_id: string
          created_at?: string
          email: string
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          requested_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          chatbot_id?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          requested_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
        ]
      }
      chatbots: {
        Row: {
          allowed_domains: string[]
          appearance: Json
          booking_enabled: boolean
          crawl_status: string
          created_at: string
          credits_reset_at: string
          credits_used: number
          faq_data: string
          id: string
          is_active: boolean
          last_crawled_at: string | null
          lead_fields: Json
          name: string
          persona: string
          qa_pairs: Json
          qualification_questions: Json
          source_url: string | null
          system_prompt: string
          updated_at: string
          user_id: string
          welcome_message: string
        }
        Insert: {
          allowed_domains?: string[]
          appearance?: Json
          booking_enabled?: boolean
          crawl_status?: string
          created_at?: string
          credits_reset_at?: string
          credits_used?: number
          faq_data?: string
          id?: string
          is_active?: boolean
          last_crawled_at?: string | null
          lead_fields?: Json
          name: string
          persona?: string
          qa_pairs?: Json
          qualification_questions?: Json
          source_url?: string | null
          system_prompt?: string
          updated_at?: string
          user_id: string
          welcome_message?: string
        }
        Update: {
          allowed_domains?: string[]
          appearance?: Json
          booking_enabled?: boolean
          crawl_status?: string
          created_at?: string
          credits_reset_at?: string
          credits_used?: number
          faq_data?: string
          id?: string
          is_active?: boolean
          last_crawled_at?: string | null
          lead_fields?: Json
          name?: string
          persona?: string
          qa_pairs?: Json
          qualification_questions?: Json
          source_url?: string | null
          system_prompt?: string
          updated_at?: string
          user_id?: string
          welcome_message?: string
        }
        Relationships: []
      }
      knowledge_sources: {
        Row: {
          chatbot_id: string
          created_at: string
          error_message: string | null
          extracted_text: string
          file_name: string
          file_size: number
          id: string
          mime_type: string
          status: string
          storage_path: string
          updated_at: string
          user_id: string
        }
        Insert: {
          chatbot_id: string
          created_at?: string
          error_message?: string | null
          extracted_text?: string
          file_name: string
          file_size?: number
          id?: string
          mime_type?: string
          status?: string
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          chatbot_id?: string
          created_at?: string
          error_message?: string | null
          extracted_text?: string
          file_name?: string
          file_size?: number
          id?: string
          mime_type?: string
          status?: string
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_sources_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          chatbot_id: string
          created_at: string
          email: string
          extras: Json
          id: string
          name: string
          needs_followup: boolean
          phone: string | null
          qualification_answers: Json
          score: number
          status: string
          unanswered_question: string | null
        }
        Insert: {
          chatbot_id: string
          created_at?: string
          email: string
          extras?: Json
          id?: string
          name: string
          needs_followup?: boolean
          phone?: string | null
          qualification_answers?: Json
          score?: number
          status?: string
          unanswered_question?: string | null
        }
        Update: {
          chatbot_id?: string
          created_at?: string
          email?: string
          extras?: Json
          id?: string
          name?: string
          needs_followup?: boolean
          phone?: string | null
          qualification_answers?: Json
          score?: number
          status?: string
          unanswered_question?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          answer: string
          chatbot_id: string
          created_at: string
          feedback: string | null
          id: string
          owner_note: string | null
          question: string
          visitor_email: string | null
          visitor_id: string | null
          visitor_name: string | null
        }
        Insert: {
          answer: string
          chatbot_id: string
          created_at?: string
          feedback?: string | null
          id?: string
          owner_note?: string | null
          question: string
          visitor_email?: string | null
          visitor_id?: string | null
          visitor_name?: string | null
        }
        Update: {
          answer?: string
          chatbot_id?: string
          created_at?: string
          feedback?: string | null
          id?: string
          owner_note?: string | null
          question?: string
          visitor_email?: string | null
          visitor_id?: string | null
          visitor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          business_name: string | null
          business_type: string | null
          country: string | null
          created_at: string
          credits_used: number
          email: string
          full_name: string | null
          heard_from: string | null
          id: string
          job_title: string | null
          location: string | null
          onboarded_at: string | null
          onboarding_completed: boolean
          phone: string | null
          plan: string
          team_size: string | null
          trial_start_date: string | null
          updated_at: string
          website_url: string | null
        }
        Insert: {
          business_name?: string | null
          business_type?: string | null
          country?: string | null
          created_at?: string
          credits_used?: number
          email: string
          full_name?: string | null
          heard_from?: string | null
          id: string
          job_title?: string | null
          location?: string | null
          onboarded_at?: string | null
          onboarding_completed?: boolean
          phone?: string | null
          plan?: string
          team_size?: string | null
          trial_start_date?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          business_name?: string | null
          business_type?: string | null
          country?: string | null
          created_at?: string
          credits_used?: number
          email?: string
          full_name?: string | null
          heard_from?: string | null
          id?: string
          job_title?: string | null
          location?: string | null
          onboarded_at?: string | null
          onboarding_completed?: boolean
          phone?: string | null
          plan?: string
          team_size?: string | null
          trial_start_date?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          bucket_start: string
          chatbot_id: string
          created_at: string
          id: string
          ip_hash: string
          request_count: number
        }
        Insert: {
          bucket_start: string
          chatbot_id: string
          created_at?: string
          id?: string
          ip_hash: string
          request_count?: number
        }
        Update: {
          bucket_start?: string
          chatbot_id?: string
          created_at?: string
          id?: string
          ip_hash?: string
          request_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "rate_limits_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          price_id?: string
          product_id?: string
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          description: string | null
          environment: string
          id: string
          invoice_url: string | null
          occurred_at: string
          paddle_customer_id: string | null
          paddle_subscription_id: string | null
          paddle_transaction_id: string
          status: string
          user_id: string
        }
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          description?: string | null
          environment?: string
          id?: string
          invoice_url?: string | null
          occurred_at?: string
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          paddle_transaction_id: string
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          description?: string | null
          environment?: string
          id?: string
          invoice_url?: string | null
          occurred_at?: string
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          paddle_transaction_id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      is_super_admin: { Args: never; Returns: boolean }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
