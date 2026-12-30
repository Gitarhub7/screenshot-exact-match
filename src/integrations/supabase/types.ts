export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      exercise_completions: {
        Row: {
          completed_at: string;
          exercise_id: string;
          kind: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string;
          exercise_id: string;
          kind: string;
          user_id?: string;
        };
        Update: {
          completed_at?: string;
          exercise_id?: string;
          kind?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercise_completions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exercises: {
        Row: {
          category: string;
          content: NonNullable<Json>;
          created_at: string;
          description: string;
          id: string;
          instruction: string;
          is_free: boolean;
          kind: string;
          level: number;
          slug: string;
          sort_order: number;
          status: string;
          steps: NonNullable<Json>;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          content?: NonNullable<Json>;
          created_at?: string;
          description?: string;
          id?: string;
          instruction?: string;
          is_free?: boolean;
          kind: string;
          level?: number;
          slug: string;
          sort_order?: number;
          status?: string;
          steps?: NonNullable<Json>;
          title: string;
          updated_at?: string;
        };
        Update: {
          category?: string;
          content?: NonNullable<Json>;
          created_at?: string;
          description?: string;
          id?: string;
          instruction?: string;
          is_free?: boolean;
          kind?: string;
          level?: number;
          slug?: string;
          sort_order?: number;
          status?: string;
          steps?: NonNullable<Json>;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      practice_sessions: {
        Row: {
          created_at: string;
          duration_seconds: number;
          guitar_type: string;
          id: string;
          key: string;
          template_id: string | null;
          tempo_bpm: number;
          title: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_seconds: number;
          guitar_type: string;
          id?: string;
          key: string;
          template_id?: string | null;
          tempo_bpm: number;
          title?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          duration_seconds?: number;
          guitar_type?: string;
          id?: string;
          key?: string;
          template_id?: string | null;
          tempo_bpm?: number;
          title?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "practice_sessions_template_id_fkey";
            columns: ["template_id"];
            isOneToOne: false;
            referencedRelation: "templates";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "practice_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          favorite_keys: string[];
          guitar_type: string;
          id: string;
          is_admin: boolean;
          learning_goals: string[];
          loop_bars_per_chord: number;
          loop_beat: boolean;
          loop_chords: boolean;
          loop_count_in_bars: number;
          max_fret: number;
          note_naming: string;
          onboarded_at: string | null;
          show_special_modes: boolean;
          skill_level: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          favorite_keys?: string[];
          guitar_type?: string;
          id: string;
          is_admin?: boolean;
          learning_goals?: string[];
          loop_bars_per_chord?: number;
          loop_beat?: boolean;
          loop_chords?: boolean;
          loop_count_in_bars?: number;
          max_fret?: number;
          note_naming?: string;
          onboarded_at?: string | null;
          show_special_modes?: boolean;
          skill_level?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          favorite_keys?: string[];
          guitar_type?: string;
          id?: string;
          is_admin?: boolean;
          learning_goals?: string[];
          loop_bars_per_chord?: number;
          loop_beat?: boolean;
          loop_chords?: boolean;
          loop_count_in_bars?: number;
          max_fret?: number;
          note_naming?: string;
          onboarded_at?: string | null;
          show_special_modes?: boolean;
          skill_level?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      saved_progressions: {
        Row: {
          content: NonNullable<Json>;
          created_at: string;
          id: string;
          key: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: NonNullable<Json>;
          created_at?: string;
          id?: string;
          key: string;
          title: string;
          user_id?: string;
        };
        Update: {
          content?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          key?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_progressions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      skill_stats: {
        Row: {
          dimension: string;
          dimension_value: string;
          id: string;
          score: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          dimension: string;
          dimension_value: string;
          id?: string;
          score?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          dimension?: string;
          dimension_value?: string;
          id?: string;
          score?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "skill_stats_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      page_contents: {
        Row: {
          document: NonNullable<Json>;
          page: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          document?: NonNullable<Json>;
          page: string;
          updated_at?: string;
        };
        Update: {
          document?: NonNullable<Json>;
          page?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      templates: {
        Row: {
          content: NonNullable<Json>;
          created_at: string;
          description: string;
          difficulty: number;
          id: string;
          is_public: boolean;
          sort_order: number;
          status: string;
          title: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          content?: NonNullable<Json>;
          created_at?: string;
          description?: string;
          difficulty?: number;
          id?: string;
          is_public?: boolean;
          sort_order?: number;
          status?: string;
          title: string;
          type: string;
        };
        Update: {
          content?: NonNullable<Json>;
          created_at?: string;
          description?: string;
          difficulty?: number;
          id?: string;
          is_public?: boolean;
          sort_order?: number;
          status?: string;
          title?: string;
          type?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
