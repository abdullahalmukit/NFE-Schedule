"use client";
/**
 * Menu → All CRs (N-19): every section's CRs, open to every user, with search,
 * by batch and then section (the viewer's own section is marked). Clicking a
 * CR opens their profile: photo, section, Call / SMS / WhatsApp and Email.
 */
import { useMemo, useState } from "react";
import {
  crDirectory,
  crDirectoryByBatch,
  filterCrDirectory,
  fill,
  localDigits,
  type SectionCrRow,
} from "@nfe/core";
import { Avatar, Card, cx, EmptyState, gradientBg, Icon, TextField } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { CrProfileSheet } from "../_components/cr-profile-sheet";
import { PageHeader } from "../_components/page-header";

const GRADIENTS = ["ocean", "sunset", "forest", "berry", "amber"] as const;

export default function CrsPage() {
  const { tr, locale } = useStudent();
  const local = useRoutineData();
  const setting = useSettings();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<{ cr: SectionCrRow; section: string } | null>(null);
  const anySemester = !setting("cr.policy").expire_with_semester;
  const semesterId = local.data?.semesterId ?? null;
  const ownSection = local.own?.sectionId ?? null;

  const groups = useMemo(
    () => crDirectory(local.sectionCrs, semesterId, local.names.section, anySemester),
    [local.sectionCrs, semesterId, local.names, anySemester],
  );
  const shown = crDirectoryByBatch(
    filterCrDirectory(groups, query),
    local.names.batchOfSection,
    local.names.batch,
  );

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
        <>
          <p className="font-body text-small text-text-muted">{tr("crl.tap")}</p>
          <TextField
            value={query}
            onChange={setQuery}
            label={tr("crl.search")}
            placeholder={tr("crl.search")}
            icon="search"
            shape="pill"
            type="search"
          />
        </>
      ) : null}

      {!local.loaded ? null : groups.length === 0 ? (
        <EmptyState icon="users" gradient="forest" title={tr("crl.empty")} />
      ) : shown.length === 0 ? (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("crl.noMatch")}</p>
        </Card>
      ) : (
        shown.map((batch) => (
          <section key={batch.batchId || "none"} className="flex flex-col gap-3">
            <h2 className="font-body text-caption font-semibold uppercase text-text-muted">
              {fill(tr("crl.batch"), { b: batch.label })}
            </h2>
            {batch.sections.map((g, gi) => {
              const mine = g.sectionId === ownSection;
              return (
                <Card key={g.sectionId} className={cx(mine && "ring-2 ring-accent")}>
                  <div className="mb-1 flex items-center gap-2">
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
                      <button
                        key={c.user_id}
                        type="button"
                        onClick={() => setOpen({ cr: c, section: g.label })}
                        className="flex items-center gap-3 rounded-xl py-2 text-left hover:bg-surface-raised"
                      >
                        <Avatar
                          size={38}
                          imageUrl={c.avatar_url ?? undefined}
                          label={c.full_name ?? ""}
                        />
                        <span className="min-w-0 flex-1 truncate font-body text-body font-semibold">
                          {c.full_name || "—"}
                        </span>
                        <span className="text-text-muted">
                          <Icon name="chevronRight" size={18} />
                        </span>
                      </button>
                    ))}
                  </div>
                </Card>
              );
            })}
          </section>
        ))
      )}

      <CrProfileSheet
        cr={open?.cr ?? null}
        sectionLabel={open?.section ?? ""}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
