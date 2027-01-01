import { useState } from 'react';
import { MoreHorizontal, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useApp } from '@/lib/app-context';
import { removeFeedVideo } from '@/lib/feed-session';
import { deleteMyVideo } from '@/lib/video-delete-client';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
export function DeleteVideo({ id, ownerId, onDeleted }: { id: string; ownerId: string; onDeleted?: () => void }) {
  const { user, refreshProfile } = useApp();
  const client = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (user?.id !== ownerId) return null;
  const remove = async () => {
    if (busy) return;
    setConfirming(false); setBusy(true); setError('');
    try {
      await deleteMyVideo(id);
      removeFeedVideo(id);
      window.dispatchEvent(new CustomEvent('sidoo-video-deleted', { detail: id }));
      onDeleted?.();
      void client.invalidateQueries({ queryKey: ['user-profile'] });
      void client.invalidateQueries({ queryKey: ['social-search'] });
      void refreshProfile();
      toast.success('Video deleted');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Video could not be deleted. Please retry.'); }
    finally { setBusy(false); }
  };
  return <div>
    <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Video options" disabled={busy}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem className="text-destructive" onSelect={() => setConfirming(true)}><Trash2 />Delete</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    {busy && <p className="text-xs">Deleting…</p>}
    {error && <div role="alert" className="max-w-48 rounded-lg bg-card p-2 text-xs text-destructive">{error}<Button size="sm" variant="outline" onClick={() => void remove()}>Retry</Button></div>}
    <ConfirmDelete open={confirming} title="Delete this video?" body="This removes your video, likes and comments permanently." onCancel={() => setConfirming(false)} onConfirm={() => void remove()} />
  </div>;
}
