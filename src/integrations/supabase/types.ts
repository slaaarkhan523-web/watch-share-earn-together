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
      ad_revenue_events: {
        Row: {
          ad_format: string
          admin_revenue_usd: number
          completed: boolean
          created_at: string
          creator_id: string
          creator_revenue_usd: number
          id: string
          total_revenue_usd: number
          transaction_id: string
          video_id: string | null
          viewer_id: string | null
          watch_seconds: number
        }
        ComputedFields: never
        Insert: {
          ad_format: string
          admin_revenue_usd: number
          completed: boolean
          created_at?: string
          creator_id: string
          creator_revenue_usd: number
          id?: string
          total_revenue_usd: number
          transaction_id: string
          video_id?: string | null
          viewer_id?: string | null
          watch_seconds: number
        }
        Update: {
          ad_format?: string
          admin_revenue_usd?: number
          completed?: boolean
          created_at?: string
          creator_id?: string
          creator_revenue_usd?: number
          id?: string
          total_revenue_usd?: number
          transaction_id?: string
          video_id?: string | null
          viewer_id?: string | null
          watch_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "ad_revenue_events_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_revenue_events_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_revenue_events_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "discovery_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_revenue_events_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_revenue_events_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_revenue_events_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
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
      app_public_settings: {
        Row: {
          admob_app_id: string
          admob_app_open_id: string
          admob_banner_id: string
          admob_interstitial_id: string
          admob_native_id: string
          admob_rewarded_id: string
          ads_enabled: boolean
          announcement: string
          app_name: string
          app_open_enabled: boolean
          banner_enabled: boolean
          chat_ad_interval: number
          custom_banner_enabled: boolean
          custom_banner_link: string
          custom_banner_photo: string
          daily_upload_limit: number
          earning_banner_text: string
          earning_enabled: boolean
          id: number
          interstitial_enabled: boolean
          logo_url: string
          native_enabled: boolean
          rewarded_enabled: boolean
          updated_at: string
          video_ad_interval: number
        }
        ComputedFields: never
        Insert: {
          admob_app_id: string
          admob_app_open_id?: string
          admob_banner_id: string
          admob_interstitial_id: string
          admob_native_id: string
          admob_rewarded_id: string
          ads_enabled: boolean
          announcement: string
          app_name: string
          app_open_enabled?: boolean
          banner_enabled: boolean
          chat_ad_interval: number
          custom_banner_enabled: boolean
          custom_banner_link: string
          custom_banner_photo: string
          daily_upload_limit: number
          earning_banner_text: string
          earning_enabled: boolean
          id: number
          interstitial_enabled: boolean
          logo_url: string
          native_enabled: boolean
          rewarded_enabled: boolean
          updated_at: string
          video_ad_interval: number
        }
        Update: {
          admob_app_id?: string
          admob_app_open_id?: string
          admob_banner_id?: string
          admob_interstitial_id?: string
          admob_native_id?: string
          admob_rewarded_id?: string
          ads_enabled?: boolean
          announcement?: string
          app_name?: string
          app_open_enabled?: boolean
          banner_enabled?: boolean
          chat_ad_interval?: number
          custom_banner_enabled?: boolean
          custom_banner_link?: string
          custom_banner_photo?: string
          daily_upload_limit?: number
          earning_banner_text?: string
          earning_enabled?: boolean
          id?: number
          interstitial_enabled?: boolean
          logo_url?: string
          native_enabled?: boolean
          rewarded_enabled?: boolean
          updated_at?: string
          video_ad_interval?: number
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          admob_app_id: string
          admob_app_open_id: string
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
          app_open_enabled: boolean
          auto_withdraw_enabled: boolean
          banner_enabled: boolean
          chat_ad_interval: number
          coins_per_1000_pkr: number
          custom_banner_enabled: boolean
          custom_banner_link: string
          custom_banner_photo: string
          daily_upload_limit: number
          earning_banner_text: string
          earning_enabled: boolean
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
          admob_app_open_id?: string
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
          app_open_enabled?: boolean
          auto_withdraw_enabled?: boolean
          banner_enabled?: boolean
          chat_ad_interval?: number
          coins_per_1000_pkr?: number
          custom_banner_enabled?: boolean
          custom_banner_link?: string
          custom_banner_photo?: string
          daily_upload_limit?: number
          earning_banner_text?: string
          earning_enabled?: boolean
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
          admob_app_open_id?: string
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
          app_open_enabled?: boolean
          auto_withdraw_enabled?: boolean
          banner_enabled?: boolean
          chat_ad_interval?: number
          coins_per_1000_pkr?: number
          custom_banner_enabled?: boolean
          custom_banner_link?: string
          custom_banner_photo?: string
          daily_upload_limit?: number
          earning_banner_text?: string
          earning_enabled?: boolean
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
      boosts: {
        Row: {
          cancelled_at: string | null
          coins_spent: number
          created_at: string
          expires_at: string
          hours: number
          id: string
          kind: string
          starts_at: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          coins_spent: number
          created_at?: string
          expires_at: string
          hours: number
          id?: string
          kind: string
          starts_at?: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          cancelled_at?: string | null
          coins_spent?: number
          created_at?: string
          expires_at?: string
          hours?: number
          id?: string
          kind?: string
          starts_at?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boosts_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "discovery_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boosts_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          recipients: number
          sent_by: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          recipients?: number
          sent_by: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          recipients?: number
          sent_by?: string
          title?: string
        }
        Relationships: []
      }
      chat_media_cleanup: {
        Row: {
          created_at: string
          id: string
          media_url: string
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          media_url: string
          recipient_id: string
          sender_id: string
        }
        Update: {
          created_at?: string
          id?: string
          media_url?: string
          recipient_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      chat_presence: {
        Row: {
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen_at?: string
          user_id: string
        }
        Update: {
          last_seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_upload_tickets: {
        Row: {
          cancelled: boolean
          created_at: string
          id: string
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled?: boolean
          created_at?: string
          id: string
          recipient_id: string
          sender_id: string
        }
        Update: {
          cancelled?: boolean
          created_at?: string
          id?: string
          recipient_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      coin_reward_claims: {
        Row: {
          action: string
          coins: number
          created_at: string
          id: string
          reward_date: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          coins: number
          created_at?: string
          id?: string
          reward_date?: string
          user_id: string
          video_id: string
        }
        Update: {
          action?: string
          coins?: number
          created_at?: string
          id?: string
          reward_date?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coin_reward_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_reward_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_reward_claims_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "discovery_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_reward_claims_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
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
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "video_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_user_id_fkey"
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
      data_delete_requests: {
        Row: {
          created_at: string
          id: string
          note: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_delete_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_delete_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      earning_rate_settings: {
        Row: {
          creator_rate_usd: number
          id: number
        }
        ComputedFields: never
        Insert: {
          creator_rate_usd?: number
          id?: number
        }
        Update: {
          creator_rate_usd?: number
          id?: number
        }
        Relationships: []
      }
      earning_requirements: {
        Row: {
          id: number
          min_followers: number
          min_likes: number
          min_referrals: number
          min_views: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          min_followers?: number
          min_likes?: number
          min_referrals?: number
          min_views?: number
          updated_at?: string
        }
        Update: {
          id?: number
          min_followers?: number
          min_likes?: number
          min_referrals?: number
          min_views?: number
          updated_at?: string
        }
        Relationships: []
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
          deleted_for_everyone_at: string | null
          delivered_at: string | null
          hidden_by_recipient: boolean
          hidden_by_sender: boolean
          id: string
          image_path: string | null
          media_duration: number | null
          media_request_id: string | null
          media_url: string | null
          message_type: string
          read_at: string | null
          recipient_id: string
          sender_id: string
          sticker_id: string | null
          sticker_url: string | null
          thumbnail_url: string | null
          voice_duration: number | null
          voice_listened_at: string | null
          voice_request_id: string | null
          voice_url: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          deleted_for_everyone_at?: string | null
          delivered_at?: string | null
          hidden_by_recipient?: boolean
          hidden_by_sender?: boolean
          id?: string
          image_path?: string | null
          media_duration?: number | null
          media_request_id?: string | null
          media_url?: string | null
          message_type?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
          sticker_id?: string | null
          sticker_url?: string | null
          thumbnail_url?: string | null
          voice_duration?: number | null
          voice_listened_at?: string | null
          voice_request_id?: string | null
          voice_url?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          deleted_for_everyone_at?: string | null
          delivered_at?: string | null
          hidden_by_recipient?: boolean
          hidden_by_sender?: boolean
          id?: string
          image_path?: string | null
          media_duration?: number | null
          media_request_id?: string | null
          media_url?: string | null
          message_type?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
          sticker_id?: string | null
          sticker_url?: string | null
          thumbnail_url?: string | null
          voice_duration?: number | null
          voice_listened_at?: string | null
          voice_request_id?: string | null
          voice_url?: string | null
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
          {
            foreignKeyName: "messages_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          app_user_id: string | null
          body: string
          created_at: string
          id: string
          is_read: boolean
          pushed_at: string | null
          title: string
          type: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          app_user_id?: never
          body: string
          created_at?: string
          id?: string
          is_read?: boolean
          pushed_at?: string | null
          title: string
          type: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          actor_id?: string | null
          app_user_id?: never
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          pushed_at?: string | null
          title?: string
          type?: string
          user_id?: string
          video_id?: string | null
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
          {
            foreignKeyName: "notifications_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "discovery_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_sources: {
        Row: {
          account_number: string
          account_title: string
          api_key: string
          balance_pkr: number
          bank_name: string
          is_selected: boolean
          kind: string
          merchant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_number?: string
          account_title?: string
          api_key?: string
          balance_pkr?: number
          bank_name?: string
          is_selected?: boolean
          kind: string
          merchant_id?: string
          updated_at?: string
        }
        Update: {
          account_number?: string
          account_title?: string
          api_key?: string
          balance_pkr?: number
          bank_name?: string
          is_selected?: boolean
          kind?: string
          merchant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      post_daily_usage: {
        Row: {
          post_day: string
          post_type: string
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          post_day: string
          post_type: string
          used?: number
          user_id: string
        }
        Update: {
          post_day?: string
          post_type?: string
          used?: number
          user_id?: string
        }
        Relationships: []
      }
      post_limit_settings: {
        Row: {
          id: number
          photo_limit: number
          text_limit: number
          video_limit: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          photo_limit?: number
          text_limit?: number
          video_limit?: number
        }
        Update: {
          id?: number
          photo_limit?: number
          text_limit?: number
          video_limit?: number
        }
        Relationships: []
      }
      profile_reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reported_id: string
          reporter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason?: string
          reported_id: string
          reporter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reported_id?: string
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_reports_reported_id_fkey"
            columns: ["reported_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_reports_reported_id_fkey"
            columns: ["reported_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          age_confirmed_at: string | null
          avatar_url: string | null
          bio: string
          cash_balance_usd: number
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
          earning_disabled: boolean
          followers_count: number
          following_count: number
          id: string
          is_banned: boolean
          is_creator_unlocked: boolean
          is_verified: boolean
          language: string
          last_active_at: string
          last_checkin_date: string | null
          referral_code: string | null
          referred_by: string | null
          total_ad_earnings_usd: number
          total_earned_coins: number
          total_likes: number
          total_views: number
          updated_at: string
          username: string
          violations_last_30_days: number
        }
        ComputedFields: never
        Insert: {
          age_confirmed_at?: string | null
          avatar_url?: string | null
          bio?: string
          cash_balance_usd?: number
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
          earning_disabled?: boolean
          followers_count?: number
          following_count?: number
          id: string
          is_banned?: boolean
          is_creator_unlocked?: boolean
          is_verified?: boolean
          language?: string
          last_active_at?: string
          last_checkin_date?: string | null
          referral_code?: string | null
          referred_by?: string | null
          total_ad_earnings_usd?: number
          total_earned_coins?: number
          total_likes?: number
          total_views?: number
          updated_at?: string
          username: string
          violations_last_30_days?: number
        }
        Update: {
          age_confirmed_at?: string | null
          avatar_url?: string | null
          bio?: string
          cash_balance_usd?: number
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
          earning_disabled?: boolean
          followers_count?: number
          following_count?: number
          id?: string
          is_banned?: boolean
          is_creator_unlocked?: boolean
          is_verified?: boolean
          language?: string
          last_active_at?: string
          last_checkin_date?: string | null
          referral_code?: string | null
          referred_by?: string | null
          total_ad_earnings_usd?: number
          total_earned_coins?: number
          total_likes?: number
          total_views?: number
          updated_at?: string
          username?: string
          violations_last_30_days?: number
        }
        Relationships: []
      }
      recent_emojis: {
        Row: {
          emoji: string
          used_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          emoji: string
          used_at?: string
          user_id: string
        }
        Update: {
          emoji?: string
          used_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recent_emojis_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recent_emojis_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      recent_stickers: {
        Row: {
          sticker_id: string
          used_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          sticker_id: string
          used_at?: string
          user_id: string
        }
        Update: {
          sticker_id?: string
          used_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recent_stickers_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recent_stickers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recent_stickers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_watch_videos: {
        Row: {
          id: string
          referral_id: string
          video_id: string
          watched_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          referral_id: string
          video_id: string
          watched_at?: string
        }
        Update: {
          id?: string
          referral_id?: string
          video_id?: string
          watched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_watch_videos_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_watch_videos_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "discovery_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_watch_videos_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          activated_at: string | null
          first_rewarded_at: string | null
          id: string
          inviter_id: string
          joined_at: string
          last_active_at: string
          referred_user_id: string
          watched_videos: number
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          first_rewarded_at?: string | null
          id?: string
          inviter_id: string
          joined_at?: string
          last_active_at?: string
          referred_user_id: string
          watched_videos?: number
        }
        Update: {
          activated_at?: string | null
          first_rewarded_at?: string | null
          id?: string
          inviter_id?: string
          joined_at?: string
          last_active_at?: string
          referred_user_id?: string
          watched_videos?: number
        }
        Relationships: [
          {
            foreignKeyName: "referrals_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      stickers: {
        Row: {
          created_at: string
          creator_id: string
          fingerprint: string
          id: string
          image_url: string
          lease_until: string
          ready: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          fingerprint: string
          id?: string
          image_url: string
          lease_until?: string
          ready?: boolean
        }
        Update: {
          created_at?: string
          creator_id?: string
          fingerprint?: string
          id?: string
          image_url?: string
          lease_until?: string
          ready?: boolean
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      user_devices: {
        Row: {
          device_hash: string
          first_seen_at: string
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device_hash: string
          first_seen_at?: string
          last_seen_at?: string
          user_id: string
        }
        Update: {
          device_hash?: string
          first_seen_at?: string
          last_seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      user_earning_rates: {
        Row: {
          creator_rate_usd: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          creator_rate_usd: number
          user_id: string
        }
        Update: {
          creator_rate_usd?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_earning_rates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_earning_rates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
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
      user_stickers: {
        Row: {
          created_at: string
          sticker_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          sticker_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          sticker_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_stickers_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_stickers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_stickers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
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
          comment_type: string
          content: string
          created_at: string
          id: string
          parent_id: string | null
          sticker_id: string | null
          sticker_url: string | null
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          comment_type?: string
          content: string
          created_at?: string
          id?: string
          parent_id?: string | null
          sticker_id?: string | null
          sticker_url?: string | null
          user_id: string
          video_id: string
        }
        Update: {
          comment_type?: string
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          sticker_id?: string | null
          sticker_url?: string | null
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "video_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_comments_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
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
            referencedRelation: "discovery_videos"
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
            referencedRelation: "discovery_videos"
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
            referencedRelation: "discovery_videos"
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
            referencedRelation: "discovery_videos"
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
      video_upload_tickets: {
        Row: {
          bunny_video_id: string | null
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bunny_video_id?: string | null
          created_at?: string
          id: string
          user_id: string
        }
        Update: {
          bunny_video_id?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_upload_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_upload_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          bunny_video_id: string | null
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
          post_type: string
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
          bunny_video_id?: string | null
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
          post_type?: string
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
          bunny_video_id?: string | null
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
          post_type?: string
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
      voice_media_cleanup: {
        Row: {
          audio_url: string
          created_at: string
          id: string
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          audio_url: string
          created_at?: string
          id: string
          recipient_id: string
          sender_id: string
        }
        Update: {
          audio_url?: string
          created_at?: string
          id?: string
          recipient_id?: string
          sender_id?: string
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
          payout_source: string | null
          payout_transaction_id: string | null
          pkr_amount: number
          rejection_reason: string | null
          sent_at: string | null
          status: string
          sub_admin_approved_by: string | null
          usd_amount: number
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
          payout_source?: string | null
          payout_transaction_id?: string | null
          pkr_amount: number
          rejection_reason?: string | null
          sent_at?: string | null
          status?: string
          sub_admin_approved_by?: string | null
          usd_amount?: number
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
          payout_source?: string | null
          payout_transaction_id?: string | null
          pkr_amount?: number
          rejection_reason?: string | null
          sent_at?: string | null
          status?: string
          sub_admin_approved_by?: string | null
          usd_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdraw_requests_sub_admin_approved_by_fkey"
            columns: ["sub_admin_approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "withdraw_requests_sub_admin_approved_by_fkey"
            columns: ["sub_admin_approved_by"]
            isOneToOne: false
            referencedRelation: "profiles_public"
            referencedColumns: ["id"]
          },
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
      discovery_videos: {
        Row: {
          boost_expires_at: string | null
          category: string | null
          comments_count: number | null
          created_at: string | null
          description: string | null
          featured_until: string | null
          hashtags: string[] | null
          id: string | null
          likes_count: number | null
          music_name: string | null
          post_type: string | null
          saves_count: number | null
          shares_count: number | null
          storage_path: string | null
          thumbnail_url: string | null
          title: string | null
          user_id: string | null
          video_url: string | null
          views_count: number | null
        }
        ComputedFields: never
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
      profiles_public: {
        Row: {
          avatar_url: string | null
          bio: string | null
          boost_expires_at: string | null
          created_at: string | null
          display_name: string | null
          featured_until: string | null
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
          boost_expires_at?: never
          created_at?: string | null
          display_name?: string | null
          featured_until?: never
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
          boost_expires_at?: never
          created_at?: string | null
          display_name?: string | null
          featured_until?: never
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
      activate_referral_if_eligible: {
        Args: { p_referral_id: string }
        Returns: undefined
      }
      admin_broadcast_notification: {
        Args: { p_body: string; p_title: string }
        Returns: number
      }
      admin_dashboard_totals: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_revenue_totals: { Args: Record<PropertyKey, never>; Returns: Json }
      award_engagement_coins: {
        Args: { p_action: string; p_video_id: string }
        Returns: number
      }
      browse_social_videos: {
        Args: {
          p_following?: boolean
          p_limit?: number
          p_offset?: number
          p_owner?: string
          p_query?: string
        }
        Returns: {
          category: string
          comments_count: number
          created_at: string
          description: string
          featured_until: string
          hashtags: string[]
          id: string
          likes_count: number
          music_name: string
          post_type: string
          saves_count: number
          shares_count: number
          storage_path: string
          title: string
          user_id: string
          video_url: string
          views_count: number
        }[]
      }
      browse_thumbnail_posts: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_owner?: string
          p_query?: string
          p_saved?: boolean
        }
        Returns: {
          boost_expires_at: string | null
          category: string | null
          comments_count: number | null
          created_at: string | null
          description: string | null
          featured_until: string | null
          hashtags: string[] | null
          id: string | null
          likes_count: number | null
          music_name: string | null
          post_type: string | null
          saves_count: number | null
          shares_count: number | null
          storage_path: string | null
          thumbnail_url: string | null
          title: string | null
          user_id: string | null
          video_url: string | null
          views_count: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "discovery_videos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      buy_boost: {
        Args: { p_hours: number; p_kind: string; p_video_id?: string }
        Returns: string
      }
      cancel_boost: { Args: { p_id: string }; Returns: boolean }
      cancel_chat_attachment: {
        Args: { p_id: string; p_recipient: string; p_sender: string }
        Returns: boolean
      }
      claim_daily_streak: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_referral: {
        Args: { p_code: string; p_device_id: string }
        Returns: string
      }
      comment_like_totals: {
        Args: { p_ids: string[] }
        Returns: {
          comment_id: string
          liked: boolean
          total: number
        }[]
      }
      credit_verified_ad_reward: {
        Args: { p_transaction_id: string; p_user_id: string }
        Returns: number
      }
      credit_verified_ad_view: {
        Args: {
          p_ad_format?: string
          p_completed: boolean
          p_creator_id: string
          p_provider_verified: boolean
          p_transaction_id: string
          p_video_id: string
          p_viewer_id: string
          p_watch_seconds: number
        }
        Returns: number
      }
      delete_chat: { Args: { p_peer: string }; Returns: number }
      delete_chat_message: { Args: { p_id: string }; Returns: boolean }
      delete_chat_message_for_everyone: {
        Args: { p_id: string }
        Returns: boolean
      }
      earning_unlocked: { Args: { p_user_id: string }; Returns: boolean }
      finish_chat_attachment: {
        Args: {
          p_duration: number
          p_id: string
          p_kind: string
          p_recipient: string
          p_sender: string
          p_url: string
        }
        Returns: {
          content: string
          created_at: string
          deleted_for_everyone_at: string | null
          delivered_at: string | null
          hidden_by_recipient: boolean
          hidden_by_sender: boolean
          id: string
          image_path: string | null
          media_duration: number | null
          media_request_id: string | null
          media_url: string | null
          message_type: string
          read_at: string | null
          recipient_id: string
          sender_id: string
          sticker_id: string | null
          sticker_url: string | null
          thumbnail_url: string | null
          voice_duration: number | null
          voice_listened_at: string | null
          voice_request_id: string | null
          voice_url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_chat_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          content: string
          created_at: string
          delivered_at: string
          has_photo: boolean
          peer_id: string
          read_at: string
          sender_id: string
          unread: number
        }[]
      }
      get_earning_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      get_post_allowances: {
        Args: Record<PropertyKey, never>
        Returns: {
          post_type: string
          remaining: number
        }[]
      }
      get_post_earnings: { Args: Record<PropertyKey, never>; Returns: Json }
      get_single_post_earning: { Args: { p_video_id: string }; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_blocked_by: { Args: { p_owner: string }; Returns: boolean }
      is_blocked_from_video: { Args: { p_video: string }; Returns: boolean }
      mark_chat_read: { Args: { p_peer: string }; Returns: number }
      mark_messages_delivered: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      mark_voice_listened: { Args: { p_id: string }; Returns: boolean }
      own_sticker_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      record_referral_video_watch: {
        Args: { p_video_id: string }
        Returns: number
      }
      record_video_share: { Args: { p_video_id: string }; Returns: number }
      record_video_view: { Args: { p_video_id: string }; Returns: number }
      request_cash_withdrawal: {
        Args: {
          p_account_number: string
          p_account_title: string
          p_method: string
          p_usd_amount: number
        }
        Returns: string
      }
      reserve_sticker: {
        Args: { p_hash: string; p_url: string; p_user: string }
        Returns: Json
      }
      review_cash_withdrawal: {
        Args: { p_decision: string; p_id: string; p_reason?: string }
        Returns: boolean
      }
      search_social_videos: {
        Args: { p_limit?: number; p_offset?: number; p_query?: string }
        Returns: {
          category: string
          comments_count: number
          created_at: string
          description: string
          featured_until: string
          hashtags: string[]
          id: string
          likes_count: number
          music_name: string
          post_type: string
          saves_count: number
          shares_count: number
          storage_path: string
          title: string
          user_id: string
          video_url: string
          views_count: number
        }[]
      }
      touch_chat_presence: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      touch_user_activity: { Args: { p_device_id: string }; Returns: undefined }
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
