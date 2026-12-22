import { useEffect, useState } from "react";
import { avatarDisplayUrl } from "@/lib/avatar-client";

export function useAvatarUrl(url: string | null): string | null {
  const [resolved, setResolved] = useState<string | null>(url && /^https?:\/\//i.test(url) ? url : null);

  useEffect(() => {
    let active = true;
    if (!url) {
      setResolved(null);
      return () => { active = false; };
    }
    if (/^https?:\/\//i.test(url)) {
      setResolved(url);
      return () => { active = false; };
    }

    setResolved(null);
    void avatarDisplayUrl(url)
      .then((displayUrl) => { if (active) setResolved(displayUrl); })
      .catch(() => { if (active) setResolved(null); });
    return () => { active = false; };
  }, [url]);

  return resolved;
}

export function AvatarPhoto({ url, alt, className }: { url: string; alt: string; className: string }) {
  const source = useAvatarUrl(url);
  if (!source) return null;
  return <img src={source} alt={alt} className={className} />;
}
