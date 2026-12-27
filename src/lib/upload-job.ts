import { useSyncExternalStore } from "react";
import { compressVideo } from "@/lib/video-compression";
import { uploadVideo, type UploadAttempt, type VideoDetails } from "@/lib/video-upload";

type JobState = { phase: "idle" | "preparing" | "uploading" | "processing" | "done" | "failed"; progress: number; error: string | null };
const idle: JobState = { phase: "idle", progress: 0, error: null };
let state = idle;
const listeners = new Set<() => void>();
let task: { original: File; prepared?: File; seconds: number | null; details: VideoDetails; attempt: UploadAttempt } | undefined;
const set = (next: JobState) => { state = next; listeners.forEach(listener => listener()); };
export const uploadBusy = (phase: JobState["phase"]) => ["preparing", "uploading", "processing"].includes(phase);
export function useUploadJob() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => state, () => idle);
}
async function run() {
  const current = task;
  if (!current || uploadBusy(state.phase)) return;
  set({ phase: "preparing", progress: 0, error: null });
  try {
    current.prepared ??= await compressVideo(current.original, progress => set({ phase: "preparing", progress, error: null }));
    set({ phase: "uploading", progress: 0, error: null });
    await uploadVideo(current.prepared, current.seconds, current.details, progress => set({ phase: "uploading", progress, error: null }), current.attempt,
      () => set({ phase: "processing", progress: 100, error: null }));
    set({ phase: "done", progress: 100, error: null });
    task = undefined;
  } catch (error) { set({ phase: "failed", progress: state.progress, error: error instanceof Error ? error.message : "Upload failed. Please try again." }); }
}
export function startUploadJob(file: File, seconds: number | null, details: VideoDetails): boolean {
  if (uploadBusy(state.phase)) return false;
  task = { original: file, seconds, details, attempt: { requestId: crypto.randomUUID() } };
  void run();
  return true;
}
export function retryUploadJob() { void run(); }