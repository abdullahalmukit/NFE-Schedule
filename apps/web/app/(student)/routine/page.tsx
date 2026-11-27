import { Suspense } from "react";
import { RoutineView } from "../_components/routine-view";

/** Routine (screen 3, N-2): rendered in the browser from the local data (SYNC-5). */
export default function RoutinePage() {
  return (
    <Suspense>
      <RoutineView />
    </Suspense>
  );
}
