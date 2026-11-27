import { Pill } from "./pill";

export interface RoomCardProps {
  building: string;
  number: string;
  /** "Lab" */
  badge?: string;
  onClick?: () => void;
}

export function RoomCard({ building, number, badge, onClick }: RoomCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-16 w-full flex-col items-start rounded-2xl bg-surface-raised p-2.5 text-left transition-transform hover:-translate-y-0.5 hover:bg-accent-soft"
    >
      <span className="font-body text-caption text-text-muted">{building}</span>
      <span className="font-display text-heading font-bold text-text">{number}</span>
      {badge ? (
        <span className="mt-1">
          <Pill label={badge} tone="info" size="sm" />
        </span>
      ) : null}
    </button>
  );
}
