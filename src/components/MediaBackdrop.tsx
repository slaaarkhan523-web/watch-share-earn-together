import { useState } from "react";

/** Blurred copy of a picture that fills the empty space around media shown whole. */
export function MediaBackdrop({ src }: { src: string | undefined }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return null;
  return (
    <span aria-hidden="true" data-testid="media-backdrop" className="pointer-events-none absolute inset-0 block overflow-hidden">
      <img src={src} alt="" onError={() => setBroken(true)} className="h-full w-full scale-125 object-cover opacity-60 blur-2xl" />
    </span>
  );
}
