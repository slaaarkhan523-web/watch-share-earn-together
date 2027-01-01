import { UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useAvatarUrl } from "@/components/AvatarPhoto";

export function ChatAvatar({ name, url, online }: { name: string; url: string | null; online?: boolean }) {
  const [broken, setBroken] = useState(false);
  const photoUrl = useAvatarUrl(url);
  useEffect(() => setBroken(false), [url]);
  return (
    <span className="relative inline-flex h-12 w-12 shrink-0">
      {photoUrl && !broken ? (
        <img src={photoUrl} alt="" width={48} height={48} loading="lazy" onError={() => setBroken(true)} className="h-12 w-12 rounded-full object-cover" />
      ) : (
        <span className="bg-sidoo-gradient flex h-12 w-12 items-center justify-center rounded-full text-base font-bold text-primary-foreground">{url ? <UserRound className="h-5 w-5" /> : name.slice(0, 1).toUpperCase() || "?"}</span>
      )}
      {online && <span aria-label="Online" className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background bg-sidoo-green" />}
    </span>
  );
}
