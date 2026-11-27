import { Suspense } from "react";
import { ChangesView } from "./changes-view";

/** N-16 "What changed" (RT-8). */
export default function ChangesPage() {
  return (
    <Suspense>
      <ChangesView />
    </Suspense>
  );
}
