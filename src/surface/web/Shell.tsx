import { useEffect, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useApp } from "@/lib/app-context";
import { getAdminAccess } from "@/lib/admin.functions";
import { isAnyAdmin } from "@/lib/admin-rules";
import { AuthModal } from "@/components/AuthModal";
import { Button } from "@/components/ui/button";

const navClass = "rounded-lg px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground";
const navActive = { className: "bg-secondary text-foreground" };

/** Website frame: Earning Dashboard, Coins, Earning Rules and (for the team only) the Admin Panel. */
export function SurfaceShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, profile, appSettings, signOut, setAuthModalOpen } = useApp();
  const client = useQueryClient();
  const accessFn = useServerFn(getAdminAccess);
  const access = useQuery({ queryKey: ["admin", "access", user?.id], queryFn: () => accessFn(), enabled: Boolean(user), retry: false });

  // Live profile or settings changes refresh every earning figure on screen.
  useEffect(() => {
    void client.invalidateQueries({ queryKey: ["earning-overview"] });
    void client.invalidateQueries({ queryKey: ["post-earnings"] });
    void client.invalidateQueries({ queryKey: ["own-post"] });
  }, [profile, appSettings, client]);

  // The admin console and password reset keep their own full-screen layout.
  // The public store links show only their own text, without the website menu.
  if (pathname.startsWith("/admin") || pathname === "/reset-password" || pathname === "/privacy" || pathname === "/delete-account") return <>{children}</>;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link to="/" className="flex min-w-0 items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold text-foreground">Sidoo</span>
            <span className="truncate text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Creator Earnings</span>
          </Link>
          <div className="ml-auto shrink-0">
            {user ? (
              <Button size="sm" variant="secondary" onClick={() => void signOut()}>Sign Out</Button>
            ) : (
              <Button size="sm" className="bg-sidoo-gradient text-primary-foreground" onClick={() => setAuthModalOpen(true)}>Sign In</Button>
            )}
          </div>
          <nav aria-label="Main" className="flex w-full flex-wrap gap-1">
            <Link to="/" className={navClass} activeOptions={{ exact: true }} activeProps={navActive}>Earning Dashboard</Link>
            <Link to="/coins" className={navClass} activeProps={navActive}>Coins</Link>
            <Link to="/rules" className={navClass} activeProps={navActive}>Earning Rules</Link>
            {access.data && isAnyAdmin(access.data) && <Link to="/admin" className={navClass}>Admin Panel</Link>}
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap gap-x-4 gap-y-1 px-4 py-4 text-xs text-muted-foreground">
          <span>Sidoo</span>
          <Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link>
          <Link to="/terms" className="hover:text-foreground">Terms of Service</Link>
        </div>
      </footer>
      <AuthModal />
    </div>
  );
}
