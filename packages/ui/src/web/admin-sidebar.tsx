import type { ComponentType, ReactNode } from "react";
import type { IconName } from "../icon-names";
import { cx } from "./cx";
import { Icon } from "./icon";
import { Logo } from "./logo";

export interface AdminLinkProps {
  href: string;
  className?: string;
  title?: string;
  "aria-current"?: "page";
  onClick?: () => void;
  children: ReactNode;
}

/** Link element used by the admin shell (Next.js passes its Link; default <a>). */
export type AdminLinkComponent = ComponentType<AdminLinkProps>;

export interface AdminSidebarItem {
  href: string;
  label: string;
  icon: IconName;
  active?: boolean;
}

export interface AdminSidebarGroup {
  /** "Master data"; none for the first group (Dashboard). */
  label?: string;
  items: AdminSidebarItem[];
}

export interface AdminSidebarAction {
  label: string;
  icon: IconName;
  /** A link when set, otherwise a button calling onClick. */
  href?: string;
  onClick?: () => void;
}

export interface AdminSidebarProps {
  /** "NFE Schedule" */
  appName: string;
  /** "Admin", shown in accent. */
  areaLabel: string;
  homeHref?: string;
  groups: AdminSidebarGroup[];
  /** Icon rail: icons only, labels as tooltips. */
  collapsed?: boolean;
  navLabel?: string;
  /** Control at the right of the brand row, e.g. the drawer's close button. */
  headerAction?: ReactNode;
  /** Rows under the menu: "Back to the app", collapse toggle. */
  footer?: AdminSidebarAction[];
  linkComponent?: AdminLinkComponent;
  /** Called when a link is followed (the mobile drawer closes). */
  onNavigate?: () => void;
}

const DefaultLink: AdminLinkComponent = ({ children, ...rest }) => <a {...rest}>{children}</a>;

function rowClass(active: boolean, collapsed: boolean) {
  return cx(
    "flex w-full items-center gap-3 rounded-xl font-body text-small font-semibold transition-colors",
    "focus-visible:outline-2 focus-visible:outline-accent",
    collapsed ? "h-10 justify-center" : "px-3 py-2",
    active
      ? "bg-accent-soft text-accent"
      : "text-text-muted hover:bg-surface-raised hover:text-text",
  );
}

function RowContent({
  icon,
  label,
  collapsed,
}: {
  icon: IconName;
  label: string;
  collapsed: boolean;
}) {
  return (
    <>
      <Icon name={icon} size={20} className="shrink-0" />
      <span className={collapsed ? "sr-only" : "truncate"}>{label}</span>
    </>
  );
}

/** Admin side menu: brand, grouped section links with icons, footer rows. */
export function AdminSidebar({
  appName,
  areaLabel,
  homeHref = "/admin",
  groups,
  collapsed = false,
  navLabel,
  headerAction,
  footer = [],
  linkComponent: L = DefaultLink,
  onNavigate,
}: AdminSidebarProps) {
  return (
    <div className="flex h-full flex-col bg-surface">
      <div
        className={cx(
          "flex h-16 shrink-0 items-center gap-3 border-b border-border",
          collapsed ? "justify-center px-2" : "px-4",
        )}
      >
        <L
          href={homeHref}
          onClick={onNavigate}
          title={collapsed ? `${appName} ${areaLabel}` : undefined}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          <Logo size={32} />
          {collapsed ? null : (
            <span className="truncate font-display text-heading font-bold text-text">
              {appName} <span className="text-accent">{areaLabel}</span>
            </span>
          )}
        </L>
        {headerAction}
      </div>

      <nav
        aria-label={navLabel}
        className="flex-1 overflow-y-auto px-3 py-4 [scrollbar-width:thin]"
      >
        {groups.map((g, gi) => (
          <div key={g.label ?? gi} className={gi ? "mt-4" : undefined}>
            {g.label && !collapsed ? (
              <p className="px-3 pb-2 font-body text-caption font-semibold uppercase tracking-wider text-text-faint">
                {g.label}
              </p>
            ) : null}
            {g.label && collapsed ? (
              <div className="mx-2 mb-3 border-t border-border" aria-hidden="true" />
            ) : null}
            <ul className="flex flex-col gap-1">
              {g.items.map((i) => (
                <li key={i.href}>
                  <L
                    href={i.href}
                    onClick={onNavigate}
                    title={collapsed ? i.label : undefined}
                    aria-current={i.active ? "page" : undefined}
                    className={rowClass(Boolean(i.active), collapsed)}
                  >
                    <RowContent icon={i.icon} label={i.label} collapsed={collapsed} />
                  </L>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {footer.length ? (
        <div className="flex shrink-0 flex-col gap-1 border-t border-border p-3">
          {footer.map((f) =>
            f.href ? (
              <L
                key={f.label}
                href={f.href}
                title={collapsed ? f.label : undefined}
                className={rowClass(false, collapsed)}
              >
                <RowContent icon={f.icon} label={f.label} collapsed={collapsed} />
              </L>
            ) : (
              <button
                key={f.label}
                type="button"
                onClick={f.onClick}
                title={collapsed ? f.label : undefined}
                className={rowClass(false, collapsed)}
              >
                <RowContent icon={f.icon} label={f.label} collapsed={collapsed} />
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
