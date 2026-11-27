import Link from "next/link";
import { fill, hasArea, USER_STATUSES, userSearch, userTab, type UserStatus } from "@nfe/core";
import { Card, cx, Panel } from "@nfe/ui/web";
import { formatDate, getAdminContext } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "../_components/action-form";
import { Hidden, inputClass, SelectField } from "../_components/fields";
import { reviewSignup, setUserStatus } from "./actions";

type Search = { tab?: string; q?: string };

/**
 * A-13 Users (ADM-USR-1, AUTH-8): accounts by status. Pending accounts (when
 * automatic registration is off) are approved or rejected; others can be set
 * active, alumni or disabled.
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
    .select("id, full_name, email, account_type, status, created_at, sections(name, batches(code))")
    .eq("status", tab)
    .is("deleted_at", null)
    .order("created_at", { ascending: tab === "pending" })
    .limit(200);
  if (q) query = query.or(`full_name.ilike.*${q}*,email.ilike.*${q}*`);
  const { data: users } = await query;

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
                      tr(u.account_type === "faculty" ? "usr.teacher" : "usr.student"),
                      u.sections ? `${u.sections.batches?.code ?? ""}-${u.sections.name}` : null,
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
