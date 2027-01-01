import { UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useAvatarUrl } from "@/components/AvatarPhoto";

const SIZES = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-12 w-12 text-base", xl: "h-20 w-20 text-2xl" } as const;

/** A person's uploaded photo; the first letter of the name only when there is no photo. */
export function UserAvatar({ name, url, size = "md" }: { name: string; url: string | null; size?: keyof typeof SIZES }) {
  const photoUrl = useAvatarUrl(url);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [photoUrl]);
  const box = `${SIZES[size]} shrink-0 rounded-full`;
  return photoUrl && !broken
    ? <img src={photoUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={`${box} object-cover`} />
    : <span aria-hidden="true" className={`${box} bg-sidoo-gradient flex items-center justify-center font-bold text-primary-foreground`}>{url ? <UserRound className="h-4 w-4" /> : name.slice(0, 1).toUpperCase() || "?"}</span>;
}
