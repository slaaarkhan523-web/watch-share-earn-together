import { supabase } from '@/integrations/supabase/client';
export type PostKind = 'text' | 'photo' | 'video';
export const postLimitMessage = (kind: PostKind) => `You have used today's ${kind} post. You can post again tomorrow.`;
export function pakistanPostDay(date: Date): string { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
export const remainingPosts = (limit: number, used: number) => Math.max(0, limit - used);
export async function getPostAllowances() {
  const { data, error } = await supabase.rpc('get_post_allowances');
  if (error) throw new Error('Today’s remaining posts could not load. Please retry.');
  return data ?? [];
}
