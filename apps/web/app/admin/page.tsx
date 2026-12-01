import Link from "next/link";
import { fill, hasArea, type MessageKey } from "@nfe/core";
import type { IconName, Tone } from "@nfe/ui";
import { gradientBg, Icon, Panel, Pill, ProgressBar, StatCard, toneClass } from "@nfe/ui/web";
import { formatDate, getAdminContext } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

interface Dashboard {
  semester: { id: string; name: string } | null;
  version: { id: string; label: string; effective_from: string | null } | null;
  students_by_batch: { batch: string; students: number }[];
  students_without_section: number;
  pending_signups: number;
  pending_cr_requests: number;
  open_reports: number;
  admins: number;
}

interface Counter {
  key: string;
  value: number;
  label: MessageKey;
  icon: IconName;
  tone: Tone;
  /** Link to the page that handles it; null when this admin cannot open it. */
  href: string | null;
}

/** A-0 Dashboard: active semester and version, what needs attention, counts, quick actions. */
export default async function AdminDashboard() {
  const { access, tr, locale } = await getAdminContext();
  const supabase = await createClient();
  const canRoutine = hasArea(access, "routine");

  const [{ data }, drafts, uploads] = await Promise.all([
    supabase.rpc("admin_dashboard"),
    canRoutine
      ? supabase
          .from("routine_versions")
          .select("id", { count: "exact", head: true })
          .eq("status", "draft")
          .is("deleted_at", null)
      : null,
    canRoutine
      ? supabase
          .from("import_runs")
          .select("id", { count: "exact", head: true })
          .eq("kind", "routine")
          .eq("status", "parsed")
      : null,
  ]);
  const d = data as unknown as Dashboard | null; // jsonb from admin_dashboard(), shape above
  const routineReview = (drafts?.count ?? 0) + (uploads?.count ?? 0);

  const counters: Counter[] = [
    {
      key: "signups",
      value: d?.pending_signups ?? 0,
      label: "dash.pendingSignups",
      icon: "users",
      tone: "warning",
      href: hasArea(access, "users") ? "/admin/users?tab=pending" : null,
    },
    {
      key: "cr",
      value: d?.pending_cr_requests ?? 0,
      label: "dash.pendingCr",
      icon: "academics",
      tone: "info",
      href: hasArea(access, "cr") ? "/admin/cr-requests" : null,
    },
    {
      key: "reports",
      value: d?.open_reports ?? 0,
      label: "dash.openReports",
      icon: "flag",
      tone: "danger",
      href: hasArea(access, "reports") ? "/admin/reports" : null,
    },
  ];
  const routineCounter: Counter = {
    key: "routine",
    value: routineReview,
    label: "dash.routineReview",
    icon: "routine",
    tone: "purple",
    href: canRoutine ? "/admin/routine" : null,
  };
  const attention = [...counters, routineCounter].filter((c) => c.href && c.value > 0);
  const stats: Counter[] = [
    ...counters,
    {
      key: "admins",
      value: d?.admins ?? 0,
      label: "dash.admins",
      icon: "shield",
      tone: "accent",
      href: access?.isMain ? "/admin/admins" : null,
    },
  ];

  const quick: { href: string; label: MessageKey; icon: IconName; show: boolean }[] = [
    { href: "/admin/routine", label: "dash.qImport", icon: "download", show: canRoutine },
    {
      href: "/admin/notices",
      label: "dash.qNotice",
      icon: "megaphone",
      show: hasArea(access, "notices"),
    },
    {
      href: "/admin/cr-requests",
      label: "dash.qCr",
      icon: "academics",
      show: hasArea(access, "cr"),
    },
    { href: "/admin/admins", label: "dash.qAdmins", icon: "shield", show: Boolean(access?.isMain) },
  ];

  const batches = d?.students_by_batch ?? [];
  const total = batches.reduce((n, b) => n + b.students, 0);
  const most = Math.max(1, ...batches.map((b) => b.students));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-display font-bold">{tr("dash.title")}</h1>
        <p className="mt-1 font-body text-body text-text-muted">{tr("dash.subtitle")}</p>
      </div>

      <section
        className="relative animate-shimmer overflow-hidden rounded-card p-6 text-white shadow-card"
        style={{ background: gradientBg("hero"), backgroundSize: "200% 200%" }}
      >
        <div className="grid gap-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div>
            <p className="font-body text-small font-semibold opacity-80">{tr("dash.semester")}</p>
            <p className="mt-1 font-display text-title font-bold">
              {d?.semester?.name ?? tr("dash.noSemester")}
            </p>
          </div>
          <div>
            <p className="font-body text-small font-semibold opacity-80">{tr("dash.version")}</p>
            <p className="mt-1 font-display text-title font-bold">
              {d?.version
                ? fill(tr("dash.versionLabel"), {
                    label: d.version.label,
                    date: d.version.effective_from
                      ? formatDate(d.version.effective_from, locale)
                      : "—",
                  })
                : tr("dash.noVersion")}
            </p>
          </div>
          {canRoutine ? (
            <Link
              href="/admin/routine"
              className="inline-flex items-center gap-2 justify-self-start rounded-button bg-white/15 px-4 py-2.5 font-body text-small font-semibold backdrop-blur hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
            >
              {tr("dash.openRoutine")}
              <Icon name="arrowUpRight" size={16} />
            </Link>
          ) : null}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => {
          const card = (
            <StatCard value={String(s.value)} label={tr(s.label)} icon={s.icon} iconTone={s.tone} />
          );
          return s.href ? (
            <Link
              key={s.key}
              href={s.href}
              className="rounded-card transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-accent"
            >
              {card}
            </Link>
          ) : (
            <div key={s.key}>{card}</div>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Panel
          title={tr("dash.studentsByBatch")}
          aside={
            total > 0 ? (
              <Pill
                tone="accent"
                label={fill(tr("dash.totalStudents"), { count: String(total) })}
              />
            ) : undefined
          }
        >
          {batches.length > 0 && d ? (
            <ul className="flex flex-col gap-4">
              {batches.map((b) => (
                <li key={b.batch}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 font-body text-small">
                    <span className="font-semibold text-text">{b.batch}</span>
                    <span className="text-text-muted">{b.students}</span>
                  </div>
                  <ProgressBar
                    value={b.students / most}
                    color="var(--nfe-accent)"
                    track="var(--nfe-surface-raised)"
                    height={8}
                    label={b.batch}
                  />
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-3 border-t border-border pt-3 font-body text-small">
                <span className="text-text-muted">{tr("dash.withoutSection")}</span>
                <span className="font-semibold text-text">{d.students_without_section}</span>
              </li>
            </ul>
          ) : (
            <p className="font-body text-body text-text-muted">{tr("dash.noStudents")}</p>
          )}
        </Panel>

        <div className="flex flex-col gap-4">
          <Panel title={tr("dash.attention")}>
            {attention.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {attention.map((a) => (
                  <li key={a.key}>
                    <Link
                      href={a.href ?? "/admin"}
                      className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${toneClass[a.tone]}`}
                      >
                        <Icon name={a.icon} size={18} />
                      </span>
                      <span className="min-w-0 flex-1 font-body text-small font-semibold text-text">
                        {tr(a.label)}
                      </span>
                      <Pill tone={a.tone} size="sm" label={String(a.value)} />
                      <Icon name="chevronRight" size={16} className="shrink-0 text-text-faint" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 font-body text-body text-text-muted">
                <Icon name="check" size={20} className="shrink-0 text-accent" />
                {tr("dash.allClear")}
              </p>
            )}
          </Panel>

          {quick.some((q) => q.show) ? (
            <Panel title={tr("dash.quick")}>
              <div className="grid gap-2 sm:grid-cols-2">
                {quick
                  .filter((q) => q.show)
                  .map((q) => (
                    <Link
                      key={q.href}
                      href={q.href}
                      className="flex items-center gap-3 rounded-xl border border-border px-3 py-3 font-body text-small font-semibold text-text hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <Icon name={q.icon} size={18} className="shrink-0 text-accent" />
                      {tr(q.label)}
                    </Link>
                  ))}
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
