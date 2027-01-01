import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({get:vi.fn()}));
vi.mock('@/lib/post-limits',()=>({getPostAllowances:m.get,postLimitMessage:(kind:string)=>`You have used today's ${kind} post. You can post again tomorrow.`}));
vi.mock('@/lib/app-context',()=>({useApp:()=>({user:{id:'sample'},profile:{id:'sample'},setAuthModalOpen:vi.fn()})}));
vi.mock('@/lib/upload-job',()=>({useUploadJob:()=>({phase:'idle',progress:0}),uploadBusy:()=>false,startUploadJob:vi.fn(),retryUploadJob:vi.fn()}));
vi.mock('@/lib/video-upload',()=>({readVideoSeconds:async()=>15}));
vi.mock('@/components/BottomNav',()=>({BottomNav:()=>null}));
vi.mock('@/components/AuthModal',()=>({AuthModal:()=>null}));
vi.mock('@/components/VideoFeed',()=>({resetFeedCache:vi.fn()}));
vi.mock('@tanstack/react-router',async()=>{const actual=await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');return {...actual,useNavigate:()=>vi.fn()};});
import {Route} from '@/routes/upload';
const Page=Route.options.component;if(!Page)throw new Error('Missing upload screen');
const allowances=(video:number)=>[{post_type:'text',remaining:1},{post_type:'photo',remaining:1},{post_type:'video',remaining:video}];
beforeEach(()=>{m.get.mockReset();});afterEach(()=>cleanup());
function show(){const Component=Page;if(!Component)throw new Error('Missing upload screen');render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><Component/></QueryClientProvider>);}
it('rechecks an increased admin allowance before allowing a video editor',async()=>{
 m.get.mockResolvedValueOnce(allowances(0)).mockResolvedValue(allowances(1));show();
 await screen.findByText('video 0 left');
 fireEvent.click(screen.getByRole('button',{name:/^Upload$/}));
 fireEvent.change(screen.getByLabelText('Choose video'),{target:{files:[new File(['video'],'sample.mp4',{type:'video/mp4'})]}});
 expect(await screen.findByLabelText('Title')).toBeInTheDocument();expect(m.get).toHaveBeenCalledTimes(2);
});
it('exhausted video stays closed while the text editor still opens',async()=>{
 m.get.mockResolvedValue(allowances(0));show();await screen.findByText('video 0 left');
 fireEvent.click(screen.getByRole('button',{name:/^Upload$/}));
 fireEvent.change(screen.getByLabelText('Choose video'),{target:{files:[new File(['video'],'sample.mp4',{type:'video/mp4'})]}});
 expect(await screen.findByRole('alert')).toHaveTextContent("You have used today's video post");
 fireEvent.click(screen.getByRole('button',{name:/^Text$/}));
 expect(await screen.findByLabelText('Write your post')).toBeInTheDocument();
});
