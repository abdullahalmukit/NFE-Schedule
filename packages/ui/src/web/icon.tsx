import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  Coffee,
  DoorOpen,
  Download,
  FileText,
  Flag,
  Globe,
  GraduationCap,
  History,
  House,
  Info,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  SquareUser,
  Table,
  Trash2,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { BRAND_ICON_PATHS, type BrandIconName } from "../brand-icons";
import type { IconName } from "../icon-names";

const icons: Record<Exclude<IconName, BrandIconName>, LucideIcon> = {
  home: House,
  routine: CalendarDays,
  academics: GraduationCap,
  rooms: DoorOpen,
  menu: Menu,
  search: Search,
  download: Download,
  bell: Bell,
  user: User,
  users: Users,
  pin: MapPin,
  phone: Phone,
  mail: Mail,
  back: ArrowLeft,
  chevronRight: ChevronRight,
  chevronDown: ChevronDown,
  refresh: RefreshCw,
  alert: CircleAlert,
  contact: SquareUser,
  notes: FileText,
  check: CircleCheck,
  plus: Plus,
  grid: LayoutGrid,
  table: Table,
  info: Info,
  globe: Globe,
  trash: Trash2,
  checkAll: CheckCheck,
  logOut: LogOut,
  coffee: Coffee,
  sparkles: Sparkles,
  megaphone: Megaphone,
  clock: Clock,
  settings: Settings,
  calendar: CalendarCheck,
  book: BookOpen,
  layers: Layers,
  shield: ShieldCheck,
  history: History,
  flag: Flag,
  smartphone: Smartphone,
  sidebarClose: PanelLeftClose,
  sidebarOpen: PanelLeftOpen,
  close: X,
  dashboard: LayoutDashboard,
  arrowUpRight: ArrowUpRight,
};

export interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

/** Decorative icon; give the surrounding control an accessible label. */
export function Icon({ name, size = 20, className }: IconProps) {
  if (name === "github" || name === "linkedin") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        {BRAND_ICON_PATHS[name].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    );
  }
  const Cmp = icons[name];
  return <Cmp size={size} strokeWidth={2} className={className} aria-hidden="true" />;
}
