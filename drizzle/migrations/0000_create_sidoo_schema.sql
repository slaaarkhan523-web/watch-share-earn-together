-- 1. Roles enum & table
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

CREATE POLICY "Users can view own roles"
ON public.user_roles FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 2. Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  bio TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en',
  coins_balance INTEGER NOT NULL DEFAULT 0,
  total_earned_coins INTEGER NOT NULL DEFAULT 0,
  followers_count INTEGER NOT NULL DEFAULT 0,
  following_count INTEGER NOT NULL DEFAULT 0,
  total_views INTEGER NOT NULL DEFAULT 0,
  total_likes INTEGER NOT NULL DEFAULT 0,
  is_creator_unlocked BOOLEAN NOT NULL DEFAULT false,
  creator_status TEXT NOT NULL DEFAULT 'none',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  is_banned BOOLEAN NOT NULL DEFAULT false,
  violations_last_30_days INTEGER NOT NULL DEFAULT 0,
  referral_code TEXT UNIQUE,
  referred_by UUID,
  checkin_streak INTEGER NOT NULL DEFAULT 0,
  last_checkin_date DATE,
  daily_watch_coins INTEGER NOT NULL DEFAULT 0,
  daily_videos_watched INTEGER NOT NULL DEFAULT 0,
  daily_likes_count INTEGER NOT NULL DEFAULT 0,
  daily_comments_count INTEGER NOT NULL DEFAULT 0,
  daily_reset_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone"
ON public.profiles FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT TO authenticated
WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY "Users and admins can update profiles"
ON public.profiles FOR UPDATE TO authenticated
USING (id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')))
WITH CHECK (id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_username TEXT;
  final_username TEXT;
  ref_code TEXT;
BEGIN
  base_username := LOWER(REGEXP_REPLACE(COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(COALESCE(NEW.email, 'user'), '@', 1)), '[^a-z0-9_]', '', 'g'));
  IF LENGTH(base_username) < 3 THEN
    base_username := 'sidoo_' || SUBSTR(NEW.id::TEXT, 1, 6);
  END IF;
  final_username := base_username || '_' || SUBSTR(MD5(NEW.id::TEXT), 1, 4);
  ref_code := UPPER(SUBSTR(MD5(NEW.id::TEXT || now()::TEXT), 1, 8));

  INSERT INTO public.profiles (id, username, display_name, avatar_url, referral_code)
  VALUES (
    NEW.id,
    final_username,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', base_username),
    NEW.raw_user_meta_data->>'avatar_url',
    ref_code
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Videos table
CREATE TABLE public.videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  hashtags TEXT[] NOT NULL DEFAULT '{}',
  category TEXT NOT NULL DEFAULT 'Entertainment',
  music_name TEXT NOT NULL DEFAULT 'Original Sound',
  video_url TEXT NOT NULL,
  storage_path TEXT,
  thumbnail_url TEXT,
  views_count INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  shares_count INTEGER NOT NULL DEFAULT 0,
  saves_count INTEGER NOT NULL DEFAULT 0,
  is_removed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX videos_user_id_idx ON public.videos (user_id, created_at DESC);
CREATE INDEX videos_created_at_idx ON public.videos (created_at DESC);

GRANT SELECT ON public.videos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated;
GRANT ALL ON public.videos TO service_role;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active videos are viewable by everyone"
ON public.videos FOR SELECT TO anon, authenticated
USING (is_removed = false OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Authenticated users can upload videos"
ON public.videos FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Owners and admins can update videos"
ON public.videos FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')))
WITH CHECK (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Owners and admins can delete videos"
ON public.videos FOR DELETE TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 4. Video likes
CREATE TABLE public.video_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (video_id, user_id)
);

CREATE INDEX video_likes_user_id_idx ON public.video_likes (user_id);

GRANT SELECT ON public.video_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.video_likes TO authenticated;
GRANT ALL ON public.video_likes TO service_role;
ALTER TABLE public.video_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Likes are viewable by everyone"
ON public.video_likes FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Users can like videos"
ON public.video_likes FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can unlike videos"
ON public.video_likes FOR DELETE TO authenticated
USING (user_id = (SELECT auth.uid()));

-- 5. Video saves
CREATE TABLE public.video_saves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (video_id, user_id)
);

CREATE INDEX video_saves_user_id_idx ON public.video_saves (user_id);

GRANT SELECT, INSERT, DELETE ON public.video_saves TO authenticated;
GRANT ALL ON public.video_saves TO service_role;
ALTER TABLE public.video_saves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own saves"
ON public.video_saves FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can save videos"
ON public.video_saves FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can unsave videos"
ON public.video_saves FOR DELETE TO authenticated
USING (user_id = (SELECT auth.uid()));

-- 6. Video comments
CREATE TABLE public.video_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX video_comments_video_id_idx ON public.video_comments (video_id, created_at DESC);

GRANT SELECT ON public.video_comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.video_comments TO authenticated;
GRANT ALL ON public.video_comments TO service_role;
ALTER TABLE public.video_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Comments are viewable by everyone"
ON public.video_comments FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Users can post comments"
ON public.video_comments FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users and admins can delete comments"
ON public.video_comments FOR DELETE TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 7. Video reports
CREATE TABLE public.video_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.video_reports TO authenticated;
GRANT ALL ON public.video_reports TO service_role;
ALTER TABLE public.video_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can report videos"
ON public.video_reports FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users and admins can view reports"
ON public.video_reports FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 8. Follows
CREATE TABLE public.follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (follower_id, following_id)
);

CREATE INDEX follows_follower_id_idx ON public.follows (follower_id);
CREATE INDEX follows_following_id_idx ON public.follows (following_id);

GRANT SELECT ON public.follows TO anon;
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;
GRANT ALL ON public.follows TO service_role;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Follows are viewable by everyone"
ON public.follows FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Users can follow others"
ON public.follows FOR INSERT TO authenticated
WITH CHECK (follower_id = (SELECT auth.uid()));

CREATE POLICY "Users can unfollow others"
ON public.follows FOR DELETE TO authenticated
USING (follower_id = (SELECT auth.uid()));

-- 9. Coin transactions
CREATE TABLE public.coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX coin_transactions_user_id_idx ON public.coin_transactions (user_id, created_at DESC);

GRANT SELECT, INSERT ON public.coin_transactions TO authenticated;
GRANT ALL ON public.coin_transactions TO service_role;
ALTER TABLE public.coin_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and admins can view coin transactions"
ON public.coin_transactions FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Users and admins can insert coin transactions"
ON public.coin_transactions FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 10. Creator applications
CREATE TABLE public.creator_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'under_review',
  followers_snapshot INTEGER NOT NULL DEFAULT 0,
  views_snapshot INTEGER NOT NULL DEFAULT 0,
  likes_snapshot INTEGER NOT NULL DEFAULT 0,
  videos_snapshot INTEGER NOT NULL DEFAULT 0,
  admin_note TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX creator_applications_user_id_idx ON public.creator_applications (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.creator_applications TO authenticated;
GRANT ALL ON public.creator_applications TO service_role;
ALTER TABLE public.creator_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and admins can view creator applications"
ON public.creator_applications FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Users can submit creator applications"
ON public.creator_applications FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Admins can update creator applications"
ON public.creator_applications FOR UPDATE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 11. Withdraw requests
CREATE TABLE public.withdraw_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  coins_amount INTEGER NOT NULL,
  pkr_amount NUMERIC(12,2) NOT NULL,
  method TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting_approval',
  rejection_reason TEXT,
  approved_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX withdraw_requests_user_id_idx ON public.withdraw_requests (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.withdraw_requests TO authenticated;
GRANT ALL ON public.withdraw_requests TO service_role;
ALTER TABLE public.withdraw_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and admins can view withdraw requests"
ON public.withdraw_requests FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Users can create withdraw requests"
ON public.withdraw_requests FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Admins can update withdraw requests"
ON public.withdraw_requests FOR UPDATE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 12. Notifications
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_id_idx ON public.notifications (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notifications"
ON public.notifications FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users and admins can create notifications"
ON public.notifications FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Users can mark own notifications read"
ON public.notifications FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()));

-- 13. App settings (Admin config & AdMob IDs)
CREATE TABLE public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  coins_per_1000_pkr NUMERIC(10,2) NOT NULL DEFAULT 100,
  auto_withdraw_enabled BOOLEAN NOT NULL DEFAULT false,
  admob_banner_id TEXT NOT NULL DEFAULT 'ca-app-pub-3940256099942544/6300978111',
  admob_interstitial_id TEXT NOT NULL DEFAULT 'ca-app-pub-3940256099942544/1033173712',
  admob_rewarded_id TEXT NOT NULL DEFAULT 'ca-app-pub-3940256099942544/5224354917',
  admob_native_id TEXT NOT NULL DEFAULT 'ca-app-pub-3940256099942544/2247696110',
  admob_total_revenue_usd NUMERIC(12,2) NOT NULL DEFAULT 142.80,
  admob_daily_revenue_usd NUMERIC(12,2) NOT NULL DEFAULT 18.45,
  admob_impressions INTEGER NOT NULL DEFAULT 48290,
  admob_clicks INTEGER NOT NULL DEFAULT 1940,
  admob_ecpm NUMERIC(8,2) NOT NULL DEFAULT 2.96,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.app_settings TO anon, authenticated;
GRANT UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can read app settings"
ON public.app_settings FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admins can update app settings"
ON public.app_settings FOR UPDATE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

INSERT INTO public.app_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 14. Storage policies for "videos" bucket
CREATE POLICY "Authenticated users can upload videos to bucket"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'videos' AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT);

CREATE POLICY "Authenticated users can read videos from bucket"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'videos');

CREATE POLICY "Users can delete own videos from bucket"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'videos' AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT);
