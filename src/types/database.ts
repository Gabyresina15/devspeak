export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type CefrLevelSource =
  | "placement_test"
  | "verified_exam"
  | "self_reported_ef_set";

export type DevRole =
  | "frontend"
  | "backend"
  | "full_stack"
  | "mobile"
  | "devops"
  | "data_ai";

export type AssessmentSource = "ef_set" | "internal_placement";

export type ModuleType =
  | "standup"
  | "pr_review"
  | "pair_bug_triage"
  | "interview_hr"
  | "interview_star"
  | "interview_system_design"
  | "async_slack"
  | "async_pr"
  | "async_ticket"
  | "async_rfc"
  | "speaking_drill";

export type ErrorCategory =
  | "grammar"
  | "vocabulary"
  | "false_friend"
  | "phrasing"
  | "pronunciation_tip";

export type TechnicalBadgeKey =
  | "first_standup_shipped"
  | "false_friend_slayer"
  | "voice_unlocked"
  | "vault_maintainer"
  | "streak_7_days"
  | "chunk_collector";

export type PracticeSessionStatus = "active" | "completed" | "abandoned";
export type TurnActor = "user" | "assistant" | "system";
export type InputModality = "text" | "voice";
export type ConfidenceLevel = "guess" | "unsure" | "confident";
export type SrsExerciseType =
  | "cloze_technical"
  | "rephrase_professional"
  | "translate_context";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          dev_role: DevRole;
          cefr_level: CefrLevel | null;
          cefr_level_source: CefrLevelSource;
          spanish_support_enabled: boolean;
          tts_speed: number;
          current_streak: number;
          longest_streak: number;
          last_practice_date: string | null;
          onboarding_completed: boolean;
          total_xp: number;
          weekly_xp: number;
          weekly_xp_reset_date: string;
          weekly_xp_goal: number;
          streak_freeze_available: boolean;
          streak_freeze_used_on: string | null;
          streak_freeze_week_start: string;
          last_engagement_at: string | null;
          study_trigger_if: string | null;
          study_trigger_then: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          dev_role?: DevRole;
          cefr_level?: CefrLevel | null;
          cefr_level_source?: CefrLevelSource;
          spanish_support_enabled?: boolean;
          tts_speed?: number;
          current_streak?: number;
          longest_streak?: number;
          last_practice_date?: string | null;
          onboarding_completed?: boolean;
          total_xp?: number;
          weekly_xp?: number;
          weekly_xp_reset_date?: string;
          weekly_xp_goal?: number;
          streak_freeze_available?: boolean;
          streak_freeze_used_on?: string | null;
          streak_freeze_week_start?: string;
          study_trigger_if?: string | null;
          study_trigger_then?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string | null;
          dev_role?: DevRole;
          cefr_level?: CefrLevel | null;
          cefr_level_source?: CefrLevelSource;
          spanish_support_enabled?: boolean;
          tts_speed?: number;
          current_streak?: number;
          longest_streak?: number;
          last_practice_date?: string | null;
          onboarding_completed?: boolean;
          total_xp?: number;
          weekly_xp?: number;
          weekly_xp_reset_date?: string;
          weekly_xp_goal?: number;
          streak_freeze_available?: boolean;
          streak_freeze_used_on?: string | null;
          streak_freeze_week_start?: string;
          study_trigger_if?: string | null;
          study_trigger_then?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      cefr_assessments: {
        Row: {
          id: string;
          user_id: string;
          source: AssessmentSource;
          assigned_level: CefrLevel;
          reading_score: number | null;
          listening_score: number | null;
          speaking_score: number | null;
          writing_score: number | null;
          overall_score: number | null;
          summary_feedback: string | null;
          raw_payload: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          source: AssessmentSource;
          assigned_level: CefrLevel;
          reading_score?: number | null;
          listening_score?: number | null;
          speaking_score?: number | null;
          writing_score?: number | null;
          overall_score?: number | null;
          summary_feedback?: string | null;
          raw_payload?: Json;
          created_at?: string;
        };
        Update: {
          summary_feedback?: string | null;
          raw_payload?: Json;
        };
        Relationships: [];
      };
      practice_sessions: {
        Row: {
          id: string;
          user_id: string;
          module: ModuleType;
          cefr_level_at_session: CefrLevel;
          dev_role_at_session: DevRole;
          scenario_title: string;
          scenario_prompt: Json;
          status: PracticeSessionStatus;
          clarity_score: number | null;
          grammar_score: number | null;
          naturalness_score: number | null;
          vocabulary_score: number | null;
          evaluation_report: Json | null;
          duration_seconds: number | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          module: ModuleType;
          cefr_level_at_session: CefrLevel;
          dev_role_at_session: DevRole;
          scenario_title: string;
          scenario_prompt?: Json;
          status?: PracticeSessionStatus;
          clarity_score?: number | null;
          grammar_score?: number | null;
          naturalness_score?: number | null;
          vocabulary_score?: number | null;
          evaluation_report?: Json | null;
          duration_seconds?: number | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: PracticeSessionStatus;
          clarity_score?: number | null;
          grammar_score?: number | null;
          naturalness_score?: number | null;
          vocabulary_score?: number | null;
          evaluation_report?: Json | null;
          duration_seconds?: number | null;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      session_turns: {
        Row: {
          id: string;
          session_id: string;
          user_id: string;
          turn_index: number;
          actor: TurnActor;
          input_modality: InputModality;
          content: string;
          structured_feedback: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          user_id: string;
          turn_index: number;
          actor: TurnActor;
          input_modality?: InputModality;
          content: string;
          structured_feedback?: Json | null;
          created_at?: string;
        };
        Update: {
          structured_feedback?: Json | null;
        };
        Relationships: [];
      };
      error_vault_items: {
        Row: {
          id: string;
          user_id: string;
          source_session_id: string | null;
          pattern_key: string;
          fingerprint: string;
          category: ErrorCategory;
          original_phrase: string;
          corrected_phrase: string;
          explanation: string;
          technical_context: string | null;
          recurrence_count: number;
          ease_factor: number;
          interval_days: number;
          repetitions: number;
          lapses: number;
          fsrs_stability: number;
          fsrs_difficulty: number;
          hypercorrection_count: number;
          next_review_at: string;
          last_seen_at: string;
          last_reviewed_at: string | null;
          is_mastered: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          source_session_id?: string | null;
          pattern_key: string;
          fingerprint: string;
          category: ErrorCategory;
          original_phrase: string;
          corrected_phrase: string;
          explanation: string;
          technical_context?: string | null;
          recurrence_count?: number;
          ease_factor?: number;
          interval_days?: number;
          repetitions?: number;
          lapses?: number;
          fsrs_stability?: number;
          fsrs_difficulty?: number;
          hypercorrection_count?: number;
          next_review_at?: string;
          last_seen_at?: string;
          last_reviewed_at?: string | null;
          is_mastered?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          source_session_id?: string | null;
          pattern_key?: string;
          original_phrase?: string;
          corrected_phrase?: string;
          explanation?: string;
          technical_context?: string | null;
          recurrence_count?: number;
          ease_factor?: number;
          interval_days?: number;
          repetitions?: number;
          lapses?: number;
          fsrs_stability?: number;
          fsrs_difficulty?: number;
          hypercorrection_count?: number;
          next_review_at?: string;
          last_seen_at?: string;
          last_reviewed_at?: string | null;
          is_mastered?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      srs_review_logs: {
        Row: {
          id: string;
          item_id: string;
          user_id: string;
          exercise_type: SrsExerciseType;
          prompt_shown: string;
          user_answer: string;
          grade: number;
          feedback: string | null;
          previous_interval: number;
          new_interval: number;
          new_ease_factor: number;
          confidence_level: ConfidenceLevel;
          triggered_hypercorrection: boolean;
          reviewed_at: string;
        };
        Insert: {
          id?: string;
          item_id: string;
          user_id: string;
          exercise_type: SrsExerciseType;
          prompt_shown: string;
          user_answer: string;
          grade: number;
          feedback?: string | null;
          previous_interval: number;
          new_interval: number;
          new_ease_factor: number;
          confidence_level?: ConfidenceLevel;
          triggered_hypercorrection?: boolean;
          reviewed_at?: string;
        };
        Update: {
          feedback?: string | null;
        };
        Relationships: [];
      };
      daily_usage_quotas: {
        Row: {
          user_id: string;
          usage_date: string;
          ai_requests_count: number;
          speech_requests_count: number;
          tokens_estimated: number;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          usage_date?: string;
          ai_requests_count?: number;
          speech_requests_count?: number;
          tokens_estimated?: number;
          updated_at?: string;
        };
        Update: {
          ai_requests_count?: number;
          speech_requests_count?: number;
          tokens_estimated?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      saved_chunks: {
        Row: {
          id: string;
          user_id: string;
          chunk_phrase: string;
          normalized_key: string;
          usage_context: string;
          translation_or_note: string | null;
          cefr_target: CefrLevel;
          source_module: ModuleType | null;
          times_reviewed: number;
          next_review_at: string;
          last_reviewed_at: string | null;
          stability_days: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          chunk_phrase: string;
          normalized_key: string;
          usage_context: string;
          translation_or_note?: string | null;
          cefr_target: CefrLevel;
          source_module?: ModuleType | null;
          times_reviewed?: number;
          next_review_at?: string;
          last_reviewed_at?: string | null;
          stability_days?: number;
          created_at?: string;
        };
        Update: {
          usage_context?: string;
          translation_or_note?: string | null;
          times_reviewed?: number;
          next_review_at?: string;
          last_reviewed_at?: string | null;
          stability_days?: number;
        };
        Relationships: [];
      };
      user_milestones: {
        Row: {
          id: string;
          user_id: string;
          badge_key: TechnicalBadgeKey;
          unlocked_at: string;
          metadata: Json;
        };
        Insert: {
          id?: string;
          user_id: string;
          badge_key: TechnicalBadgeKey;
          unlocked_at?: string;
          metadata?: Json;
        };
        Update: {
          metadata?: Json;
        };
        Relationships: [];
      };
      lesson_completions: {
        Row: {
          user_id: string;
          unit_slug: string;
          cefr_band: CefrLevel;
          drill_score: number;
          attempts_count: number;
          completed_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          unit_slug: string;
          cefr_band: CefrLevel;
          drill_score: number;
          attempts_count?: number;
          completed_at?: string;
          updated_at?: string;
        };
        Update: {
          drill_score?: number;
          attempts_count?: number;
          completed_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_feedback: {
        Row: {
          id: string;
          user_id: string;
          rating: number;
          category: "pedagogy" | "ux_ui" | "bug" | "feature_idea" | "general";
          route_path: string;
          message: string;
          cefr_level: CefrLevel | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          rating: number;
          category: "pedagogy" | "ux_ui" | "bug" | "feature_idea" | "general";
          route_path?: string;
          message: string;
          cefr_level?: CefrLevel | null;
          created_at?: string;
        };
        Update: {
          message?: string;
        };
        Relationships: [];
      };
      cefr_exam_attempts: {
        Row: {
          id: string;
          user_id: string;
          from_level: CefrLevel;
          target_level: CefrLevel;
          reading_score: number;
          listening_score: number;
          writing_score: number;
          speaking_score: number;
          overall_score: number;
          ef_set_equivalent: number;
          passed: boolean;
          blocking_skills: string[];
          speaking_modality: InputModality;
          cooldown_until: string | null;
          diagnostic_report: Json;
          public_share_token: string;
          is_public_shared: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          from_level: CefrLevel;
          target_level: CefrLevel;
          reading_score: number;
          listening_score: number;
          writing_score: number;
          speaking_score: number;
          overall_score: number;
          ef_set_equivalent: number;
          passed: boolean;
          blocking_skills?: string[];
          speaking_modality?: InputModality;
          cooldown_until?: string | null;
          diagnostic_report?: Json;
          public_share_token?: string;
          is_public_shared?: boolean;
          created_at?: string;
        };
        Update: {
          diagnostic_report?: Json;
          is_public_shared?: boolean;
        };
        Relationships: [];
      };
      app_founders: {
        Row: {
          user_id: string;
          granted_at: string;
        };
        Insert: {
          user_id: string;
          granted_at?: string;
        };
        Update: {
          granted_at?: string;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          invite_code: string;
          seat_limit: number;
          plan_tier: "pilot" | "team" | "enterprise";
          created_by: string | null;
          created_at: string;
          updated_at: string;
          pilot_starts_at: string;
          pilot_ends_at: string;
          invite_expires_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          invite_code?: string;
          seat_limit?: number;
          plan_tier?: "pilot" | "team" | "enterprise";
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          pilot_starts_at?: string;
          pilot_ends_at?: string;
          invite_expires_at?: string;
        };
        Update: {
          name?: string;
          invite_code?: string;
          seat_limit?: number;
          plan_tier?: "pilot" | "team" | "enterprise";
          updated_at?: string;
        };
        Relationships: [];
      };
      legal_acceptances: {
        Row: {
          id: string;
          user_id: string;
          consent_type:
            | "terms"
            | "privacy"
            | "age_18"
            | "us_transfer"
            | "org_admin";
          document_version: string;
          org_id: string | null;
          accepted_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          consent_type:
            | "terms"
            | "privacy"
            | "age_18"
            | "us_transfer"
            | "org_admin";
          document_version: string;
          org_id?: string | null;
          accepted_at?: string;
        };
        Update: {
          consent_type?:
            | "terms"
            | "privacy"
            | "age_18"
            | "us_transfer"
            | "org_admin";
          document_version?: string;
          org_id?: string | null;
          accepted_at?: string;
        };
        Relationships: [];
      };
      organization_members: {
        Row: {
          organization_id: string;
          user_id: string;
          role: "owner" | "admin" | "member";
          joined_at: string;
        };
        Insert: {
          organization_id: string;
          user_id: string;
          role?: "owner" | "admin" | "member";
          joined_at?: string;
        };
        Update: {
          role?: "owner" | "admin" | "member";
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      apply_profile_engagement: {
        Args: {
          p_xp_delta?: number;
          p_action?: string;
          p_used_voice?: boolean;
        };
        Returns: {
          out_total_xp: number;
          out_weekly_xp: number;
          out_weekly_xp_goal: number;
          out_current_streak: number;
          out_longest_streak: number;
          out_streak_freeze_available: boolean;
          out_freeze_consumed_today: boolean;
          out_newly_unlocked_badges: string[];
        }[];
      };
      delete_own_account: {
        Args: {
          p_confirmation: string;
        };
        Returns: boolean;
      };
      submit_product_feedback: {
        Args: {
          p_rating: number;
          p_category: string;
          p_route_path: string;
          p_message: string;
        };
        Returns: string;
      };
      record_cefr_exam_attempt_server: {
        Args: {
          p_user_id: string;
          p_target_level: CefrLevel;
          p_reading_score: number;
          p_listening_score: number;
          p_writing_score: number;
          p_speaking_score: number;
          p_ef_set_equivalent: number;
          p_speaking_modality: string;
          p_diagnostic_report?: Json;
        };
        Returns: {
          out_attempt_id: string;
          out_from_level: CefrLevel;
          out_target_level: CefrLevel;
          out_overall_score: number;
          out_passed: boolean;
          out_blocking_skills: string[];
          out_cooldown_until: string | null;
        }[];
      };
      record_lesson_completion_server: {
        Args: {
          p_user_id: string;
          p_unit_slug: string;
          p_cefr_band: CefrLevel;
          p_drill_score: number;
        };
        Returns: Database["public"]["Tables"]["lesson_completions"]["Row"];
      };
      record_cefr_exam_attempt: {
        Args: {
          p_target_level: CefrLevel;
          p_reading_score: number;
          p_listening_score: number;
          p_writing_score: number;
          p_speaking_score: number;
          p_ef_set_equivalent: number;
          p_speaking_modality: string;
          p_diagnostic_report?: Json;
        };
        Returns: {
          out_attempt_id: string;
          out_from_level: CefrLevel;
          out_target_level: CefrLevel;
          out_overall_score: number;
          out_passed: boolean;
          out_blocking_skills: string[];
          out_cooldown_until: string | null;
        }[];
      };
      toggle_exam_certificate_sharing: {
        Args: {
          p_attempt_id: string;
          p_shared: boolean;
        };
        Returns: {
          out_attempt_id: string;
          out_is_public_shared: boolean;
          out_public_share_token: string;
        }[];
      };
      get_public_verified_certificate: {
        Args: {
          p_share_token: string;
        };
        Returns: {
          certificate_code: string;
          holder_name: string;
          dev_role: DevRole;
          from_level: CefrLevel;
          certified_level: CefrLevel;
          reading_score: number;
          listening_score: number;
          writing_score: number;
          speaking_score: number;
          overall_score: number;
          ef_set_equivalent: number;
          issued_at: string;
        }[];
      };
      get_founder_dashboard_pulse: {
        Args: Record<string, never>;
        Returns: Json;
      };
      create_organization: {
        Args: {
          p_name: string;
          p_seat_limit?: number;
        };
        Returns: {
          out_id: string;
          out_name: string;
          out_slug: string;
          out_invite_code: string;
          out_seat_limit: number;
          out_plan_tier: string;
        }[];
      };
      join_organization_by_code: {
        Args: {
          p_invite_code: string;
        };
        Returns: {
          out_organization_id: string;
          out_organization_name: string;
          out_role: string;
        }[];
      };
      rotate_organization_invite_code: {
        Args: {
          p_organization_id: string;
        };
        Returns: string;
      };
      remove_organization_member: {
        Args: {
          p_organization_id: string;
          p_target_user_id: string;
        };
        Returns: boolean;
      };
      transfer_organization_ownership: {
        Args: {
          p_organization_id: string;
          p_new_owner_id: string;
        };
        Returns: boolean;
      };
      get_organization_team_report: {
        Args: {
          p_organization_id: string;
        };
        Returns: Json;
      };
      get_dashboard_home: {
        Args: Record<string, never>;
        Returns: Json;
      };
      create_organization_invitation: {
        Args: {
          p_organization_id: string;
          p_email: string;
        };
        Returns: string;
      };
      consume_daily_quota_server: {
        Args: {
          p_user_id: string;
          p_tokens_delta?: number;
          p_is_speech?: boolean;
        };
        Returns: {
          allowed: boolean;
          current_count: number;
          remaining: number;
        }[];
      };
      consume_daily_quota: {
        Args: {
          p_daily_limit?: number;
          p_tokens_delta?: number;
          p_is_speech?: boolean;
        };
        Returns: {
          allowed: boolean;
          current_count: number;
          remaining: number;
        }[];
      };
      upsert_error_vault_item_server: {
        Args: {
          p_user_id: string;
          p_pattern_key: string;
          p_fingerprint: string;
          p_category: ErrorCategory;
          p_original_phrase: string;
          p_corrected_phrase: string;
          p_explanation: string;
          p_technical_context?: string | null;
          p_source_session_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["error_vault_items"]["Row"];
      };
      upsert_error_vault_item: {
        Args: {
          p_pattern_key: string;
          p_fingerprint: string;
          p_category: ErrorCategory;
          p_original_phrase: string;
          p_corrected_phrase: string;
          p_explanation: string;
          p_technical_context?: string | null;
          p_source_session_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["error_vault_items"]["Row"];
      };
    };
    Enums: {
      cefr_level: CefrLevel;
      dev_role: DevRole;
      assessment_source: AssessmentSource;
      module_type: ModuleType;
      error_category: ErrorCategory;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
