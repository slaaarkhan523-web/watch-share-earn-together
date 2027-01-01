// @vitest-environment node
import {beforeEach,expect,it,vi} from 'vitest';
import {Route} from '@/routes/api/public/thumbnail';
const m=vi.hoisted(()=>({signed:true,owner:true,put:vi.fn()}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({auth:{getUser:async()=>({data:{user:m.signed?{id:'owner'}:null},error:null})}})}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:m.owner?{user_id:'owner'}:null})};return q;}}}));
vi.mock('@/lib/bunny-storage.server',()=>({bunnyStorageReady:()=>true,putBunnyPhoto:m.put,photoCdnUrl:(path:string)=>`https://sidoo-pictures.b-cdn.net/${path}`}));
const h=Route.options.server?.handlers;if(!h||typeof h==='function'||typeof h.POST!=='function')throw new Error('Missing thumbnail handler');const post=h.POST;const id='123e4567-e89b-42d3-a456-426614174000';
async function send(bytes=new Uint8Array([255,216,255,1]),token=true){return await post({request:new Request(`https://example.test/api/public/thumbnail?id=${id}&kind=post`,{method:'POST',headers:{...(token?{authorization:'Bearer test'}:{}),'content-type':'image/jpeg'},body:bytes.buffer as ArrayBuffer})}as never)as Response;}
beforeEach(()=>{vi.clearAllMocks();m.signed=true;m.owner=true;m.put.mockResolvedValue({ok:true});});
it('only the verified upload owner saves a Bunny thumbnail',async()=>{const res=await send();expect(res.status).toBe(200);expect(await res.json()).toEqual({url:`https://sidoo-pictures.b-cdn.net/thumbnails/owner/${id}.jpg`});expect(m.put).toHaveBeenCalledWith(`thumbnails/owner/${id}.jpg`,expect.any(ArrayBuffer));});
it('rejects unsigned requests and another account’s ticket',async()=>{expect((await send(undefined,false)).status).toBe(401);m.owner=false;expect((await send()).status).toBe(403);expect(m.put).not.toHaveBeenCalled();});
it('rejects non-image or oversized thumbnails before Bunny',async()=>{expect((await send(new Uint8Array([1,2,3]))).status).toBe(400);expect((await send(new Uint8Array(200001))).status).toBe(413);expect(m.put).not.toHaveBeenCalled();});
it('shows Bunny status and response on failure',async()=>{m.put.mockResolvedValue({ok:false,status:401,body:'Unauthorized'});const res=await send();expect(res.status).toBe(502);expect(await res.json()).toEqual({error:'Thumbnail upload failed (HTTP 401): Unauthorized. Tap Retry.'});});
