import { Suspense } from "react";
import { RoomView } from "./room-view";

/** N-9 Room (RM-2). */
export default function RoomPage() {
  return (
    <Suspense>
      <RoomView />
    </Suspense>
  );
}
