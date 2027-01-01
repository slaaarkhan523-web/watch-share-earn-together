import {cleanup,render,screen,waitFor,fireEvent} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {MediaViewer} from '@/components/MediaViewer';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('updates the video source when a grid post finishes loading',async()=>{
 const close=vi.fn();
 const {rerender}=render(<MediaViewer items={[{id:'p',kind:'text',text:'Loading post…'}]} initialId="p" onClose={close}/>);
 expect(screen.getByText('Loading post…')).toBeInTheDocument();
 rerender(<MediaViewer items={[{id:'p',kind:'video',url:'https://example.test/clip.mp4'}]} initialId="p" onClose={close}/>);
 await waitFor(()=>expect(screen.getByTestId('feed-video')).toHaveAttribute('src','https://example.test/clip.mp4'));
 const video=screen.getByTestId('feed-video') as HTMLVideoElement;
 expect(video.muted).toBe(false);
 expect(screen.queryByRole('button',{name:'Play video'})).not.toBeInTheDocument();
 expect(screen.queryByTestId('video-pause-indicator')).not.toBeInTheDocument();
});
it('missing or failed media shows Retry instead of a blank viewer',async()=>{
 render(<MediaViewer items={[{id:'p',kind:'photo',url:'https://example.test/photo.jpg'}]} initialId="p" onClose={()=>{}}/>);
 fireEvent.error(screen.getByRole('img',{name:'Full screen photo'}));
 expect(screen.getByRole('alert')).toHaveTextContent('This photo could not load.');
 fireEvent.click(screen.getByRole('button',{name:'Retry'}));
 expect(screen.getByRole('img',{name:'Full screen photo'})).toBeInTheDocument();
});
