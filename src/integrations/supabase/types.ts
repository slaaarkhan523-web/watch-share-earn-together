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
      admin_permissions: {
        Row: {
          created_at: string
          created_by: string
          manage_users: boolean
          manage_videos: boolean
          manage_withdraws: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          manage_users?: boolean
          manage_videos?: boolean
          manage_withdraws?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          manage_users?: boolean
          manage_videos?: boolean
          manage_withdraws?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          admob_app_id: string
          admob_banner_id: string
          admob_clicks: number
          admob_daily_revenue_usd: number
          admob_ecpm: number
          admob_impressions: number
          admob_interstitial_id: string
          admob_native_id: string
          admob_rewarded_id: string
          admob_total_revenue_usd: number
          ads_enabled: boolean
          announcement: string
          app_name: string
          auto_withdraw_enabled: boolean
          banner_enabled: boolean
          chat_ad_interval: number
          coins_per_1000_pkr: number
          custom_banner_enabled: boolean
          custom_banner_link: string
          custom_banner_photo: string
          daily_upload_limit: number
          id: number
          interstitial_enabled: boolean
          logo_url: string
          minimum_withdraw_coins: number
          native_enabled: boolean
          rewarded_enabled: boolean
          updated_at: string
          video_ad_interval: number
        }
        ComputedFields: never
        Insert: {
          admob_app_id?: string
          admob_banner_id?: string
          admob_clicks?: number
          admob_daily_revenue_usd?: number
          admob_ecpm?: number
          admob_impressions?: number
          admob_interstitial_id?: string
          admob_native_id?: string
          admob_rewarded_id?: string
          admob_total_revenue_usd?: number
          ads_enabled?: boolean
          announcement?: string
          app_name?: string
          auto_withdraw_enabled?: boolean
          banner_enabled?: boolean
          chat_ad_interval?: number
          coins_per_1000_pkr?: number
          custom_banner_enabled?: boolean
          custom_banner_link?: string
          custom_banner_photo?: string
          daily_upload_limit?: number
          id?: number
          interstitial_enabled?: boolean
          logo_url?: string
          minimum_withdraw_coins?: number
          native_enabled?: boolean
          rewarded_enabled?: boolean
          updated_at?: string
          video_ad_interval?: number
        }
        Update: {
          admob_app_id?: string
          admob_banner_id?: string
          admob_clicks?: number
          admob_daily_revenue_usd?: number
          admob_ecpm?: number
          admob_impressions?: number
          admob_interstitial_id?: string
          admob_native_id?: string
          admob_rewarded_id?: string
          admob_total_revenue_usd?: number
          ads_enabled?: boolean
          announcement?: string
          app_name?: string
          auto_withdraw_enabled?: boolean
          banner_enabled?: boolean
          chat_ad_interval?: number
          coins_per_1000_pkr?: number
          custom_banner_enabled?: boolean
          custom_banner_link?: string
          custom_banner_photo?: string
          daily_upload_limit?: number
          id?: number
          interstitial_enabled?: boolean
          logo_url?: string
          minimum_withdraw_coins?: number
          native_enabled?: boolean
          rewarded_enabled?: boolean
          updated_at?: string
          video_ad_interval?: number
        }
        Relationships: []
      }
      coin_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description: string
          id?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coin_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_applications: {
        Row: {
          admin_note: string | null
          created_at: string
          followers_snapshot: number
          id: string
          likes_snapshot: number
          reviewed_at: string | null
          status: string
          user_id: string
          videos_snapshot: number
          views_snapshot: number
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          followers_snapshot?: number
          id?: string
          likes_snapshot?: number
          reviewed_at?: string | null
          status?: string
          user_id: string
          videos_snapshot?: number
          views_snapshot?: number
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          followers_snapshot?: number
          id?: string
          likes_snapshot?: number
          reviewed_at?: string | null
          status?: string
          user_id?: string
          videos_snapshot?: number
          views_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "creator_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          recipient_id: string
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          is_read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string
          checkin_streak: number
          coins_balance: number
          created_at: string
          creator_status: string
          daily_comments_count: number
          daily_likes_count: number
          daily_reset_date: string
          daily_videos_watched: number
          daily_watch_coins: number
          display_name: string
          followers_count: number
          following_count: number
          id: string
          is_banned: boolean
          is_creator_unlocked: boolean
          is_verified: boolean
          language: string
          last_checkin_date: string | null
          referral_code: string | null
          referred_by: string | null
          total_earned_coins: number
          total_likes: number
          total_views: number
          updated_at: string
          username: string
          violations_last_30_days: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string
          checkin_streak?: number
          coins_balance?: number
          created_at?: string
          creator_status?: string
          daily_comments_count?: number
          daily_likes_count?: number
          daily_reset_date?: string
          daily_videos_watched?: number
          daily_watch_coins?: number
          display_name?: string
          followers_count?: number
          following_count?: number
          id: string
          is_banned?: boolean
          is_creator_unlocked?: boolean
          is_verified?: boolean
          language?: string
          last_checkin_date?: string | null
          referral_code?: string | null
          referred_by?: string | null
          total_earned_coins?: number
          total_likes?: number
          total_views?: number
          updated_at?: string
          username: string
          violations_last_30_days?: number
        }
        Update: {
          avatar_url?: string | null
          bio?: string
          checkin_streak?: number
          coins_balance?: number
          created_at?: string
          creator_status?: string
          daily_comments_count?: number
          daily_likes_count?: number
          daily_reset_date?: string
          daily_videos_watched?: number
          daily_watch_coins?: number
          display_name?: string
          followers_count?: number
          following_count?: number
          id?: string
          is_banned?: boolean
          is_creator_unlocked?: boolean
          is_verified?: boolean
          language?: string
          last_checkin_date?: string | null
          referral_code?: string | null
          referred_by?: string | null
          total_earned_coins?: number
          total_likes?: number
          total_views?: number
          updated_at?: string
          username?: string
          violations_last_30_days?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verified_ad_rewards: {
        Row: {
          coins: number
          created_at: string
          reward_date: string
          transaction_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coins?: number
          created_at?: string
          reward_date?: string
          transaction_id: string
          user_id: string
        }
        Update: {
          coins?: number
          created_at?: string
          reward_date?: string
          transaction_id?: string
          user_id?: string
        }
        Relationships: []
      }
      video_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          user_id: string
          video_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_likes: {
        Row: {
          created_at: string
          id: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_likes_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_reports: {
        Row: {
          created_at: string
          id: string
          is_ignored: boolean
          reason: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_ignored?: boolean
          reason: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_ignored?: boolean
          reason?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_reports_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_saves: {
        Row: {
          created_at: string
          id: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_saves_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          category: string
          comments_count: number
          created_at: string
          description: string
          hashtags: string[]
          id: string
          is_removed: boolean
          likes_count: number
          moderation_status: string
          music_name: string
          saves_count: number
          shares_count: number
          storage_path: string | null
          thumbnail_url: string | null
          title: string
          user_id: string
          video_url: string
          views_count: number
        }
        ComputedFields: never
        Insert: {
          category?: string
          comments_count?: number
          created_at?: string
          description?: string
          hashtags?: string[]
          id?: string
          is_removed?: boolean
          likes_count?: number
          moderation_status?: string
          music_name?: string
          saves_count?: number
          shares_count?: number
          storage_path?: string | null
          thumbnail_url?: string | null
          title: string
          user_id: string
          video_url: string
          views_count?: number
        }
        Update: {
          category?: string
          comments_count?: number
          created_at?: string
          description?: string
          hashtags?: string[]
          id?: string
          is_removed?: boolean
          likes_count?: number
          moderation_status?: string
          music_name?: string
          saves_count?: number
          shares_count?: number
          storage_path?: string | null
          thumbnail_url?: string | null
          title?: string
          user_id?: string
          video_url?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "videos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      vip_memberships: {
        Row: {
          active: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          user_id: string
        }
        Update: {
          active?: boolean
          user_id?: string
        }
        Relationships: []
      }
      withdraw_requests: {
        Row: {
          account_number: string
          account_title: string
          approved_at: string | null
          coins_amount: number
          created_at: string
          id: string
          method: string
          pkr_amount: number
          rejection_reason: string | null
          sent_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_number: string
          account_title: string
          approved_at?: string | null
          coins_amount: number
          created_at?: string
          id?: string
          method: string
          pkr_amount: number
          rejection_reason?: string | null
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          account_number?: string
          account_title?: string
          approved_at?: string | null
          coins_amount?: number
          created_at?: string
          id?: string
          method?: string
          pkr_amount?: number
          rejection_reason?: string | null
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdraw_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "withdraw_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      profiles_public: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          display_name: string | null
          followers_count: number | null
          following_count: number | null
          id: string | null
          is_creator_unlocked: boolean | null
          is_verified: boolean | null
          total_earned_coins: number | null
          total_likes: number | null
          total_views: number | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          display_name?: string | null
          followers_count?: number | null
          following_count?: number | null
          id?: string | null
          is_creator_unlocked?: boolean | null
          is_verified?: boolean | null
          total_earned_coins?: number | null
          total_likes?: number | null
          total_views?: number | null
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          display_name?: string | null
          followers_count?: number | null
          following_count?: number | null
          id?: string | null
          is_creator_unlocked?: boolean | null
          is_verified?: boolean | null
          total_earned_coins?: number | null
          total_likes?: number | null
          total_views?: number | null
          username?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_dashboard_totals: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      credit_verified_ad_reward: {
        Args: { p_transaction_id: string; p_user_id: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
