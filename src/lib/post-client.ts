import { supabase } from "@/integrations/supabase/client";
import { isAllowedPhoto } from "@/lib/upload-rules";
import { compressPhoto } from "@/lib/photo-compress";

export type PostType = "video" | "text" | "photo";
export function textPostError(text: string): string | null {
  if (!text.trim()) return "Write something before posting.";
  if (text.trim().length > 2000) return "Your post is too long.";
  return null;
}

export async function publishTextPost(text: string): Promise<void> {
  const invalid = textPostError(text);
  if (invalid) throw new Error(invalid);
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Sign in to publish a post.");
  const { error } = await supabase.from("videos").insert({ user_id: data.user.id, title: text.trim(), video_url: "", post_type: "text" });
  if (error) throw new Error(error.message);
}

// The packaged Android app has no server of its own; Sidoo's hosted backend stores the photo on Bunny.
const API_ORIGIN = import.meta.env.DEV ? "" : "https://sidoo.app";

/** Compresses the photo, then the hosted backend stores it on Bunny Storage and saves the post with its link. */
export async function publishPhotoPost(file: File): Promise<void> {
  if (!isAllowedPhoto(file) || file.size === 0) throw new Error("Please choose a photo.");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in to publish a post.");
  const photo = await compressPhoto(file);
  let response: Response;
  try {
    response = await fetch(`${API_ORIGIN}/api/public/photo-upload`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" }, body: photo });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  if (response.ok) return;
  const result: unknown = await response.json().catch(() => null);
  const message = result != null && typeof result === "object" && "error" in result && typeof result.error === "string" ? result.error : "";
  throw new Error(message || `The photo could not be uploaded (HTTP ${response.status}). Please try again.`);
}
