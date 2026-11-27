import { QuickTile, type QuickTileProps } from "./quick-tile";

/** Quick-access tiles, four per row. */
export function QuickGrid({ items }: { items: QuickTileProps[] }) {
  return (
    <div className="grid grid-cols-4 gap-x-2 gap-y-3.5">
      {items.map((it) => (
        <QuickTile key={it.label} {...it} />
      ))}
    </div>
  );
}
