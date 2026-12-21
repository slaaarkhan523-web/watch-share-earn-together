DROP POLICY IF EXISTS "Users and admins can delete comments" ON public.video_comments;

CREATE POLICY "Authors, video owners and admins can delete comments"
ON public.video_comments FOR DELETE TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR EXISTS (SELECT 1 FROM public.videos v WHERE v.id = video_comments.video_id AND v.user_id = (SELECT auth.uid()))
  OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
);

ALTER PUBLICATION supabase_realtime ADD TABLE public.video_comments;