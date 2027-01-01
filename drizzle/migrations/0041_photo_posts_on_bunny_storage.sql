ALTER TABLE public.videos DROP CONSTRAINT IF EXISTS videos_photo_file_required;
ALTER TABLE public.videos DROP CONSTRAINT IF EXISTS videos_social_content_check;
ALTER TABLE public.videos ADD CONSTRAINT videos_social_content_check CHECK (
  post_type = 'video'
  OR (post_type = 'text' AND length(btrim(title)) BETWEEN 1 AND 2000 AND video_url = '' AND storage_path IS NULL AND bunny_video_id IS NULL)
  OR (post_type = 'photo' AND bunny_video_id IS NULL AND (
        -- Photos published before the move to Bunny Storage.
        (video_url = '' AND storage_path IS NOT NULL AND storage_path LIKE (user_id::text || '/%') AND storage_path ~* '\.(jpg|jpeg|png|webp)$')
        -- New photos: the full Bunny CDN link, inside the owner's own folder.
     OR (storage_path IS NULL AND video_url ~ ('^https://sidoo-pictures\.b-cdn\.net/users/' || user_id::text || '/[0-9]+\.jpg$'))
  ))
);