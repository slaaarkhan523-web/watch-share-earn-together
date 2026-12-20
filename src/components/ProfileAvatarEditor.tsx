import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { uploadAvatar } from "@/lib/avatar-client";
import { useAvatarUrl } from "@/components/AvatarPhoto";

export function ProfileAvatarEditor({
  userId,
  name,
  url,
  onUploaded,
}: {
  userId: string;
  name: string;
  url: string | null;
  onUploaded: () => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const photoUrl = useAvatarUrl(url);

  const choosePhoto = async (file: File | undefined) => {
    if (!file || uploading) return;
    setUploading(true);
    setError(null);
    try {
      await uploadAvatar(userId, file);
      await onUploaded();
      setBroken(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Photo could not be uploaded");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        aria-label="Change profile photo"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className="relative flex h-20 w-20 items-center justify-center rounded-full bg-sidoo-gradient text-2xl font-extrabold text-primary-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-wait"
      >
        {photoUrl && !broken ? (
          <img
            src={photoUrl}
            alt="Profile photo"
            width={80}
            height={80}
            onError={() => setBroken(true)}
            className="h-20 w-20 rounded-full object-cover"
          />
        ) : (
          name.slice(0, 1).toUpperCase() || "?"
        )}
        <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label="Choose profile photo"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void choosePhoto(file);
        }}
      />
      {uploading && <p role="status" className="mt-2 text-xs text-muted-foreground">Uploading photo…</p>}
      {error && <p role="alert" className="mt-2 max-w-xs text-center text-xs font-semibold text-destructive">{error}</p>}
    </div>
  );
}
