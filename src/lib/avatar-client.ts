import { supabase } from "@/integrations/supabase/client";

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export function avatarFileError(file: Pick<File, "type" | "size">): string | null {
  if (!file.type.startsWith("image/")) return "Please choose an image file.";
  if (file.size === 0) return "This image is empty. Please choose another image.";
  if (file.size > MAX_AVATAR_BYTES) return "Please choose an image smaller than 5 MB.";
  return null;
}

function fileExtension(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (fromName && fromName !== file.name.toLowerCase()) return fromName;
  const fromType = file.type.split("/")[1]?.toLowerCase().replace(/[^a-z0-9]/g, "");
  return fromType || "jpg";
}

const HOSTED_ORIGIN = import.meta.env.DEV ? "" : "https://sidoo.app";

/** External sign-in photos keep their URL; uploaded photos use a stable public address. */
export function avatarDisplayUrl(value: string): Promise<string> {
  if (/^https?:\/\//i.test(value)) return Promise.resolve(value);
  const path = value.split("/").map(encodeURIComponent).join("/");
  return Promise.resolve(`${HOSTED_ORIGIN}/api/public/avatar/${path}`);
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const invalid = avatarFileError(file);
  if (invalid) throw new Error(invalid);

  const path = `${userId}/${crypto.randomUUID()}.${fileExtension(file)}`;
  const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw new Error(uploadError.message);

  const { error: profileError } = await supabase.from("profiles").update({ avatar_url: path }).eq("id", userId);
  if (profileError) {
    await supabase.storage.from("avatars").remove([path]);
    throw new Error(profileError.message);
  }
  return path;
}
