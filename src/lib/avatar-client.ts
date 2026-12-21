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

// One photo shown in many rows (feed, comments, lists) asks storage for its link only once.
const displayLinks = new Map<string, { link: Promise<string>; until: number }>();

/** External sign-in photos keep their URL; uploaded photos keep a permanent storage path. */
export function avatarDisplayUrl(value: string): Promise<string> {
  if (/^https?:\/\//i.test(value)) return Promise.resolve(value);
  const known = displayLinks.get(value);
  if (known && known.until > Date.now()) return known.link;
  const link = supabase.storage.from("avatars").createSignedUrl(value, 3600).then(({ data, error }) => {
    if (error) throw new Error(error.message);
    return data.signedUrl;
  });
  displayLinks.set(value, { link, until: Date.now() + 50 * 60_000 });
  link.catch(() => { displayLinks.delete(value); });
  return link;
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
