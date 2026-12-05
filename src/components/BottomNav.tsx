import { Link, useRouterState } from "@tanstack/react-router";
import { Home, MessageCircle, Plus, Search, User, Wallet } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { t } from "@/lib/i18n";

export function BottomNav() {
  const { language } = useApp();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const navItem = (to: string, label: string, Icon: typeof Home) => {
    const active = pathname === to;
    return (
      <Link
        to={to}
        className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors ${
          active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Icon className={`h-5 w-5 ${active ? "text-primary" : ""}`} />
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2">
        {navItem("/", t(language, "home"), Home)}
        {navItem("/search", t(language, "search"), Search)}
        <Link to="/upload" aria-label={t(language, "upload")} className="flex flex-1 items-center justify-center">
          <span className="bg-sidoo-gradient flex h-10 w-14 items-center justify-center rounded-xl text-primary-foreground shadow-lg transition-transform active:scale-95">
            <Plus className="h-6 w-6 stroke-[2.5]" />
          </span>
        </Link>
        {navItem("/wallet", t(language, "wallet"), Wallet)}
        {navItem("/chats", "Chats", MessageCircle)}
        {navItem("/profile", t(language, "profile"), User)}
      </div>
    </nav>
  );
}