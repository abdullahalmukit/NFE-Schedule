import { View } from "react-native";
import { QuickTile, type QuickTileProps } from "./quick-tile";

/** Rows of quick tiles, `columns` per row (empty cells keep the grid even). */
export function QuickGrid({ items, columns = 4 }: { items: QuickTileProps[]; columns?: number }) {
  const rows: QuickTileProps[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={{ gap: 14 }}>
      {rows.map((row) => (
        <View key={row[0]!.label} style={{ flexDirection: "row", gap: 8 }}>
          {row.map((it) => (
            <QuickTile key={it.label} {...it} />
          ))}
          {Array.from({ length: columns - row.length }, (_, i) => (
            <View key={i} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
