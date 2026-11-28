"use client";
import type { ReactNode } from "react";

/** A labelled block of the post form. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-body text-small font-semibold text-text-muted">{label}</p>
      {children}
    </div>
  );
}
