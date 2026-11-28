import Link from "next/link";
import type { ReactNode } from "react";
import { fill, hasArea, otherSection, readSetting, type MessageKey } from "@nfe/core";
import { Card, cx, Panel, Pill } from "@nfe/ui/web";
import { formatDate, getAdminContext } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "../_components/action-form";
import { Hidden, inputClass, TextField } from "../_components/fields";
import { assignCr, reviewRequest, revokeCr } from "./actions";

const TABS = ["pending", "approved", "rejected", "current"] as const;
type Tab = (typeof TABS)[number];
type Search = { tab?: string; q?: string; section?: string };

/**
 * A-10 CR requests (CR-2, CR-3, CR-4): review requests (amber "Other section"
 * when it is not the applicant's own; the section's CR count against the
 * limit), assign a CR by student search or email, list and revoke current CRs.
 */
export default async function CrRequestsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { access, tr, locale } = await getAdminContext();
  if (!hasArea(access, "cr")) {
    return (
      <Card>
        <p className="font-body text-body text-text-muted">
          {fill(tr("md.noArea"), { area: tr("admin.area.cr") })}
        </p>
      </Card>
    );
  }
  const sp = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "pending";
  const supabase = await createClient();

  const [{ data: policyRow }, { data: semester }, { data: sections }] = await Promise.all([
    supabase.from("app_settings").select("value").eq("key", "cr.policy").maybeSingle(),
    supabase
      .from("semesters")
      .select("id")
      .eq("is_active", true)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase
      .from("sections")
      .select("id, name, batches(code, status)")
      .is("deleted_at", null)
      .range(0, 9999),
  ]);
  const policy = readSetting("cr.policy", policyRow?.value);
  const sectionLabel = new Map(
    (sections ?? []).map((s) => [s.id, `${s.batches?.code ?? ""}-${s.name}`] as const),
  );
  const sectionOptions = (sections ?? [])
    .filter((s) => s.batches?.status === "active")
    .map((s) => ({ value: s.id, label: sectionLabel.get(s.id) ?? "" }))
    .sort((a, b) => b.label.localeCompare(a.label, undefined, { numeric: true }));

  // Current CRs (this semester, or every unrevoked one when terms do not expire).
  let current = supabase
    .from("cr_assignments")
    .select(
      "id, section_id, semester_id, invited_email, source, assigned_at, profiles!cr_assignments_user_id_fkey(full_name, email)",
    )
    .is("revoked_at", null)
    .is("deleted_at", null)
    .order("assigned_at", { ascending: false })
    .range(0, 9999);
  if (policy.expire_with_semester && semester) current = current.eq("semester_id", semester.id);
  const { data: crs } = await current;
  const countOf = (sectionId: string) =>
    (crs ?? []).filter((c) => c.section_id === sectionId).length;

  const tabLink = (t: Tab) => (
    <Link
      key={t}
      href={t === "pending" ? "/admin/cr-requests" : `/admin/cr-requests?tab=${t}`}
      aria-current={tab === t ? "page" : undefined}
      className={cx(
        "-mb-px border-b-2 px-4 py-2 font-body text-body font-semibold",
        tab === t
          ? "border-accent text-text"
          : "border-transparent text-text-muted hover:text-text",
      )}
    >
      {tr(`acr.tab.${t}` as MessageKey)}
    </Link>
  );

  let list: ReactNode;
  if (tab === "current") {
    const bySection = new Map<string, NonNullable<typeof crs>>();
    for (const c of crs ?? [])
      bySection.set(c.section_id, [...(bySection.get(c.section_id) ?? []), c]);
    const ordered = [...bySection.entries()].sort(([a], [b]) =>
      (sectionLabel.get(b) ?? "").localeCompare(sectionLabel.get(a) ?? "", undefined, {
        numeric: true,
      }),
    );
    list = ordered.length ? (
      <ul className="flex flex-col">
        {ordered.map(([sectionId, rows]) => (
          <li key={sectionId} className="border-b border-border py-3 last:border-b-0">
            <p className="font-body text-small font-semibold text-text">
              {sectionLabel.get(sectionId)}{" "}
              <span className="font-normal text-text-muted">
                · {fill(tr("acr.count"), { n: rows.length, max: policy.max_per_section })}
              </span>
            </p>
            <ul className="mt-2 flex flex-col gap-2">
              {rows.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3">
                  <span className="grow font-body text-small text-text">
                    {c.profiles
                      ? `${c.profiles.full_name ?? ""} · ${c.profiles.email}`
                      : fill(tr("acr.invited"), { email: c.invited_email ?? "" })}
                    <span className="block text-caption text-text-faint">
                      {[
                        c.source === "manual" ? tr("acr.manual") : null,
                        fill(tr("acr.since"), { date: formatDate(c.assigned_at, locale) }),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <ActionForm action={revokeCr} submitLabel={tr("acr.revoke")} variant="danger">
                    <Hidden name="id" value={c.id} />
                  </ActionForm>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    ) : (
      <p className="font-body text-body text-text-muted">{tr("acr.none")}</p>
    );
  } else {
    const { data: requests } = await supabase
      .from("cr_requests")
      .select(
        "id, section_id, message, phone, email, status, review_note, reviewed_at, created_at, profiles!cr_requests_user_id_fkey(full_name, email, section_id)",
      )
      .eq("status", tab)
      .order("created_at", { ascending: tab === "pending" })
      .limit(200);
    list = requests?.length ? (
      <ul className="flex flex-col">
        {requests.map((r) => {
          const own = r.profiles?.section_id ?? null;
          const n = countOf(r.section_id);
          const full = n >= policy.max_per_section;
          return (
            <li
              key={r.id}
              className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0"
            >
              <div className="flex flex-wrap items-center gap-2 font-body text-small text-text">
                <span className="font-semibold">{r.profiles?.full_name ?? ""}</span>
                <span className="text-text-muted">{r.profiles?.email}</span>
                <span className="text-text-faint">· {formatDate(r.created_at, locale)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-body text-small">
                <span className="font-semibold">
                  {fill(tr("acr.wants"), { section: sectionLabel.get(r.section_id) ?? "" })}
                </span>
                {otherSection(r.section_id, own) ? (
                  <Pill size="sm" tone="warning" label={tr("acr.other")} />
                ) : null}
                <span className="text-text-muted">
                  {own ? fill(tr("acr.own"), { section: sectionLabel.get(own) ?? "" }) : ""}
                </span>
                <Pill
                  size="sm"
                  tone={full ? "danger" : "neutral"}
                  label={`${fill(tr("acr.count"), { n, max: policy.max_per_section })}${full ? ` · ${tr("acr.full")}` : ""}`}
                />
              </div>
              {r.message ? (
                <p className="whitespace-pre-line font-body text-small text-text">{r.message}</p>
              ) : null}
              {r.phone || r.email ? (
                <p className="font-body text-caption text-text-muted">
                  {[
                    r.phone ? fill(tr("acr.phone"), { phone: r.phone }) : null,
                    r.email ? fill(tr("acr.contactEmail"), { email: r.email }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
              {tab === "pending" ? (
                <div className="flex flex-wrap items-end gap-3">
                  <ActionForm action={reviewRequest} submitLabel={tr("acr.approve")}>
                    <Hidden name="id" value={r.id} />
                    <Hidden name="approve" value="1" />
                  </ActionForm>
                  <ActionForm
                    action={reviewRequest}
                    submitLabel={tr("acr.reject")}
                    variant="danger"
                    className="min-w-60 grow"
                  >
                    <Hidden name="id" value={r.id} />
                    <Hidden name="approve" value="0" />
                    <TextField name="note" label={tr("acr.note")} />
                  </ActionForm>
                </div>
              ) : (
                <p className="font-body text-caption text-text-faint">
                  {[
                    r.reviewed_at
                      ? fill(tr("acr.reviewed"), { date: formatDate(r.reviewed_at, locale) })
                      : null,
                    r.review_note,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="font-body text-body text-text-muted">{tr("acr.none")}</p>
    );
  }

  // Assign: search signed-up students by name or email (characters that break the filter are dropped).
  const q = (sp.q ?? "").replace(/[,()%*\\]/g, " ").trim();
  const { data: found } = q
    ? await supabase
        .from("profiles")
        .select("id, full_name, email, section_id")
        .or(`full_name.ilike.%${q}%,email.ilike.%${q}%`)
        .eq("status", "active")
        .limit(10)
    : { data: null };
  const assignSection = sectionOptions.some((s) => s.value === sp.section) ? sp.section! : "";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-display font-bold">{tr("acr.title")}</h1>
        <p className="font-body text-small text-text-muted">
          {fill(tr("acr.help"), { max: policy.max_per_section })}
        </p>
      </div>
      <div className="flex gap-1 border-b border-border">{TABS.map(tabLink)}</div>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Panel title={tr(`acr.tab.${tab}` as MessageKey)}>{list}</Panel>

        <Panel title={tr("acr.assign")}>
          <div className="flex flex-col gap-4">
            <p className="font-body text-caption text-text-faint">{tr("acr.assignHelp")}</p>
            <form className="flex flex-col gap-3">
              {tab !== "pending" ? <input type="hidden" name="tab" value={tab} /> : null}
              <label className="flex flex-col gap-1">
                <span className="font-body text-caption font-semibold text-text-muted">
                  {tr("acr.section")}
                </span>
                <select name="section" defaultValue={assignSection} required className={inputClass}>
                  <option value="">—</option>
                  {sectionOptions.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-caption font-semibold text-text-muted">
                  {tr("acr.search")}
                </span>
                <input name="q" defaultValue={sp.q ?? ""} className={inputClass} />
              </label>
              <button
                type="submit"
                className="h-10 self-start rounded-button border border-border px-4 font-body text-small font-semibold text-text hover:bg-surface-raised"
              >
                {tr("acr.find")}
              </button>
            </form>

            {q && assignSection ? (
              found?.length ? (
                <ul className="flex flex-col gap-2">
                  {found.map((u) => (
                    <li key={u.id} className="flex items-center gap-3">
                      <span className="grow font-body text-small text-text">
                        {u.full_name ?? ""}
                        <span className="block text-caption text-text-muted">
                          {[u.email, u.section_id ? sectionLabel.get(u.section_id) : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <ActionForm
                        action={assignCr}
                        submitLabel={tr("acr.assignTo")}
                        variant="secondary"
                      >
                        <Hidden name="section_id" value={assignSection} />
                        <Hidden name="user_id" value={u.id} />
                      </ActionForm>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-body text-small text-text-muted">{tr("acr.noMatch")}</p>
              )
            ) : null}

            {assignSection ? (
              <ActionForm action={assignCr} submitLabel={tr("acr.assignTo")} resetOnSuccess>
                <Hidden name="section_id" value={assignSection} />
                <TextField name="email" label={tr("acr.email")} type="email" />
              </ActionForm>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
