import { describe,expect,it,vi } from 'vitest';
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
import { pakistanPostDay,remainingPosts,postLimitMessage } from '@/lib/post-limits';
describe('separate Pakistan-day post allowances',()=>{
  it('resets at Pakistan midnight, not UTC midnight',()=>{
    expect(pakistanPostDay(new Date('2027-01-01T18:59:59Z'))).toBe('2027-01-01');
    expect(pakistanPostDay(new Date('2027-01-01T19:00:00Z'))).toBe('2027-01-02');
  });
  it('keeps each type independent',()=>{
    expect(['text','photo','video'].map((_,i)=>remainingPosts(1,[0,0,1][i]??0))).toEqual([1,1,0]);
  });
  it('zero closes a type and decreasing a limit never yields negative remaining',()=>{
    expect(remainingPosts(0,0)).toBe(0);expect(remainingPosts(1,3)).toBe(0);expect(remainingPosts(4,3)).toBe(1);
  });
  it('names only the exhausted type in its error',()=>{
    expect(postLimitMessage('video')).toBe("You have used today's video post. You can post again tomorrow.");
  });
});
