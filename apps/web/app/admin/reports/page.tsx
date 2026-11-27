import Link from "next/link";
import {
  fill,
  formatRange,
  hasArea,
  readSetting,
  REPORT_STATUSES,
  reportLinks,
  reportsOn,
  type FeatureFlagRow,
  type MessageKey,
  type ReportStatus,
} from "@nfe/core";
import { Card, cx, InfoBanner, Panel, Pill } from "@nfe/ui/web";
import { formatDate, getAdminContext } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "../_components/action-form";
import { Hidden } from "../_components/fields";
import { setReportStatus } from "./actions";

type Search = { tab?: string };

const KIND_TONE = {
  wrong_room: "warning",
  wrong_time: "warning",
  wrong_teacher: "warning",
  missing_class: "danger",
  other: "neutral",
} as const;

/**
 * A-14 Reports (ADM-REP-1): wrong information reported from the class sheet
 * (ME-6), by status. Each report shows the class as it was reported, links to
 * where it is fixed (routine version, the editor for a draft, a class change
 * for a coming date) and lets the admin mark it fixed, dismiss or reopen it.
 */
export default async function ReportsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { access, tr, locale } = await getAdminContext();
  if (!hasArea(access, "reports")) {
    return (
      <Card>
        <p className="font-body text-body text-text-muted">
          {fill(tr("md.noArea"), { area: tr("admin.area.reports") })}
        </p>
      </Card>
    );
  }
  const sp = await searchParams;
  const tab: ReportStatus = (REPORT_STATUSES as readonly string[]).includes(sp.tab ?? "")
    ? (sp.tab as ReportStatus)
    : "open";
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ data: reports }, { data: supportRow }, { data: flags }] = await Promise.all([
    supabase
      .from("issue_reports")
      .select(
        `id, kind, message, status, class_date, created_at, resolved_at,
         reporter:profiles!issue_reports_user_id_fkey(full_name, email),
         resolver:profiles!issue_reports_resolved_by_fkey(full_name),
         class_slots(id, version_id, day, section_id, faculty_id, routine_versions(status),
           sections(name, batches(code)), courses(code, title), rooms(number, buildings(code)),
           time_slots(start_time, end_time)),
         class_exceptions(id, date, section_id, faculty_id, new_start, new_end,
           sections(name, batches(code)), courses(code, title), rooms(number, buildings(code)),
           time_slots(start_time, end_time))`,
      )
      .eq("status", tab)
      .order("created_at", { ascending: tab === "open" })
      .limit(200),
    supabase.from("app_settings").select("value").eq("key", "support").maybeSingle(),
    supabase.from("feature_flags").select("key, enabled, deleted_at"),
  ]);
  const studentsCanReport = reportsOn(
    (flags ?? []) as FeatureFlagRow[],
    readSetting("support", supportRow?.value),
  );
  // Teacher initials from the public view (the faculty table holds private contact details).
  const facultyIds = [
    ...new Set(
      (reports ?? [])
        .map((r) => r.class_slots?.faculty_id ?? r.class_exceptions?.faculty_id)
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  const { data: teachers } = facultyIds.length
    ? await supabase.from("faculty_public").select("id, initial").in("id", facultyIds)
    : { data: [] };
  const initial = new Map((teachers ?? []).map((f) => [f.id, f.initial] as const));

  const tabLink = (s: ReportStatus) => (
    <Link
      key={s}
      href={s === "open" ? "/admin/reports" : `/admin/reports?tab=${s}`}
      aria-current={tab === s ? "page" : undefined}
      className={cx(
        "-mb-px border-b-2 px-4 py-2 font-body text-body font-semibold",
        tab === s
          ? "border-accent text-text"
          : "border-transparent text-text-muted hover:text-text",
      )}
    >
      {tr(`arp.tab.${s}`)}
    </Link>
  );

  const linkClass = "font-body text-small font-semibold text-accent hover:underline";

  const list = reports?.length ? (
    <ul className="flex flex-col">
      {reports.map((r) => {
        const slot = r.class_slots;
        const exc = r.class_exceptions;
        const cls = slot ?? exc;
        const section = cls?.sections;
        const sectionLabel = section ? `${section.batches?.code ?? ""}-${section.name}` : "";
        const room = cls?.rooms
          ? [cls.rooms.buildings?.code, cls.rooms.number].filter(Boolean).join("-")
          : null;
        const start = slot?.time_slots?.start_time ?? exc?.new_start ?? exc?.time_slots?.start_time;
        const end = slot?.time_slots?.end_time ?? exc?.new_end ?? exc?.time_slots?.end_time;
        const teacher = initial.get(cls?.faculty_id ?? "") ?? null;
        const links = reportLinks({
          versionId: slot?.version_id ?? null,
          versionStatus: slot?.routine_versions?.status ?? null,
          classSlotId: slot?.id ?? null,
          batchCode: section?.batches?.code ?? null,
          sectionName: section?.name ?? null,
          sectionId: cls?.section_id ?? null,
          date: r.class_date,
          today,
        });
        return (
          <li
            key={r.id}
            className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0"
          >
            <div className="flex flex-wrap items-center gap-2 font-body text-small text-text">
              <Pill
                size="sm"
                tone={KIND_TONE[r.kind as keyof typeof KIND_TONE] ?? "neutral"}
                label={tr(`rep.kind.${r.kind}` as MessageKey)}
              />
              {cls ? (
                <span className="font-semibold">
                  {[cls.courses?.code, cls.courses?.title, sectionLabel]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              ) : (
                <span className="text-text-muted">{tr("arp.gone")}</span>
              )}
              {exc && !slot ? <Pill size="sm" tone="accent" label={tr("arp.makeup")} /> : null}
            </div>
            <p className="font-body text-caption text-text-muted">
              {[
                r.class_date
                  ? fill(tr("arp.classOn"), { date: formatDate(r.class_date, locale) })
                  : null,
                slot ? tr(`day.${slot.day}` as MessageKey) : null,
                start && end
                  ? formatRange(start.slice(0, 5), end.slice(0, 5), "file", locale)
                  : null,
                room,
                teacher,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {r.message ? (
              <p className="whitespace-pre-line font-body text-small text-text">{r.message}</p>
            ) : null}
            <p className="font-body text-caption text-text-faint">
              {[
                fill(tr("arp.reportedOn"), { date: formatDate(r.created_at, locale) }),
                r.reporter?.full_name,
                r.reporter?.email,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              {links.editor ? (
                <Link href={links.editor} className={linkClass}>
                  {tr("arp.openEditor")}
                </Link>
              ) : links.version ? (
                <Link href={links.version} className={linkClass}>
                  {tr("arp.openVersion")}
                </Link>
              ) : null}
              {links.exception ? (
                <Link href={links.exception} className={linkClass}>
                  {tr("arp.classChange")}
                </Link>
              ) : null}
            </div>
            {tab === "open" ? (
              <div className="flex flex-wrap items-end gap-3">
                <ActionForm action={setReportStatus} submitLabel={tr("arp.fix")}>
                  <Hidden name="id" value={r.id} />
                  <Hidden name="status" value="fixed" />
                </ActionForm>
                <ActionForm
                  action={setReportStatus}
                  submitLabel={tr("arp.dismiss")}
                  variant="danger"
                >
                  <Hidden name="id" value={r.id} />
                  <Hidden name="status" value="dismissed" />
                </ActionForm>
              </div>
            ) : (
              <div className="flex flex-wrap items-end gap-3">
                <p className="grow font-body text-caption text-text-faint">
                  {r.resolved_at
                    ? fill(tr("arp.resolved"), {
                        status: tr(`arp.tab.${tab}`),
                        date: formatDate(r.resolved_at, locale),
                        name: r.resolver?.full_name ?? "—",
                      })
                    : ""}
                </p>
                <ActionForm
                  action={setReportStatus}
                  submitLabel={tr("arp.reopen")}
                  variant="secondary"
                >
                  <Hidden name="id" value={r.id} />
                  <Hidden name="status" value="open" />
                </ActionForm>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="font-body text-body text-text-muted">{tr("arp.none")}</p>
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-display font-bold">{tr("arp.title")}</h1>
        <p className="font-body text-small text-text-muted">{tr("arp.help")}</p>
      </div>
      {!studentsCanReport ? <InfoBanner icon="alert" tone="warning" title={tr("arp.off")} /> : null}
      <div className="flex gap-1 border-b border-border">{REPORT_STATUSES.map(tabLink)}</div>
      <Panel title={tr(`arp.tab.${tab}`)}>{list}</Panel>
    </div>
  );
}
