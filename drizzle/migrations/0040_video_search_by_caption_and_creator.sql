CREATE OR REPLACE FUNCTION public.search_social_videos(p_query text DEFAULT '',p_offset integer DEFAULT 0,p_limit integer DEFAULT 30)
RETURNS TABLE(id uuid,user_id uuid,title text,description text,hashtags text[],category text,music_name text,video_url text,storage_path text,views_count integer,likes_count integer,comments_count integer,shares_count integer,saves_count integer,created_at timestamptz,featured_until timestamptz,post_type text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT v.id,v.user_id,v.title,v.description,v.hashtags,v.category,v.music_name,v.video_url,v.storage_path,v.views_count,v.likes_count,v.comments_count,v.shares_count,v.saves_count,v.created_at,v.featured_until,v.post_type FROM public.discovery_videos v
 WHERE v.post_type='video' AND (trim(coalesce(p_query,''))='' OR v.title ILIKE '%'||trim(p_query)||'%' OR v.description ILIKE '%'||trim(p_query)||'%' OR EXISTS(SELECT 1 FROM unnest(v.hashtags) h WHERE h ILIKE '%'||trim(p_query)||'%') OR EXISTS(SELECT 1 FROM public.profiles_public p WHERE p.id=v.user_id AND (p.display_name ILIKE '%'||trim(p_query)||'%' OR p.username ILIKE '%'||trim(p_query)||'%')))
 ORDER BY v.created_at DESC,v.id DESC LIMIT greatest(1,least(p_limit,50)) OFFSET greatest(0,p_offset);
$$;
REVOKE ALL ON FUNCTION public.search_social_videos(text,integer,integer) FROM public;
GRANT EXECUTE ON FUNCTION public.search_social_videos(text,integer,integer) TO anon,authenticated,service_role;