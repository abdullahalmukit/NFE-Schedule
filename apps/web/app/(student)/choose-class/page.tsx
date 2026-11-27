import { Suspense } from "react";
import { ChooseClass } from "./choose-class";

/** Screen 1 "Choose your class" (ONB-1…3, RT-4). */
export default function ChooseClassPage() {
  return (
    <Suspense>
      <ChooseClass />
    </Suspense>
  );
}
