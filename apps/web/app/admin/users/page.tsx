import Link from "next/link";
import { fill, hasArea, USER_STATUSES, userSearch, userTab, type UserStatus } from "@nfe/core";
import { Card, cx, Panel } from "@nfe/ui/web";
import { formatDate, getAdminContext } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "../_components/action-form";
import { Hidden, inputClass, SelectField } from "../_components/fields";
import { reviewSignup, setUserStatus, updateUser } from "./actions";

type Search = { tab?: string; q?: string };

/**
 * A-13 Users (ADM-USR-1, AUTH-8): accounts by status. Pending accounts (when
 * automatic registration is off) are approved or rejected; others can be set
 * active, alumni or disabled, and edited: account type, section / lab group,
 * faculty link.
 */
export default async function UsersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { access, tr, locale } = await getAdminContext();
  if (!hasArea(access, "users")) {
    return (
      <Card>
        <p className="font-body text-body text-text-muted">
          {fill(tr("md.noArea"), { area: tr("admin.nav.users") })}
        </p>
      </Card>
    );
  }
  const sp = await searchParams;
  const tab = userTab(sp.tab);
  const q = userSearch(sp.q);
  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select(
      "id, full_name, email, account_type, status, created_at, section_id, lab_group_id, faculty_id, sections(name, batches(code)), faculty(initial)",
    )
    .eq("status", tab)
    .is("deleted_at", null)
    .order("created_at", { ascending: tab === "pending" })
    .limit(200);
  if (q) query = query.or(`full_name.ilike.*${q}*,email.ilike.*${q}*`);
  const [{ data: users }, { data: sections }, { data: labs }, { data: faculty }] =
    await Promise.all([
      query,
      // Archived rows too: an account may still point at one (kept below).
      supabase.from("sections").select("id, name, status, deleted_at, batches(code)"),
      supabase.from("lab_groups").select("id, name, section_id, status, deleted_at"),
      supabase.from("faculty").select("id, initial, full_name, deleted_at").order("initial"),
    ]);

  // Options: active records plus any archived one a listed account still uses,
  // so saving the form never drops a value the admin did not change.
  const used = new Set(
    (users ?? []).flatMap((u) => [u.section_id, u.lab_group_id, u.faculty_id].filter(Boolean)),
  );
  const keep = (x: { id: string; status?: string; deleted_at: string | null }) =>
    (!x.deleted_at && (x.status ?? "active") === "active") || used.has(x.id);
  const archived = (x: { status?: string; deleted_at: string | null }, label: string) =>
    !x.deleted_at && (x.status ?? "active") === "active"
      ? label
      : fill(tr("usr.archived"), { name: label });

  const sectionLabel = (x: { name: string; batches: { code: string } | null }) =>
    `${x.batches?.code ?? ""}-${x.name}`;
  const none = { value: "", label: tr("usr.noneOption") };
  const sectionOptions = [
    none,
    ...(sections ?? [])
      .filter(keep)
      .map((x) => ({ value: x.id, label: archived(x, sectionLabel(x)) }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
  ];
  const sectionName = new Map(sectionOptions.map((o) => [o.value, o.label]));
  const labOptions = [
    none,
    ...(labs ?? [])
      .filter(keep)
      .map((x) => ({
        value: x.id,
        label: archived(x, `${sectionName.get(x.section_id) ?? ""} · ${x.name}`),
      }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
  ];
  const facultyOptions = [
    none,
    ...(faculty ?? []).filter(keep).map((x) => ({
      value: x.id,
      label: archived(x, x.full_name ? `${x.initial} — ${x.full_name}` : x.initial),
    })),
  ];
  const typeOptions = (["student", "faculty", "staff"] as const).map((t) => ({
    value: t,
    label: tr(`usr.type.${t}`),
  }));

  const href = (s: UserStatus) => `/admin/users?tab=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const statusOptions = (["active", "alumni", "disabled"] as const).map((s) => ({
    value: s,
    label: tr(`usr.tab.${s}`),
  }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-display font-bold">{tr("usr.title")}</h1>
        <p className="font-body text-small text-text-muted">{tr("usr.help")}</p>
      </div>
      <form className="flex gap-2" action="/admin/users">
        <input type="hidden" name="tab" value={tab} />
        <input
          name="q"
          defaultValue={q}
          placeholder={tr("usr.search")}
          aria-label={tr("usr.search")}
          type="search"
          className={inputClass}
        />
        <button
          type="submit"
          className="h-10 shrink-0 rounded-xl border border-border px-4 font-body text-small font-semibold"
        >
          {tr("usr.searchButton")}
        </button>
      </form>
      <div className="flex gap-1 border-b border-border">
        {USER_STATUSES.map((s) => (
          <Link
            key={s}
            href={href(s)}
            aria-current={tab === s ? "page" : undefined}
            className={cx(
              "-mb-px border-b-2 px-4 py-2 font-body text-body font-semibold",
              tab === s
                ? "border-accent text-text"
                : "border-transparent text-text-muted hover:text-text",
            )}
          >
            {tr(`usr.tab.${s}`)}
          </Link>
        ))}
      </div>
      <Panel title={tr(`usr.tab.${tab}`)}>
        {users?.length ? (
          <ul className="flex flex-col">
            {users.map((u) => (
              <li
                key={u.id}
                className="flex flex-wrap items-end justify-between gap-3 border-b border-border py-3 last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="font-body text-body font-semibold">{u.full_name || u.email}</p>
                  <p className="font-body text-caption text-text-muted">
                    {[
                      u.email,
                      tr(`usr.type.${u.account_type}`),
                      u.sections ? sectionLabel(u.sections) : null,
                      u.faculty ? fill(tr("usr.linked"), { initial: u.faculty.initial }) : null,
                      fill(tr("usr.joined"), { date: formatDate(u.created_at, locale) }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {tab === "pending" ? (
                  <div className="flex gap-3">
                    <ActionForm action={reviewSignup} submitLabel={tr("usr.approve")}>
                      <Hidden name="id" value={u.id} />
                      <Hidden name="approve" value="1" />
                    </ActionForm>
                    <ActionForm
                      action={reviewSignup}
                      submitLabel={tr("usr.reject")}
                      variant="danger"
                    >
                      <Hidden name="id" value={u.id} />
                      <Hidden name="approve" value="0" />
                    </ActionForm>
                  </div>
                ) : (
                  <ActionForm
                    action={setUserStatus}
                    submitLabel={tr("usr.setStatus")}
                    variant="secondary"
                  >
                    <Hidden name="id" value={u.id} />
                    <SelectField
                      name="status"
                      label={tr("usr.title")}
                      defaultValue={u.status}
                      options={statusOptions}
                    />
                  </ActionForm>
                )}
                {tab === "pending" ? null : (
                  <details className="w-full">
                    <summary className="cursor-pointer font-body text-small font-semibold text-accent">
                      {tr("usr.edit")}
                    </summary>
                    <div className="mt-3">
                      <ActionForm action={updateUser} submitLabel={tr("usr.save")}>
                        <Hidden name="id" value={u.id} />
                        <div className="grid gap-3 sm:grid-cols-2">
                          <SelectField
                            name="account_type"
                            label={tr("usr.type")}
                            defaultValue={u.account_type}
                            options={typeOptions}
                          />
                          <SelectField
                            name="faculty_id"
                            label={tr("usr.faculty")}
                            defaultValue={u.faculty_id}
                            options={facultyOptions}
                          />
                          <SelectField
                            name="section_id"
                            label={tr("usr.section")}
                            defaultValue={u.section_id}
                            options={sectionOptions}
                          />
                          <SelectField
                            name="lab_group_id"
                            label={tr("usr.lab")}
                            defaultValue={u.lab_group_id}
                            options={labOptions}
                          />
                        </div>
                        <p className="font-body text-caption text-text-muted">
                          {tr("usr.editHelp")}
                        </p>
                      </ActionForm>
                    </div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="font-body text-body text-text-muted">{tr("usr.none")}</p>
        )}
      </Panel>
    </div>
  );
}
