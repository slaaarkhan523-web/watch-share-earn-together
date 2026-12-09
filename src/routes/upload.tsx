import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Film, Music2, Upload as UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { CREATOR_COIN_RULES } from "@/lib/earning-rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { appTitle } from "@/lib/brand";

export const Route = createFileRoute("/upload")({
  head: () => ({
    meta: [
      { title: appTitle("Upload Video") },
      { name: "description", content: "Upload short videos to Sidoo and earn coins from views and uploads." },
      { property: "og:title", content: appTitle("Upload Video") },
      { property: "og:description", content: "Upload short videos to Sidoo and earn coins from views and uploads." },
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
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [hashtags, setHashtags] = useState("#sidoo #trending");
  const [category, setCategory] = useState("Entertainment");
  const [musicName, setMusicName] = useState("Original Sound");
  const [uploading, setUploading] = useState(false);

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
    if (file.size > 50 * 1024 * 1024) {
      toast.error("Video must be under 50 MB.");
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "mp4";
      const storagePath = `${user.id}/${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("videos").upload(storagePath, file, {
        contentType: file.type || "video/mp4",
      });
      if (uploadErr) throw uploadErr;

      const { data: signed } = await supabase.storage.from("videos").createSignedUrl(storagePath, 3600);
      const parsedTags = hashtags
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith("#") ? t : `#${t}`));

      const { error: dbErr } = await supabase.from("videos").insert({
        user_id: user.id,
        title: title.trim(),
        description: description.trim(),
        hashtags: parsedTags,
        category,
        music_name: musicName.trim() || "Original Sound",
        video_url: signed?.signedUrl ?? storagePath,
        storage_path: storagePath,
      });
      if (dbErr) throw dbErr;

      const bonus = CREATOR_COIN_RULES.perVideoUploadCoins;
      await supabase
        .from("profiles")
        .update({
          coins_balance: profile.coins_balance + bonus,
          total_earned_coins: profile.total_earned_coins + bonus,
        })
        .eq("id", user.id);
      await supabase.from("coin_transactions").insert({
        user_id: user.id,
        amount: bonus,
        type: "creator_upload",
        description: `Uploaded video "${title.trim()}" (+${bonus} Coins)`,
      });

      await refreshProfile();
      toast.success(`Video published! +${bonus} Coins added to your wallet.`);
      void navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <h1 className="text-2xl font-extrabold text-foreground">Upload Short Video</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        Stored in persistent cloud storage. Earn +{CREATOR_COIN_RULES.perVideoUploadCoins} Coins per upload!
      </p>

      {!user ? (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6 text-center">
          <Film className="mx-auto h-10 w-10 text-primary" />
          <p className="mt-3 text-sm font-semibold text-foreground">Sign in to upload videos</p>
          <form action="?auth=login" method="get" className="mt-4">
            {!user && <input type="hidden" name="auth" value="login" />}
            <Button
              type="submit"
              className="bg-sidoo-gradient w-full text-primary-foreground"
              onClick={(event) => {
                event.preventDefault();
                setAuthModalOpen(true);
              }}
            >
              Sign In / Create Account
            </Button>
          </form>
        </div>
      ) : (
        <form onSubmit={handleUpload} className="mt-5 space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card p-6 text-center hover:border-primary/60">
            <UploadIcon className="h-8 w-8 text-primary" />
            <span className="mt-2 text-sm font-semibold text-foreground">
              {file ? file.name : "Tap to select MP4 / WebM video (max 50 MB)"}
            </span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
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

          <div className="grid grid-cols-2 gap-3">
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
            <div className="space-y-1.5">
              <label className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Music2 className="h-3.5 w-3.5" /> Music
              </label>
              <Input value={musicName} onChange={(e) => setMusicName(e.target.value)} />
            </div>
          </div>

          <Button
            type="submit"
            disabled={uploading}
            className="bg-sidoo-gradient h-11 w-full font-bold text-primary-foreground"
          >
            {uploading ? "Uploading Video..." : "Publish Video (+20 Coins)"}
          </Button>
        </form>
      )}

      <BottomNav />
      <AuthModal />
    </div>
  );
}