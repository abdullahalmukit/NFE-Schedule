"use client";
/**
 * Menu → All CRs: every section's CRs, open to every user (no section limit),
 * with search. The viewer's own section comes first; its CRs open Contact
 * (call, SMS, WhatsApp) when the CR gave a phone (AC-3).
 */
import { useMemo, useState } from "react";
import { crDirectory, filterCrDirectory, fill, localDigits, type SectionCrRow } from "@nfe/core";
import { Avatar, Card, cx, EmptyState, gradientBg, Icon, TextField } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { CrContactSheet } from "../_components/cr-contact-sheet";
import { PageHeader } from "../_components/page-header";

const GRADIENTS = ["ocean", "sunset", "forest", "berry", "amber"] as const;

export default function CrsPage() {
  const { tr, locale } = useStudent();
  const local = useRoutineData();
  const setting = useSettings();
  const [query, setQuery] = useState("");
  const [contact, setContact] = useState<SectionCrRow[] | null>(null);
  const anySemester = !setting("cr.policy").expire_with_semester;
  const semesterId = local.data?.semesterId ?? null;
  const ownSection = local.own?.sectionId ?? null;

  const groups = useMemo(() => {
    const all = crDirectory(local.sectionCrs, semesterId, local.names.section, anySemester);
    // The viewer's own section first.
    return [...all].sort(
      (a, b) => Number(b.sectionId === ownSection) - Number(a.sectionId === ownSection),
    );
  }, [local.sectionCrs, semesterId, local.names, anySemester, ownSection]);
  const shown = filterCrDirectory(groups, query);

  return (
    <>
      <PageHeader title={tr("crl.title")} />
      <p className="-mt-3 font-body text-small text-text-muted">
        {tr("crl.sub")}
        {groups.length
          ? ` · ${fill(tr("crl.count"), { n: localDigits(groups.length, locale) })}`
          : ""}
      </p>

      {groups.length ? (
        <TextField
          value={query}
          onChange={setQuery}
          label={tr("crl.search")}
          placeholder={tr("crl.search")}
          icon="search"
          shape="pill"
          type="search"
        />
      ) : null}

      {!local.loaded ? null : groups.length === 0 ? (
        <EmptyState icon="users" gradient="forest" title={tr("crl.empty")} />
      ) : shown.length === 0 ? (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("crl.noMatch")}</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {shown.map((g, gi) => {
            const mine = g.sectionId === ownSection;
            const hasPhone = g.crs.some((c) => c.phone);
            return (
              <Card key={g.sectionId} className={cx(mine && "ring-2 ring-accent")}>
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 font-body text-small font-semibold text-white"
                    style={{ background: gradientBg(GRADIENTS[gi % GRADIENTS.length]!) }}
                  >
                    {fill(tr("crl.section"), { s: g.label })}
                  </span>
                  {mine ? (
                    <span className="font-body text-caption font-semibold text-accent uppercase">
                      {tr("crl.yours")}
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col">
                  {g.crs.map((c) => (
                    <div key={c.user_id} className="flex items-center gap-3 py-1.5">
                      <Avatar size={34} label={c.full_name ?? ""} />
                      <span className="min-w-0 flex-1 truncate font-body text-body font-semibold">
                        {c.full_name || "—"}
                      </span>
                    </div>
                  ))}
                </div>
                {hasPhone ? (
                  <button
                    type="button"
                    onClick={() => setContact(g.crs)}
                    className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 font-body text-small font-semibold text-on-accent"
                  >
                    <Icon name="phone" size={15} />
                    {tr("ac.contact")}
                  </button>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <CrContactSheet
        crs={contact ?? []}
        open={Boolean(contact)}
        onClose={() => setContact(null)}
      />
    </>
  );
}
