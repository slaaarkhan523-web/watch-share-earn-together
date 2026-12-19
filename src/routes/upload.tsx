import { useRef, useState } from "react";
import { PermissionPrompt } from "@/components/PermissionPrompt";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, Film, Upload as UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { parseHashtags, uploadBlockReason } from "@/lib/upload-rules";
import { readVideoSeconds, uploadVideo } from "@/lib/video-upload";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";

export const Route = createFileRoute("/upload")({
  head: () => ({
    meta: [
      { title: "Upload Video — Sidoo" },
      { name: "description", content: "Upload short videos to Sidoo and grow your audience." },
      { property: "og:title", content: "Upload Video — Sidoo" },
      { property: "og:description", content: "Upload short videos to Sidoo and grow your audience." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UploadPage,
});

const CATEGORIES = ["Entertainment", "Comedy", "Food", "Travel", "Sports", "Music", "Education", "Tech"];

function UploadPage() {
  const { user, profile, setAuthModalOpen, refreshProfile } = useApp();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState<"camera" | "gallery" | null>(null);
  const [galleryAllowed, setGalleryAllowed] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [hashtags, setHashtags] = useState("#sidoo #trending");
  const [category, setCategory] = useState("Entertainment");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pickFile = async (picked: File | null) => {
    setError(null);
    setFile(picked);
    setSeconds(null);
    if (!picked) return;
    const length = await readVideoSeconds(picked);
    setSeconds(length);
    const blocked = uploadBlockReason(length, picked.size);
    if (blocked) {
      setFile(null);
      setError(blocked);
      toast.error(blocked);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!file || !title.trim()) {
      toast.error("Please select a video file and enter a title.");
      return;
    }
    const blocked = uploadBlockReason(seconds, file.size);
    if (blocked) {
      setError(blocked);
      toast.error(blocked);
      return;
    }

    setUploading(true);
    setProgress(0);
    setError(null);
    try {
      await uploadVideo(file, seconds, { title: title.trim(), description: description.trim(), hashtags: parseHashtags(hashtags), category }, setProgress);
      await refreshProfile();
      toast.success("Video published!");
      void navigate({ to: "/" });
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : "Upload failed. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <h1 className="text-2xl font-extrabold text-foreground">Upload Short Video</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Only upload videos and sound that you made yourself or have permission to use.
      </p>

      {!user ? (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6 text-center">
          <Film className="mx-auto h-10 w-10 text-primary" />
          <p className="mt-3 text-sm font-semibold text-foreground">Sign in to upload videos</p>
          <Button onClick={() => setAuthModalOpen(true)} className="bg-sidoo-gradient mt-4 text-primary-foreground">
            Sign In / Create Account
          </Button>
        </div>
      ) : (
        <form onSubmit={handleUpload} className="mt-5 space-y-4">
          {prompt && <PermissionPrompt kinds={prompt === "camera" ? ["camera", "mic"] : ["gallery"]} onCancel={() => setPrompt(null)} onAllow={() => { const target = prompt === "camera" ? cameraRef.current : galleryRef.current; if (prompt === "gallery") setGalleryAllowed(true); setPrompt(null); target?.click(); }} />}
          <input ref={cameraRef} type="file" accept="video/*" capture="user" className="hidden" onChange={(e) => { void pickFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
          <Button type="button" variant="secondary" className="w-full" onClick={() => setPrompt("camera")}><Camera className="mr-2 h-4 w-4" /> Record with Camera</Button>
          <label onClick={(e) => { if (!galleryAllowed) { e.preventDefault(); setPrompt("gallery"); } }} className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card p-6 text-center hover:border-primary/60">
            <UploadIcon className="h-8 w-8 text-primary" />
            <span className="mt-2 text-sm font-semibold text-foreground">
              {file ? file.name : "Tap to select a video (max 3 minutes, 100 MB)"}
            </span>
            <input
              ref={galleryRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => { void pickFile(e.target.files?.[0] ?? null); e.target.value = ""; }}
            />
          </label>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Video Title</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your video a catchy title"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Description</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your video..."
              rows={3}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">Hashtags</label>
            <Input value={hashtags} onChange={(e) => setHashtags(e.target.value)} placeholder="#sidoo #viral" />
          </div>

          <div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <p role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm font-semibold text-destructive">{error}</p>}
          {uploading && (
            <div className="space-y-1.5">
              <div role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="bg-sidoo-gradient h-full rounded-full transition-[width] duration-200" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-center text-xs font-semibold text-muted-foreground">{progress < 100 ? `Uploading… ${progress}%` : "Publishing…"}</p>
            </div>
          )}
          <Button
            type="submit"
            disabled={uploading}
            className="bg-sidoo-gradient h-11 w-full font-bold text-primary-foreground"
          >
            {uploading ? `Uploading Video... ${progress}%` : "Publish Video"}
          </Button>
        </form>
      )}

      <BottomNav />
      <AuthModal />
    </div>
  );
}