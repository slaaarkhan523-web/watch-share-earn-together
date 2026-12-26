import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useUploadJob } from "@/lib/upload-job";
import { useApp } from "@/lib/app-context";
import { resetFeedCache } from "@/components/VideoFeed";

export function UploadLifecycle() {
  const job = useUploadJob();
  const previous = useRef(job.phase);
  const { refreshProfile } = useApp();
  useEffect(() => {
    if (job.phase === previous.current) return;
    previous.current = job.phase;
    if (job.phase === "done") { resetFeedCache(); void refreshProfile(); toast.success("Video published!"); }
    if (job.phase === "failed") toast.error(job.error ?? "Upload failed. Please try again.");
  }, [job.phase, job.error, refreshProfile]);
  return null;
}