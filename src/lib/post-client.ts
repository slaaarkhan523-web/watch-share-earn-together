import { supabase } from "@/integrations/supabase/client";
import { isAllowedPhoto } from "@/lib/upload-rules";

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

export async function publishPhotoPost(file: File): Promise<void> {
  if (!isAllowedPhoto(file) || file.size === 0) throw new Error("Please choose a photo.");
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Sign in to publish a post.");
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : file.type === "image/jpeg" ? "jpg" : file.name.split(".").pop()?.toLowerCase() || "jpg";
  const contentType = extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg";
  const path = `${data.user.id}/${crypto.randomUUID()}.${extension}`;
  const bucket = supabase.storage.from("videos");
  const { error: uploadError } = await bucket.upload(path, file, { contentType, upsert: false });
  if (uploadError) throw new Error(uploadError.message);
  const { error } = await supabase.from("videos").insert({ user_id: data.user.id, title: "", video_url: "", storage_path: path, post_type: "photo" });
  if (error) {
    await bucket.remove([path]);
    throw new Error(error.message);
  }
}