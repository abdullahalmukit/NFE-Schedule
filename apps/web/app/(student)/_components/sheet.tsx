"use client";
/** Bottom sheet for the student pages (class sheet, slot list, CR contact): Escape or a tap outside closes it. */
import { useEffect, type ReactNode } from "react";

export function Sheet(p: {
  open: boolean;
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { open, onClose } = p;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <button type="button" aria-label={p.label} onClick={onClose} className="flex-1 bg-black/50" />
      <div
        role="dialog"
        aria-modal="true"
        className="mx-auto max-h-[85vh] w-full max-w-[480px] overflow-y-auto rounded-t-sheet bg-bg px-5 pt-2 pb-[calc(20px+env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
        <div className="flex flex-col gap-4">{p.children}</div>
      </div>
    </div>
  );
}
