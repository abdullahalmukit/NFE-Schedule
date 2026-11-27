import {
  fill,
  hasArea,
  isMandatory,
  newestRelease,
  RELEASE_CHANNELS,
  RELEASE_PLATFORMS,
  releaseLink,
  releaseNotes,
  type MessageKey,
} from "@nfe/core";
import { Card, Panel, Pill } from "@nfe/ui/web";
import { formatDateTime, getAdminContext } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "../_components/action-form";
import { CheckboxField, Hidden, SelectField, TextArea, TextField } from "../_components/fields";
import { createRelease, removeRelease, setReleaseMinimum } from "./actions";
import { ApkUpload } from "./apk-upload";

/**
 * A-15 App releases (ADM-REL-1, UPD-2): releases per platform and channel,
 * newest first; Add release with an uploaded APK or a store / download link.
 * Phones compare their build number with the newest release of their channel.
 */
export default async function ReleasesPage() {
  const { access, tr, locale } = await getAdminContext();
  if (!hasArea(access, "releases")) {
    return (
      <Card>
        <p className="font-body text-body text-text-muted">
          {fill(tr("md.noArea"), { area: tr("admin.area.releases") })}
        </p>
      </Card>
    );
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_releases")
    .select(
      "id, platform, channel, version_name, version_code, min_supported_code, download_path, store_url, notes, notes_bn, published_at",
    )
    .is("deleted_at", null)
    .order("version_code", { ascending: false })
    .limit(300);
  const releases = data ?? [];
  const publicUrl = (path: string) =>
    supabase.storage.from("app-releases").getPublicUrl(path).data.publicUrl;

  const groups = RELEASE_PLATFORMS.flatMap((platform) =>
    RELEASE_CHANNELS.map((channel) => ({
      platform,
      channel,
      rows: releases.filter((r) => r.platform === platform && r.channel === channel),
      newestId: newestRelease(releases, platform, channel)?.id,
    })),
  ).filter((g) => g.rows.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-display font-bold">{tr("rel.title")}</h1>
        <p className="font-body text-small text-text-muted">{tr("rel.help")}</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-6">
          {groups.length === 0 ? (
            <Panel title={tr("rel.list")}>
              <p className="font-body text-body text-text-muted">{tr("rel.none")}</p>
            </Panel>
          ) : null}
          {groups.map((g) => (
            <Panel
              key={`${g.platform}-${g.channel}`}
              title={`${tr(`rel.platform.${g.platform}` as MessageKey)} · ${tr(`rel.channel.${g.channel}` as MessageKey)}`}
            >
              <ul className="flex flex-col">
                {g.rows.map((r) => {
                  const link = releaseLink(r, publicUrl);
                  const notes = releaseNotes(r, locale);
                  return (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-start gap-3 border-b border-border py-3 last:border-b-0"
                    >
                      <div className="min-w-0 grow font-body text-small text-text">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{r.version_name}</span>
                          <Pill
                            size="sm"
                            tone="neutral"
                            label={fill(tr("rel.code"), { code: String(r.version_code) })}
                          />
                          {r.id === g.newestId ? (
                            <Pill size="sm" tone="accent" label={tr("rel.newest")} />
                          ) : null}
                          {isMandatory(r) ? (
                            <Pill size="sm" tone="warning" label={tr("rel.mandatoryPill")} />
                          ) : null}
                        </div>
                        {notes ? (
                          <p className="mt-1 line-clamp-3 whitespace-pre-line text-text-muted">
                            {notes}
                          </p>
                        ) : null}
                        <p className="mt-1 text-caption text-text-faint">
                          {formatDateTime(r.published_at, locale)}
                          {link ? (
                            <>
                              {" · "}
                              <a
                                href={link}
                                className="font-semibold text-accent hover:underline"
                                target="_blank"
                                rel="noreferrer"
                              >
                                {r.store_url ? tr("rel.link") : tr("rel.apk")}
                              </a>
                            </>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-end gap-2">
                        <ActionForm
                          action={setReleaseMinimum}
                          submitLabel={tr("rel.saveMin")}
                          variant="secondary"
                          className="flex-row items-end"
                        >
                          <Hidden name="id" value={r.id} />
                          <TextField
                            name="min_supported_code"
                            label={tr("rel.min")}
                            type="number"
                            defaultValue={r.min_supported_code}
                            className="w-28"
                          />
                        </ActionForm>
                        <ActionForm
                          action={removeRelease}
                          submitLabel={tr("rel.remove")}
                          variant="danger"
                        >
                          <Hidden name="id" value={r.id} />
                        </ActionForm>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ))}
        </div>

        <Panel title={tr("rel.new")}>
          <ActionForm action={createRelease} submitLabel={tr("rel.save")} resetOnSuccess>
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                name="platform"
                label={tr("rel.platform")}
                defaultValue="android"
                options={RELEASE_PLATFORMS.map((p) => ({
                  value: p,
                  label: tr(`rel.platform.${p}` as MessageKey),
                }))}
              />
              <SelectField
                name="channel"
                label={tr("rel.channel")}
                defaultValue="preview"
                options={RELEASE_CHANNELS.map((c) => ({
                  value: c,
                  label: tr(`rel.channel.${c}` as MessageKey),
                }))}
              />
              <TextField
                name="version_name"
                label={tr("rel.versionName")}
                placeholder="1.0.0"
                required
              />
              <TextField name="version_code" label={tr("rel.versionCode")} type="number" required />
            </div>
            <p className="font-body text-caption text-text-faint">
              {tr("rel.versionNameHelp")} {tr("rel.versionCodeHelp")}
            </p>
            <TextField name="min_supported_code" label={tr("rel.minCode")} type="number" />
            <p className="font-body text-caption text-text-faint">{tr("rel.minHelp")}</p>
            <CheckboxField name="mandatory" label={tr("rel.mandatory")} />
            <ApkUpload
              labels={{
                title: tr("rel.file"),
                choose: tr("rel.chooseFile"),
                help: tr("rel.fileHelp"),
                uploading: tr("rel.uploading"),
                uploaded: tr("rel.uploaded"),
                failed: tr("rel.uploadFailed"),
                notApk: tr("rel.notApk"),
              }}
            />
            <TextField
              name="store_url"
              label={tr("rel.storeUrl")}
              placeholder="https://play.google.com/store/apps/details?id=com.diu.nfeschedule"
            />
            <p className="font-body text-caption text-text-faint">{tr("rel.storeHelp")}</p>
            <TextArea name="notes" label={tr("rel.notes")} />
            <TextArea name="notes_bn" label={tr("rel.notesBn")} />
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
