"use client";
/** AC-3 "Contact": each CR of the section with Call, SMS and WhatsApp (phone from the CR application). */
import { contactLinks, type SectionCrRow } from "@nfe/core";
import { useStudent } from "@/lib/offline/student-context";
import { Sheet } from "./sheet";

const LINK =
  "inline-flex h-12 flex-1 items-center justify-center rounded-button px-3 font-body text-body font-semibold";

export function CrContactSheet(p: { crs: SectionCrRow[]; open: boolean; onClose: () => void }) {
  const { tr } = useStudent();
  return (
    <Sheet open={p.open} label={tr("cs.close")} onClose={p.onClose}>
      <h2 className="font-body text-heading font-semibold">{tr("ac.contact")}</h2>
      {p.crs.map((c) => {
        const links = contactLinks(c.phone);
        return (
          <div key={c.user_id} className="flex flex-col gap-2">
            <p className="font-body text-body font-semibold">{c.full_name || "—"}</p>
            {links ? (
              <div className="flex gap-2">
                <a href={links.call} className={`${LINK} bg-accent text-on-accent`}>
                  {tr("ac.call")}
                </a>
                <a href={links.sms} className={`${LINK} bg-surface text-text`}>
                  {tr("ac.sms")}
                </a>
                <a
                  href={links.whatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className={`${LINK} bg-surface text-text`}
                >
                  {tr("ac.whatsapp")}
                </a>
              </div>
            ) : (
              <p className="font-body text-small text-text-muted">{tr("ac.noPhone")}</p>
            )}
          </div>
        );
      })}
    </Sheet>
  );
}
