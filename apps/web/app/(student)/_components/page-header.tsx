"use client";
/** Back button + title at the top of an inner student page. */
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { IconButton } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";

export function PageHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  const router = useRouter();
  const { tr } = useStudent();
  return (
    <div className="flex items-center gap-3">
      <IconButton
        icon="back"
        label={tr("rt.back")}
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      />
      <h1 className="min-w-0 flex-1 truncate font-body text-heading font-semibold">{title}</h1>
      {aside}
    </div>
  );
}
