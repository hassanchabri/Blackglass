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
      bb_program_scope: {
        Row: {
          asset_type: string
          asset_value: string
          created_at: string
          id: string
          in_scope: boolean
          notes: string | null
          program_id: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          asset_value: string
          created_at?: string
          id?: string
          in_scope?: boolean
          notes?: string | null
          program_id: string
        }
        Update: {
          asset_type?: string
          asset_value?: string
          created_at?: string
          id?: string
          in_scope?: boolean
          notes?: string | null
          program_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bb_program_scope_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "bb_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      bb_programs: {
        Row: {
          company_name: string
          contact_email: string | null
          created_at: string
          eligibility_rules: NonNullable<Json>
          id: string
          owner_id: string
          program_name: string
          required_submission_info: string | null
          reward_info: string | null
          rules_of_engagement: NonNullable<Json>
          safe_harbor_statement: string | null
          status: string
          summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          contact_email?: string | null
          created_at?: string
          eligibility_rules?: NonNullable<Json>
          id?: string
          owner_id: string
          program_name: string
          required_submission_info?: string | null
          reward_info?: string | null
          rules_of_engagement?: NonNullable<Json>
          safe_harbor_statement?: string | null
          status?: string
          summary?: string | null
          updated_at?: string
        }
        Update: {
          company_name?: string
          contact_email?: string | null
          created_at?: string
          eligibility_rules?: NonNullable<Json>
          id?: string
          owner_id?: string
          program_name?: string
          required_submission_info?: string | null
          reward_info?: string | null
          rules_of_engagement?: NonNullable<Json>
          safe_harbor_statement?: string | null
          status?: string
          summary?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      billing_history: {
        Row: {
          amount_kobo: number
          created_at: string
          currency: string
          description: string
          id: string
          period_end: string
          period_start: string
          plan_id: string
          transaction_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_kobo: number
          created_at?: string
          currency: string
          description: string
          id?: string
          period_end: string
          period_start: string
          plan_id: string
          transaction_id: string
          user_id: string
        }
        Update: {
          amount_kobo?: number
          created_at?: string
          currency?: string
          description?: string
          id?: string
          period_end?: string
          period_start?: string
          plan_id?: string
          transaction_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_history_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_history_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "payment_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_api_keys: {
        Row: {
          created_at: string
          id: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          revoked?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked?: boolean
          user_id?: string
        }
        Relationships: []
      }
      lab_branding: {
        Row: {
          accent_color: string | null
          brand_name: string | null
          logo_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          brand_name?: string | null
          logo_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accent_color?: string | null
          brand_name?: string | null
          logo_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      lab_credits: {
        Row: {
          created_at: string
          free_scan_used: boolean
          paid_credits: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          free_scan_used?: boolean
          paid_credits?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          free_scan_used?: boolean
          paid_credits?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      lab_findings: {
        Row: {
          affected_endpoint: string | null
          category: string
          confidence: string
          created_at: string
          credit_cost: number
          evidence: string
          id: string
          owasp_reference: string | null
          potential_impact: string | null
          remediation: string | null
          scan_id: string
          severity: string
          status: string
          technical_explanation: string | null
          title: string
          user_id: string
          verification_steps: string | null
        }
        ComputedFields: never
        Insert: {
          affected_endpoint?: string | null
          category: string
          confidence: string
          created_at?: string
          credit_cost?: number
          evidence: string
          id?: string
          owasp_reference?: string | null
          potential_impact?: string | null
          remediation?: string | null
          scan_id: string
          severity: string
          status?: string
          technical_explanation?: string | null
          title: string
          user_id: string
          verification_steps?: string | null
        }
        Update: {
          affected_endpoint?: string | null
          category?: string
          confidence?: string
          created_at?: string
          credit_cost?: number
          evidence?: string
          id?: string
          owasp_reference?: string | null
          potential_impact?: string | null
          remediation?: string | null
          scan_id?: string
          severity?: string
          status?: string
          technical_explanation?: string | null
          title?: string
          user_id?: string
          verification_steps?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_findings_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "lab_scan_scores"
            referencedColumns: ["scan_id"]
          },
          {
            foreignKeyName: "lab_findings_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "lab_scans"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_osint_lookups: {
        Row: {
          authorized: boolean
          certs: Json | null
          checks_run: NonNullable<Json>
          created_at: string
          dns: Json | null
          domain: string
          error: string | null
          finished_at: string | null
          id: string
          rdap: Json | null
          security_contact: Json | null
          status: string
          subdomains: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          authorized?: boolean
          certs?: Json | null
          checks_run?: NonNullable<Json>
          created_at?: string
          dns?: Json | null
          domain: string
          error?: string | null
          finished_at?: string | null
          id?: string
          rdap?: Json | null
          security_contact?: Json | null
          status?: string
          subdomains?: Json | null
          user_id: string
        }
        Update: {
          authorized?: boolean
          certs?: Json | null
          checks_run?: NonNullable<Json>
          created_at?: string
          dns?: Json | null
          domain?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          rdap?: Json | null
          security_contact?: Json | null
          status?: string
          subdomains?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      lab_scans: {
        Row: {
          checks_run: NonNullable<Json>
          credits_charged: number | null
          error: string | null
          finished_at: string | null
          id: string
          profile: string
          resolved_ip: string | null
          seconds_used: number | null
          started_at: string
          status: string
          target_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checks_run?: NonNullable<Json>
          credits_charged?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          profile?: string
          resolved_ip?: string | null
          seconds_used?: number | null
          started_at?: string
          status?: string
          target_id: string
          user_id: string
        }
        Update: {
          checks_run?: NonNullable<Json>
          credits_charged?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          profile?: string
          resolved_ip?: string | null
          seconds_used?: number | null
          started_at?: string
          status?: string
          target_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_scans_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "lab_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_schedules: {
        Row: {
          active: boolean
          created_at: string
          day_of_week: number | null
          frequency: string
          hour_utc: number
          id: string
          label: string | null
          last_run_at: string | null
          last_status: string | null
          next_run_at: string
          profile: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          day_of_week?: number | null
          frequency: string
          hour_utc?: number
          id?: string
          label?: string | null
          last_run_at?: string | null
          last_status?: string | null
          next_run_at: string
          profile?: string
          url: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          day_of_week?: number | null
          frequency?: string
          hour_utc?: number
          id?: string
          label?: string | null
          last_run_at?: string | null
          last_status?: string | null
          next_run_at?: string
          profile?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      lab_targets: {
        Row: {
          authorized: boolean
          authorized_at: string | null
          created_at: string
          id: string
          label: string | null
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          authorized?: boolean
          authorized_at?: string | null
          created_at?: string
          id?: string
          label?: string | null
          url: string
          user_id: string
        }
        Update: {
          authorized?: boolean
          authorized_at?: string | null
          created_at?: string
          id?: string
          label?: string | null
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      lab_team_invites: {
        Row: {
          accepted_by: string | null
          created_at: string
          email: string
          id: string
          owner_id: string
          status: string
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_by?: string | null
          created_at?: string
          email: string
          id?: string
          owner_id: string
          status?: string
          token?: string
        }
        Update: {
          accepted_by?: string | null
          created_at?: string
          email?: string
          id?: string
          owner_id?: string
          status?: string
          token?: string
        }
        Relationships: []
      }
      lab_team_members: {
        Row: {
          created_at: string
          member_user_id: string
          owner_id: string
          role: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          member_user_id: string
          owner_id: string
          role?: string
          status?: string
        }
        Update: {
          created_at?: string
          member_user_id?: string
          owner_id?: string
          role?: string
          status?: string
        }
        Relationships: []
      }
      lab_webhooks: {
        Row: {
          active: boolean
          created_at: string
          id: string
          last_delivery_at: string | null
          last_status: string | null
          url: string
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          last_delivery_at?: string | null
          last_status?: string | null
          url: string
          user_id?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          last_delivery_at?: string | null
          last_status?: string | null
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      payload_library: {
        Row: {
          authorized_testing_instructions: string
          category: string
          created_at: string
          detection_methods: string
          educational_example: string
          expected_results: string
          how_it_works: string
          id: string
          name: string
          prevention: string
          risk: string
          technical_explanation: string
          tier: string
          vulnerability: string
        }
        ComputedFields: never
        Insert: {
          authorized_testing_instructions: string
          category: string
          created_at?: string
          detection_methods: string
          educational_example: string
          expected_results: string
          how_it_works: string
          id: string
          name: string
          prevention: string
          risk: string
          technical_explanation: string
          tier: string
          vulnerability: string
        }
        Update: {
          authorized_testing_instructions?: string
          category?: string
          created_at?: string
          detection_methods?: string
          educational_example?: string
          expected_results?: string
          how_it_works?: string
          id?: string
          name?: string
          prevention?: string
          risk?: string
          technical_explanation?: string
          tier?: string
          vulnerability?: string
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          amount_kobo: number
          channel: string | null
          created_at: string
          currency: string
          gateway_response: string | null
          id: string
          metadata: Json
          paid_at: string | null
          plan_id: string
          provider: string
          reference: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_kobo: number
          channel?: string | null
          created_at?: string
          currency?: string
          gateway_response?: string | null
          id?: string
          metadata?: Json
          paid_at?: string | null
          plan_id: string
          provider?: string
          reference: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_kobo?: number
          channel?: string | null
          created_at?: string
          currency?: string
          gateway_response?: string | null
          id?: string
          paid_at?: string | null
          plan_id?: string
          provider?: string
          reference?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          active: boolean
          billing_interval: string
          created_at: string
          currency: string
          features: NonNullable<Json>
          highlighted: boolean
          id: string
          kind: string
          lab_credit_amount: number | null
          limits: NonNullable<Json>
          name: string
          paystack_plan_code: string | null
          price_kobo: number
          tagline: string | null
          tier: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          billing_interval?: string
          created_at?: string
          currency?: string
          features?: NonNullable<Json>
          highlighted?: boolean
          id: string
          kind?: string
          lab_credit_amount?: number | null
          limits?: NonNullable<Json>
          name: string
          paystack_plan_code?: string | null
          price_kobo?: number
          tagline?: string | null
          tier: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          billing_interval?: string
          created_at?: string
          currency?: string
          features?: NonNullable<Json>
          highlighted?: boolean
          id?: string
          kind?: string
          lab_credit_amount?: number | null
          limits?: NonNullable<Json>
          name?: string
          paystack_plan_code?: string | null
          price_kobo?: number
          tagline?: string | null
          tier?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          company: string | null
          created_at: string
          email: string
          email_verified_at: string | null
          full_name: string
          id: string
          is_admin: boolean
          phone: string | null
          terms_accepted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          email_verified_at?: string | null
          full_name: string
          id: string
          is_admin?: boolean
          phone?: string | null
          terms_accepted_at?: string | null
          updated_at?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          email_verified_at?: string | null
          full_name?: string
          id?: string
          is_admin?: boolean
          phone?: string | null
          terms_accepted_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan_id: string
          provider: string
          provider_customer_code: string | null
          provider_email_token: string | null
          provider_subscription_code: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_id?: string
          provider?: string
          provider_customer_code?: string | null
          provider_email_token?: string | null
          provider_subscription_code?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_id?: string
          provider?: string
          provider_customer_code?: string | null
          provider_email_token?: string | null
          provider_subscription_code?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_events: {
        Row: {
          event_key: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          processed_at: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_key: string
          event_type: string
          id?: string
          payload: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
        }
        Update: {
          event_key?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      lab_scan_scores: {
        Row: {
          critical_count: number | null
          high_count: number | null
          low_count: number | null
          medium_count: number | null
          scan_id: string | null
          score: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      am_i_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      bb_domain_scope_status: {
        Args: { p_host: string }
        Returns: {
          asset_value: string
          company_name: string
          in_scope: boolean
          program_id: string
          program_name: string
        }[]
      }
      bb_extract_host: { Args: { p_url: string }; Returns: string }
      bill_scan: { Args: { p_scan_id: string }; Returns: string }
      effective_plan: { Args: { p_user: string }; Returns: string }
      fulfill_lab_credit_purchase: {
        Args: { p_reference: string }
        Returns: string
      }
      fulfill_payment: {
        Args: {
          p_amount_kobo: number
          p_channel: string
          p_currency: string
          p_customer_code?: string
          p_gateway_response?: string
          p_paid_at: string
          p_reference: string
        }
        Returns: string
      }
      lab_accept_invite: { Args: { p_token: string }; Returns: undefined }
      lab_api_key_owner: { Args: { p_hash: string }; Returns: string }
      lab_can_scan: {
        Args: { p_user: string }
        Returns: {
          allowed: boolean
          free_scan_used: boolean
          paid_credits: number
          reason: string
          retry_after_seconds: number
        }[]
      }
      lab_create_api_key: { Args: { p_name: string }; Returns: string }
      lab_create_webhook: {
        Args: { p_url: string }
        Returns: { active: boolean; created_at: string; id: string; secret: string; url: string }[]
      }
      lab_create_invite: { Args: { p_email: string }; Returns: string }
      lab_effective_owner: { Args: { p_user: string }; Returns: string }
      lab_my_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          is_owner: boolean
          joined_at: string
          member_user_id: string
          role: string
        }[]
      }
      lab_reserve_osint_lookup: {
        Args: { p_user: string }
        Returns: { allowed: boolean; retry_after_seconds: number }[]
      }
      lab_osint_can_run: {
        Args: { p_user: string }
        Returns: {
          allowed: boolean
          retry_after_seconds: number
        }[]
      }
      lab_remove_team_member: { Args: { p_member: string }; Returns: undefined }
      lab_revoke_api_key: { Args: { p_id: string }; Returns: boolean }
      lab_pause_schedule: { Args: { p_id: string }; Returns: boolean }
      lab_set_branding: {
        Args: {
          p_accent_color: string
          p_brand_name: string
          p_logo_url: string
        }
        Returns: undefined
      }
      my_entitlement: {
        Args: Record<PropertyKey, never>
        Returns: {
          cancel_at_period_end: boolean
          current_period_end: string
          current_period_start: string
          is_recurring: boolean
          plan_id: string
          status: string
        }[]
      }
      my_lab_credits: {
        Args: Record<PropertyKey, never>
        Returns: {
          free_scan_used: boolean
          paid_credits: number
        }[]
      }
      payload_library_get: {
        Args: { p_id: string }
        Returns: {
          authorized_testing_instructions: string
          category: string
          detection_methods: string
          educational_example: string
          expected_results: string
          how_it_works: string
          id: string
          locked: boolean
          name: string
          prevention: string
          risk: string
          technical_explanation: string
          tier: string
          vulnerability: string
        }[]
      }
      payload_library_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          id: string
          name: string
          risk: string
          tier: string
          vulnerability: string
        }[]
      }
      user_has_plan: { Args: { min_plan: string }; Returns: boolean }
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
