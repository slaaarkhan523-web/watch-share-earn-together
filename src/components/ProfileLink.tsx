import type { ReactNode } from 'react';
import { Link, useRouter } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { Button } from '@/components/ui/button';
export function ProfileLink({ userId, name, children, className }: { userId: string; name: string; children: ReactNode; className?: string }) {
  const { user } = useApp();
  return userId === user?.id ? <Link to="/profile" className={className} aria-label={`Open ${name}'s profile`}>{children}</Link> : <Link to="/user/$userId" params={{ userId }} className={className} aria-label={`Open ${name}'s profile`}>{children}</Link>;
}
export function SocialBack() {
  const router = useRouter();
  return <Button size="icon" variant="secondary" aria-label="Back" onClick={() => { if (router.history.canGoBack()) router.history.back(); else void router.navigate({ to: '/' }); }}><ArrowLeft className="h-4 w-4" /></Button>;
}
