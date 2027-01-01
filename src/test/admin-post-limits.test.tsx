import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {afterEach,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({get:vi.fn().mockResolvedValue({text_limit:1,photo_limit:1,video_limit:1}),save:vi.fn().mockResolvedValue({ok:true})}));
vi.mock('@/lib/admin.functions',()=>({getPostLimits:m.get,savePostLimits:m.save}));
vi.mock('@tanstack/react-start',async()=>{const actual=await vi.importActual<typeof import('@tanstack/react-start')>('@tanstack/react-start');return {...actual,useServerFn:(fn:unknown)=>fn};});
import {PostLimits} from '@/components/admin/AdminPanel';
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('loads three independent defaults and saves all three together, including zero',async()=>{
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 render(<QueryClientProvider client={client}><PostLimits/></QueryClientProvider>);
 const text=await screen.findByLabelText('Daily Text Post Limit');
 expect(text).toHaveValue(1);expect(screen.getByLabelText('Daily Photo Post Limit')).toHaveValue(1);expect(screen.getByLabelText('Daily Video Post Limit')).toHaveValue(1);
 fireEvent.change(text,{target:{value:'3'}});fireEvent.change(screen.getByLabelText('Daily Photo Post Limit'),{target:{value:'2'}});fireEvent.change(screen.getByLabelText('Daily Video Post Limit'),{target:{value:'0'}});
 fireEvent.click(screen.getByRole('button',{name:'Save post limits'}));
 await waitFor(()=>expect(m.save).toHaveBeenCalledWith({data:{text_limit:3,photo_limit:2,video_limit:0}}));
});
