import { Suspense } from "react";
import { NoteEditor } from "./note-editor";

/** N-12 note editor (ME-3). */
export default function NotePage() {
  return (
    <Suspense>
      <NoteEditor />
    </Suspense>
  );
}
