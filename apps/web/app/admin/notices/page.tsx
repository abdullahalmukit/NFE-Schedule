import Link from "next/link";
import { fill, hasArea, NOTICE_SCOPES, type MessageKey } from "@nfe/core";
import { Card, Panel, Pill } from "@nfe/ui/web";
import { formatDate, formatDateTime, getAdminContext } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "../_components/action-form";
import { CheckboxField, Hidden, SelectField, TextArea, TextField } from "../_components/fields";
import { createNotice, deleteNotice, setNoticePinned } from "./actions";

type Search = { expired?: string };

/**
 * A-11 Notices (ADM-NT-1, NT-1): department, batch, section, lab-group and
 * course notices — create, pin / unpin, last day, delete. Pinned first.
 */
export default async function NoticesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { access, tr, locale } = await getAdminContext();
  if (!hasArea(access, "notices")) {
    return (
      <Card>
        <p className="font-body text-body text-text-muted">
          {fill(tr("md.noArea"), { area: tr("admin.area.notices") })}
        </p>
      </Card>
    );
  }
  const sp = await searchParams;
  const expired = sp.expired === "1";
  const now = new Date().toISOString();
  const supabase = await createClient();

  let list = supabase
    .from("notices")
    .select(
      "id, title, body, scope, pinned, author_role, published_at, expires_at, batches(code), sections(name, batches(code)), lab_groups(name), courses(code)",
    )
    .is("deleted_at", null)
    .order("pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(200);
  list = expired ? list.lt("expires_at", now) : list.or(`expires_at.is.null,expires_at.gt.${now}`);

  const [
    { data: notices },
    { data: batches },
    { data: sections },
    { data: groups },
    { data: courses },
  ] = await Promise.all([
    list,
    supabase.from("batches").select("id, code").eq("status", "active").is("deleted_at", null),
    supabase
      .from("sections")
      .select("id, name, batches(code, status)")
      .is("deleted_at", null)
      .range(0, 9999),
    supabase
      .from("lab_groups")
      .select("id, name, sections(name, batches(code, status))")
      .is("deleted_at", null)
      .range(0, 9999),
    supabase
      .from("courses")
      .select("id, code, title")
      .is("deleted_at", null)
      .neq("status", "archived")
      .order("code"),
  ]);

  const byLabel = (a: { label: string }, b: { label: string }) =>
    b.label.localeCompare(a.label, undefined, { numeric: true });
  const batchOptions = (batches ?? []).map((b) => ({ value: b.id, label: b.code })).sort(byLabel);
  const sectionOptions = (sections ?? [])
    .filter((s) => s.batches?.status === "active")
    .map((s) => ({ value: s.id, label: `${s.batches!.code}-${s.name}` }))
    .sort(byLabel);
  const groupOptions = (groups ?? [])
    .filter((g) => g.sections?.batches?.status === "active")
    .map((g) => ({
      value: g.id,
      label: `${g.sections!.batches!.code}-${g.sections!.name} · ${g.name}`,
    }))
    .sort(byLabel);
  const courseOptions = (courses ?? []).map((c) => ({
    value: c.id,
    label: c.title ? `${c.code} · ${c.title}` : c.code,
  }));
  const none = { value: "", label: "—" };

  const scopeLabel = (n: NonNullable<typeof notices>[number]) => {
    const section = n.sections ? `${n.sections.batches?.code ?? ""}-${n.sections.name}` : "";
    switch (n.scope) {
      case "department":
        return tr("ant.allBatches");
      case "batch":
        return fill(tr("ac.scope.batch"), { batch: n.batches?.code ?? "" });
      case "section":
        return section;
      case "lab_group":
        return `${section} · ${n.lab_groups?.name ?? ""}`;
      case "course":
        return `${n.courses?.code ?? ""} · ${section}`;
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-display font-bold">{tr("ant.title")}</h1>
        <p className="font-body text-small text-text-muted">{tr("ant.help")}</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Panel
          title={tr(expired ? "ant.expired" : "ant.active")}
          aside={
            <Link
              href={expired ? "?" : "?expired=1"}
              className="font-body text-small font-semibold text-accent"
            >
              {tr(expired ? "ant.active" : "ant.expired")}
            </Link>
          }
        >
          {notices?.length ? (
            <ul className="flex flex-col">
              {notices.map((n) => (
                <li
                  key={n.id}
                  className="flex flex-wrap items-start gap-3 border-b border-border py-3 last:border-b-0"
                >
                  <div className="min-w-0 grow font-body text-small text-text">
                    <div className="flex flex-wrap items-center gap-2">
                      {n.pinned ? <Pill size="sm" tone="accent" label={tr("ac.pinned")} /> : null}
                      <Pill size="sm" tone="neutral" label={scopeLabel(n)} />
                      <span className="font-semibold">{n.title}</span>
                    </div>
                    <p className="mt-1 line-clamp-3 whitespace-pre-line text-text-muted">
                      {n.body}
                    </p>
                    <p className="mt-1 text-caption text-text-faint">
                      {[
                        tr(`ac.by.${n.author_role}` as MessageKey),
                        formatDateTime(n.published_at, locale),
                        n.expires_at
                          ? fill(tr("ant.until"), { date: formatDate(n.expires_at, locale) })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <ActionForm
                      action={setNoticePinned}
                      submitLabel={tr(n.pinned ? "ant.unpin" : "ant.pin")}
                      variant="secondary"
                    >
                      <Hidden name="id" value={n.id} />
                      <Hidden name="pin" value={n.pinned ? "0" : "1"} />
                    </ActionForm>
                    <ActionForm
                      action={deleteNotice}
                      submitLabel={tr("ant.delete")}
                      variant="danger"
                    >
                      <Hidden name="id" value={n.id} />
                    </ActionForm>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-body text-body text-text-muted">{tr("ant.none")}</p>
          )}
        </Panel>

        <Panel title={tr("ant.new")}>
          <ActionForm action={createNotice} submitLabel={tr("ant.save")} resetOnSuccess>
            <SelectField
              name="show_in"
              label={tr("ant.showIn")}
              defaultValue="notice"
              options={(["notice", "notification"] as const).map((s) => ({
                value: s,
                label: tr(`ant.showIn.${s}`),
              }))}
            />
            <SelectField
              name="scope"
              label={tr("ant.scope")}
              defaultValue="department"
              options={NOTICE_SCOPES.map((s) => ({
                value: s,
                label: tr(`ant.scope.${s}` as MessageKey),
              }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                name="batch_id"
                label={tr("ant.batch")}
                options={[none, ...batchOptions]}
              />
              <SelectField
                name="section_id"
                label={tr("ant.section")}
                options={[none, ...sectionOptions]}
              />
              <SelectField
                name="lab_group_id"
                label={tr("ant.labGroup")}
                options={[none, ...groupOptions]}
              />
              <SelectField
                name="course_id"
                label={tr("ant.course")}
                options={[none, ...courseOptions]}
              />
            </div>
            <p className="font-body text-caption text-text-faint">{tr("ant.scopeHelp")}</p>
            <TextField name="title" label={tr("ant.titleField")} required />
            <TextArea name="body" label={tr("ant.body")} />
            <CheckboxField name="pinned" label={tr("ant.pinned")} />
            <TextField name="expires_on" label={tr("ant.expires")} type="date" />
            <p className="font-body text-caption text-text-faint">{tr("ant.expiresHelp")}</p>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
