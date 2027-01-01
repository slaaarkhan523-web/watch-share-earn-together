import { useQuery } from "@tanstack/react-query";
import { getPostAllowances, postLimitMessage, type PostKind } from "@/lib/post-limits";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Film, Image as ImageIcon, Type, Upload as UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { PHOTO_ACCEPT, VIDEO_ACCEPT, isAllowedPhoto, isAllowedVideo, parseHashtags, uploadBlockReason } from "@/lib/upload-rules";
import { readVideoSeconds } from "@/lib/video-upload";
import { startUploadJob, retryUploadJob, uploadBusy, useUploadJob } from "@/lib/upload-job";
import { publishPhotoPost, publishTextPost } from "@/lib/post-client";
import { resetFeedCache } from "@/components/VideoFeed";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";

export const Route = createFileRoute("/upload")({
  head: () => ({
    meta: [
      { title: "Upload — Sidoo" },
      { name: "description", content: "Share a new post on Sidoo and grow your audience." },
      { property: "og:title", content: "Upload — Sidoo" },
      { property: "og:description", content: "Share a new post on Sidoo and grow your audience." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UploadPage,
});

const CATEGORIES = ["Entertainment", "Comedy", "Food", "Travel", "Sports", "Music", "Education", "Tech"];
type Step = "start" | "choose" | "text" | "photo" | "video";
const TILE = "flex aspect-square flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card text-base font-bold text-foreground shadow-sm transition-colors hover:border-primary/60 active:bg-secondary";

function UploadPage() {
  const { user, profile, setAuthModalOpen } = useApp();
  const navigate = useNavigate();
  const allowance = useQuery({ queryKey: ['post-allowances', user?.id], queryFn: getPostAllowances, enabled: Boolean(user), staleTime: 0, refetchInterval: 30000 });
  const canPost = async (kind: PostKind) => {
    const fresh = await allowance.refetch();
    if (fresh.error) { fail("Today's remaining posts could not load. Please retry."); return false; }
    const left = fresh.data?.find(row => row.post_type === kind)?.remaining;
    if (left === 0) { fail(postLimitMessage(kind)); return false; }
    return true;
  };
  const [step, setStep] = useState<Step>("start");
  const [file, setFile] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [text, setText] = useState("");
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [hashtags, setHashtags] = useState("#sidoo #trending");
  const [category, setCategory] = useState("Entertainment");
  const [uploading, setUploading] = useState(false);
  const job = useUploadJob();
  const videoBusy = uploadBusy(job.phase);
  const [startedHere, setStartedHere] = useState(false);
  useEffect(() => { if (startedHere && job.phase === "done") { resetFeedCache(); void navigate({ to: "/" }); } }, [job.phase, startedHere, navigate]);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  const fail = (message: string) => { setError(message); toast.error(message); };

  const pickVideo = async (picked: File | null) => {
    setError(null);
    if (!picked) return;
    if (!(await canPost("video"))) return;
    if (!isAllowedVideo(picked)) { fail("Please choose a video."); return; }
    const length = await readVideoSeconds(picked);
    const blocked = uploadBlockReason(length, picked.size);
    if (blocked) { fail(blocked); return; }
    setFile(picked);
    setSeconds(length);
    setStep("video");
  };

  const pickPhoto = async (picked: File | null) => {
    setError(null);
    if (!picked) return;
    if (!(await canPost("photo"))) return;
    if (!isAllowedPhoto(picked)) { fail("Please choose a photo."); return; }
    setFile(picked);
    setPhotoUrl(URL.createObjectURL(picked));
    setStep("photo");
  };

  const back = () => { setError(null); setStep("choose"); };

  const publishPost = async () => {
    if (!user || !profile) { setAuthModalOpen(true); return; }
    if (!(await canPost(step === "text" ? "text" : "photo"))) return;
    setUploading(true);
    setError(null);
    try {
      if (step === "text") await publishTextPost(text);
      else if (step === "photo" && file) await publishPhotoPost(file);
      else throw new Error("Please choose a photo.");
      resetFeedCache();
      toast.success("Post published!");
      void navigate({ to: "/" });
    } catch (err) {
      fail(err instanceof Error ? err.message : "Could not publish your post. Please try again.");
    } finally { setUploading(false); }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) { setAuthModalOpen(true); return; }
    if (!(await canPost("video"))) return;
    if (!file || !title.trim()) { toast.error("Please enter a title."); return; }
    const blocked = uploadBlockReason(seconds, file.size);
    if (blocked) { fail(blocked); return; }

    setError(null);
    if (startUploadJob(file, seconds, { title: title.trim(), description: description.trim(), hashtags: parseHashtags(hashtags), category })) setStartedHere(true);
  };

  const backButton = (
    <button type="button" aria-label="Back" disabled={uploading} onClick={back} className="rounded-lg bg-secondary p-2 text-foreground disabled:opacity-50">
      <ArrowLeft className="h-4 w-4" />
    </button>
  );
  const errorBox = error && <p role="alert" className="break-words rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm font-semibold text-destructive">{error}</p>;

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      {user && <div aria-label="Posts left today" className="mb-3 flex justify-center gap-4 text-sm text-muted-foreground">{(['text','photo','video'] as const).map(kind => <span key={kind} className="capitalize">{kind} {allowance.data?.find(row => row.post_type === kind)?.remaining ?? '…'} left</span>)}</div>}
      {allowance.isError && <div role="alert">Today’s remaining posts could not load.<Button onClick={() => void allowance.refetch()}>Retry</Button></div>}
      <input ref={photoRef} type="file" accept={PHOTO_ACCEPT} aria-label="Choose photo" className="hidden" onChange={(e) => { void pickPhoto(e.target.files?.[0] ?? null); e.target.value = ""; }} />
      <input ref={videoRef} type="file" accept={VIDEO_ACCEPT} aria-label="Choose video" className="hidden" onChange={(e) => { void pickVideo(e.target.files?.[0] ?? null); e.target.value = ""; }} />

      {step === "start" && (
        <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4">
          {videoBusy && <p role="status" className="text-sm font-semibold">{job.phase === "preparing" ? "Preparing" : job.phase === "processing" ? "Preparing playback" : "Uploading"}… {job.progress}%</p>}
          {job.phase === "failed" && <><p role="alert" className="break-words text-sm text-destructive">{job.error}</p><Button type="button" onClick={() => { setStartedHere(true); retryUploadJob(); }}>Retry</Button></>}
          <Button type="button" disabled={videoBusy} onClick={() => (user ? setStep("choose") : setAuthModalOpen(true))} className="bg-sidoo-gradient h-16 w-full max-w-xs rounded-2xl text-lg font-extrabold text-primary-foreground">
            <UploadIcon className="mr-2 h-6 w-6" /> Upload
          </Button>
        </div>
      )}

      {step === "choose" && (
        <div className="flex min-h-[70vh] flex-col justify-center gap-4">
          <div className="grid grid-cols-3 gap-3">
            <button type="button" className={TILE} onClick={() => { setError(null); void canPost("text").then(allowed => { if (allowed) setStep("text"); }); }}>
              <Type className="h-10 w-10 text-primary" /> Text
            </button>
            <button type="button" className={TILE} onClick={() => photoRef.current?.click()}>
              <ImageIcon className="h-10 w-10 text-primary" /> Photo
            </button>
            <button type="button" className={TILE} onClick={() => videoRef.current?.click()}>
              <Film className="h-10 w-10 text-primary" /> Video
            </button>
          </div>
          {errorBox}
        </div>
      )}

      {step === "text" && (
        <div className="space-y-4">
          {backButton}
          <Textarea aria-label="Write your post" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write something..." rows={8} maxLength={2000} autoFocus disabled={uploading} />
          {errorBox}
          <Button type="button" disabled={!text.trim() || uploading} onClick={() => void publishPost()} className="bg-sidoo-gradient h-11 w-full font-bold text-primary-foreground">{uploading ? "Posting…" : error ? "Retry" : "Post"}</Button>
        </div>
      )}

      {step === "photo" && (
        <div className="space-y-4">
          {backButton}
          {photoUrl && <img src={photoUrl} alt="Chosen photo" className="max-h-[60vh] w-full rounded-2xl border border-border object-contain" />}
          {errorBox}
          <Button type="button" disabled={uploading} onClick={() => void publishPost()} className="bg-sidoo-gradient h-11 w-full font-bold text-primary-foreground">{uploading ? "Posting…" : error ? "Retry" : "Post"}</Button>
        </div>
      )}

      {step === "video" && (
        <form onSubmit={handleUpload} className="space-y-4">
          {backButton}
          <div className="space-y-1.5">
            <label htmlFor="video-title" className="text-xs font-semibold text-muted-foreground">Title</label>
            <Input id="video-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="video-description" className="text-xs font-semibold text-muted-foreground">Description</label>
            <Textarea id="video-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="video-hashtags" className="text-xs font-semibold text-muted-foreground">Hashtags</label>
            <Input id="video-hashtags" value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="video-category" className="text-xs font-semibold text-muted-foreground">Category</label>
            <select id="video-category" value={category} onChange={(e) => setCategory(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {errorBox}
          {videoBusy && (
            <div className="space-y-1.5">
              <div role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={job.progress} className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="bg-sidoo-gradient h-full rounded-full transition-[width] duration-200" style={{ width: `${job.progress}%` }} />
              </div>
              <p className="text-center text-xs font-semibold text-muted-foreground">{job.phase === "preparing" ? `Preparing… ${job.progress}%` : job.phase === "processing" ? "Preparing playback…" : `Uploading… ${job.progress}%`}</p>
            </div>
          )}
          {job.phase === "failed" && <><p role="alert" className="break-words text-sm text-destructive">{job.error}</p><Button type="button" onClick={() => { setStartedHere(true); retryUploadJob(); }}>Retry</Button></>}
          <Button type="submit" disabled={videoBusy} className="bg-sidoo-gradient h-11 w-full font-bold text-primary-foreground">
            {videoBusy ? `${job.phase === "preparing" ? "Preparing" : "Uploading"}… ${job.progress}%` : "Publish"}
          </Button>
        </form>
      )}

      <BottomNav />
      <AuthModal />
    </div>
  );
}
