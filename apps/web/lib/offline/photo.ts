/**
 * Public photo URL of a teacher (bucket `faculty-photos`), refreshed when the
 * row changes; otherwise their linked account's photo.
 */
import { str, type Row } from "@nfe/core";
import { createClient } from "../supabase/client";

export function facultyPhotoUrl(row: Row | undefined): string | undefined {
  const path = str(row?.photo_path);
  // No uploaded photo: the photo of the teacher's own account (Google), if linked.
  if (!path) return str(row?.account_photo) || undefined;
  const url = createClient().storage.from("faculty-photos").getPublicUrl(path).data.publicUrl;
  return `${url}?v=${encodeURIComponent(str(row?.updated_at))}`;
}
