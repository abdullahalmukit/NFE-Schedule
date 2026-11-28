"use client";
/**
 * CR list (N-19): a CR's profile as a pop-up: photo, name, section, and Call /
 * SMS / WhatsApp and Email from their CR application. Contact details come
 * only to signed-in members (the server leaves them empty for guests).
 */
import { contactLinks, emailLink, fill, type SectionCrRow } from "@nfe/core";
import { Avatar } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { Sheet } from "./sheet";

const LINK =
  "inline-flex h-12 flex-1 items-center justify-center rounded-button px-3 font-body text-body font-semibold";

export function CrProfileSheet(p: {
  cr: SectionCrRow | null;
  sectionLabel: string;
  onClose: () => void;
}) {
  const { tr, stage } = useStudent();
  const cr = p.cr;
  const links = contactLinks(cr?.phone);
  const mail = emailLink(cr?.email);
  return (
    <Sheet open={Boolean(cr)} label={tr("cs.close")} onClose={p.onClose}>
      {cr ? (
        <>
          <div className="flex flex-col items-center gap-2 text-center">
            <Avatar size={88} imageUrl={cr.avatar_url ?? undefined} label={cr.full_name ?? ""} />
            <h2 className="font-body text-heading font-semibold">{cr.full_name || "—"}</h2>
            <p className="font-body text-small font-semibold text-accent">
              {fill(tr("crl.role"), { s: p.sectionLabel })}
            </p>
          </div>
          {stage !== "ready" ? (
            <p className="text-center font-body text-body text-text-muted">{tr("crl.noContact")}</p>
          ) : (
            <>
              {links ? (
                <div className="flex flex-col gap-2">
                  <p className="font-body text-small font-semibold text-text-muted">{cr.phone}</p>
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
                </div>
              ) : (
                <p className="font-body text-small text-text-muted">{tr("ac.noPhone")}</p>
              )}
              {mail ? (
                <div className="flex flex-col gap-2">
                  <p className="font-body text-small font-semibold text-text-muted">{cr.email}</p>
                  <a href={mail} className={`${LINK} bg-surface text-text`}>
                    {tr("crl.email")}
                  </a>
                </div>
              ) : null}
            </>
          )}
        </>
      ) : null}
    </Sheet>
  );
}
