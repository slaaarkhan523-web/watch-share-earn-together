import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {afterEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/lib/app-context',()=>({useApp:()=>({user:{id:'me'}})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:mocks.rpc}}));
vi.mock('@/components/VideoGrid',()=>({VideoGrid:({videos}:{videos:Array<{id:string}>})=><div>{videos.map(v=><p key={v.id}>{v.id}</p>)}</div>}));
import {PostBrowser} from '@/components/PostBrowser';
vi.stubGlobal('IntersectionObserver',class{observe(){}disconnect(){}});
afterEach(()=>{cleanup();vi.clearAllMocks();});
function show(saved:boolean){const client=new QueryClient({defaultOptions:{queries:{retry:false}}});render(<QueryClientProvider client={client}><PostBrowser saved={saved}/></QueryClientProvider>);}
it('Saved shows 15, then 15, then remaining posts; More disappears at the end',async()=>{
 const posts=Array.from({length:32},(_,i)=>({id:`post-${i+1}`,title:'Post',views_count:0}));mocks.rpc.mockImplementation(async(_name:string,args:{p_offset:number;p_limit:number})=>({data:posts.slice(args.p_offset,args.p_offset+args.p_limit),error:null}));
 show(true);await screen.findByText('post-15');expect(screen.queryByText('post-16')).not.toBeInTheDocument();fireEvent.click(await screen.findByRole('button',{name:'More'}));await screen.findByText('post-30');expect(screen.queryByText('post-31')).not.toBeInTheDocument();fireEvent.click(await screen.findByRole('button',{name:'More'}));await screen.findByText('post-32');await waitFor(()=>expect(screen.queryByRole('button',{name:'More'})).not.toBeInTheDocument());
});
it('Trending never offers a More button',async()=>{mocks.rpc.mockResolvedValue({data:[{id:'Trending post',title:'Post',views_count:0}],error:null});show(false);await screen.findByText('Trending post');expect(screen.queryByRole('button',{name:'More'})).not.toBeInTheDocument();});
