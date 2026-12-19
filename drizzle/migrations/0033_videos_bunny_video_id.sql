ALTER TABLE public.videos ADD COLUMN bunny_video_id text;
CREATE UNIQUE INDEX videos_bunny_video_id_key ON public.videos (bunny_video_id) WHERE bunny_video_id IS NOT NULL;