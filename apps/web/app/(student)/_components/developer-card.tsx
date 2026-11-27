"use client";
/** Menu → About us: the developer's card; every link opens its platform. */
import { DEVELOPER, type DeveloperLinkKind, type MessageKey } from "@nfe/core";
import { gradientBg, Icon, type IconProps } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";

const LINKS: Record<
  DeveloperLinkKind,
  { icon: IconProps["name"]; label: MessageKey; bg: "ocean" | "sunset" | "berry" | "forest" }
> = {
  portfolio: { icon: "globe", label: "about.portfolio", bg: "forest" },
  email: { icon: "mail", label: "about.email", bg: "sunset" },
  linkedin: { icon: "linkedin", label: "about.linkedin", bg: "ocean" },
  github: { icon: "github", label: "about.github", bg: "berry" },
};

export function DeveloperCard() {
  const { tr } = useStudent();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-body text-caption font-semibold tracking-[0.06em] text-text-muted uppercase">
        {tr("about.title")}
      </h3>
      <div className="overflow-hidden rounded-card bg-surface shadow-card">
        <div
          className="relative flex items-center gap-3.5 overflow-hidden p-4 text-white"
          style={{ background: gradientBg("berry") }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -bottom-10 h-32 w-32 rounded-full bg-white/10"
          />
          <img
            src="/icons/developer.jpg"
            alt={DEVELOPER.name}
            width={64}
            height={64}
            className="h-16 w-16 shrink-0 rounded-full border-2 border-white/80 object-cover"
          />
          <div className="relative min-w-0">
            <p className="font-body text-caption font-semibold tracking-[0.06em] uppercase opacity-90">
              {tr("about.developer")}
            </p>
            <p className="font-display text-heading font-bold">{DEVELOPER.name}</p>
            <p className="font-body text-small opacity-90">{DEVELOPER.department}</p>
            <p className="font-body text-small opacity-90">{DEVELOPER.university}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 p-3">
          {DEVELOPER.links.map((l) => {
            const meta = LINKS[l.kind];
            return (
              <a
                key={l.kind}
                href={l.url}
                target={l.kind === "email" ? undefined : "_blank"}
                rel="noreferrer"
                className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-surface-raised p-2.5 transition-transform hover:-translate-y-0.5"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{ background: gradientBg(meta.bg) }}
                >
                  <Icon name={meta.icon} size={17} />
                </span>
                <span className="min-w-0">
                  <span className="block font-body text-small font-semibold text-text">
                    {tr(meta.label)}
                  </span>
                  <span className="block truncate font-body text-caption text-text-muted normal-case">
                    {l.kind === "linkedin" || l.kind === "github" ? tr("about.profile") : l.label}
                  </span>
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
