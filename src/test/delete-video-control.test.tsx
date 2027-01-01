import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DeleteVideo } from '@/components/DeleteVideo';
const mocks = vi.hoisted(() => ({ me: 'me', remove: vi.fn(), cache: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/app-context', () => ({ useApp: () => ({ user: { id: mocks.me }, refreshProfile: mocks.refresh }) }));
vi.mock('@/lib/video-delete-client', () => ({ deleteMyVideo: mocks.remove }));
vi.mock('@/lib/feed-session', () => ({ removeFeedVideo: mocks.cache }));
vi.mock('@/components/ui/dropdown-menu', () => ({ DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>, DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <>{children}</>, DropdownMenuItem: ({ onSelect, children }: { onSelect: () => void; children: React.ReactNode }) => <button onClick={onSelect}>{children}</button> }));
function show(ownerId = 'me') { render(<QueryClientProvider client={new QueryClient()}><DeleteVideo id="clip" ownerId={ownerId} /></QueryClientProvider>); }
beforeEach(() => { vi.clearAllMocks(); mocks.me = 'me'; mocks.remove.mockResolvedValue(undefined); });
afterEach(cleanup);
it('offers deletion only on the signed-in owner’s videos', () => { show('other'); expect(screen.queryByRole('button', { name: 'Video options' })).not.toBeInTheDocument(); expect(mocks.remove).not.toHaveBeenCalled(); });
it('does not remove a video when confirmation is canceled', async () => { show(); fireEvent.click(screen.getByRole('button', { name: 'Delete' })); await screen.findByRole('alertdialog', { name: 'Delete this video?' }); fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); expect(mocks.remove).not.toHaveBeenCalled(); expect(mocks.cache).not.toHaveBeenCalled(); });
it('keeps cached videos on failure and removes them only when retry succeeds', async () => {
  mocks.remove.mockRejectedValueOnce(new Error('Temporary Bunny failure'));
  show(); fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete this video?' });
  fireEvent.click(Array.from(dialog.querySelectorAll('button')).find(b => b.textContent === 'Delete')!);
  expect(await screen.findByRole('alert')).toHaveTextContent('Temporary Bunny failure'); expect(mocks.cache).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' })); await waitFor(() => expect(mocks.cache).toHaveBeenCalledWith('clip')); expect(mocks.remove).toHaveBeenCalledTimes(2);
});
