// Per-icon imports: Metro does not tree-shake, so importing from the package
// root would bundle every lucide icon (~2 000 modules).
import type { LucideIcon } from "lucide-react-native";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import Bell from "lucide-react-native/icons/bell";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import CheckCheck from "lucide-react-native/icons/check-check";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CircleCheck from "lucide-react-native/icons/circle-check";
import Clock from "lucide-react-native/icons/clock";
import Coffee from "lucide-react-native/icons/coffee";
import DoorOpen from "lucide-react-native/icons/door-open";
import Download from "lucide-react-native/icons/download";
import FileText from "lucide-react-native/icons/file-text";
import Globe from "lucide-react-native/icons/globe";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import House from "lucide-react-native/icons/house";
import Info from "lucide-react-native/icons/info";
import Mail from "lucide-react-native/icons/mail";
import MapPin from "lucide-react-native/icons/map-pin";
import Megaphone from "lucide-react-native/icons/megaphone";
import Menu from "lucide-react-native/icons/menu";
import Phone from "lucide-react-native/icons/phone";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import LogOut from "lucide-react-native/icons/log-out";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Search from "lucide-react-native/icons/search";
import Settings from "lucide-react-native/icons/settings";
import Sparkles from "lucide-react-native/icons/sparkles";
import SquareUser from "lucide-react-native/icons/square-user";
import Table from "lucide-react-native/icons/table";
import Trash2 from "lucide-react-native/icons/trash-2";
import User from "lucide-react-native/icons/user";
import Users from "lucide-react-native/icons/users";
import BookOpen from "lucide-react-native/icons/book-open";
import Layers from "lucide-react-native/icons/layers";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import History from "lucide-react-native/icons/history";
import Flag from "lucide-react-native/icons/flag";
import Smartphone from "lucide-react-native/icons/smartphone";
import PanelLeftClose from "lucide-react-native/icons/panel-left-close";
import PanelLeftOpen from "lucide-react-native/icons/panel-left-open";
import X from "lucide-react-native/icons/x";
import LayoutDashboard from "lucide-react-native/icons/layout-dashboard";
import ArrowUpRight from "lucide-react-native/icons/arrow-up-right";
import Svg, { Path } from "react-native-svg";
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
  color: string;
  size?: number;
}

/** Decorative icon; give the surrounding control an accessibility label. */
export function Icon({ name, color, size = 20 }: IconProps) {
  if (name === "github" || name === "linkedin") {
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {BRAND_ICON_PATHS[name].map((d) => (
          <Path key={d} d={d} />
        ))}
      </Svg>
    );
  }
  const Cmp = icons[name];
  return <Cmp size={size} color={color} strokeWidth={2} />;
}
