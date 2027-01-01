import { forwardRef, useId, type SVGProps } from "react";
import { hairline, type HairlineName } from "./hairline.generated";

export type { HairlineName };
export type IconProps = Omit<SVGProps<SVGSVGElement>, "name"> & {
  size?: number | string;
  /** Hairline's filled state, for the current selection. */
  active?: boolean;
  /** Accepted for drop-in compatibility; the weight comes from the --icon-stroke token. */
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
};

/** Renders one vendored Hairline icon. Decorative unless given an aria-label. */
export const Icon = forwardRef<SVGSVGElement, IconProps & { name: HairlineName }>(function Icon(
  { name, size = 20, active = false, className, style, strokeWidth: _sw, absoluteStrokeWidth: _a, ...rest }, ref,
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [outline, solid] = hairline[name];
  // Solid drawings use a mask with a fixed id; make it unique per instance.
  const html = active ? solid.replace(/id="m(\d+)"/g, `id="${uid}m$1"`).replace(/url\(#m(\d+)\)/g, `url(#${uid}m$1)`) : outline;
  const labelled = rest["aria-label"] !== undefined;
  return <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" focusable="false" aria-hidden={labelled ? undefined : true} role={labelled ? "img" : undefined}
    className={["hl-icon", className].filter(Boolean).join(" ")} style={{ strokeWidth: "var(--icon-stroke, 1.5)", ...style }}
    dangerouslySetInnerHTML={{ __html: html }} {...rest}/>;
});

const make = (name: HairlineName, display: string) => {
  const C = forwardRef<SVGSVGElement, IconProps>((props, ref) => <Icon ref={ref} name={name} {...props}/>);
  C.displayName = display;
  return C;
};
export type AppIcon = ReturnType<typeof make>;
/** Kept so existing `LucideIcon` type imports keep working during the move to Hairline. */
export type LucideIcon = AppIcon;

// Named exports keep the old Lucide component names so call sites didn't need to change.
// The Hairline drawing each one renders is the string on the right (see docs/icons.md).
export const ArrowDown = make("arrow-down", "ArrowDown"), ArrowDownIcon = ArrowDown;
export const ArrowDownLeft = make("arrow-down-left", "ArrowDownLeft");
export const ArrowLeft = make("arrow-left", "ArrowLeft");
export const ArrowRight = make("arrow-right", "ArrowRight");
export const ArrowUpRight = make("arrow-up-right", "ArrowUpRight");
export const BarChart3 = make("bar-chart", "BarChart3");
export const Bus = make("bus", "Bus");
export const CalendarDays = make("calendar-days", "CalendarDays");
export const Check = make("check", "Check"), CheckIcon = Check;
export const ChevronDown = make("chevron-down", "ChevronDown"), ChevronDownIcon = ChevronDown;
export const ChevronLeft = make("chevron-left", "ChevronLeft");
export const ChevronRight = make("chevron-right", "ChevronRight"), ChevronRightIcon = ChevronRight;
export const ChevronUp = make("chevron-up", "ChevronUp"), ChevronUpIcon = ChevronUp;
export const CircleCheck = make("circle-check", "CircleCheck");
export const CircleDollarSign = make("circle-dollar-sign", "CircleDollarSign");
export const CircleIcon = make("circle", "Circle");
export const Clock3 = make("clock", "Clock3");
export const Coffee = make("coffee", "Coffee");
export const Copy = make("copy", "Copy");
export const CreditCard = make("credit-card", "CreditCard");
export const Download = make("download", "Download");
export const ExternalLink = make("external-link", "ExternalLink");
export const FileImage = make("file-image", "FileImage");
export const FileText = make("file", "FileText");
export const GraduationCap = make("graduation-cap", "GraduationCap");
export const GripVerticalIcon = make("grip", "GripVertical");
export const KeyRound = make("key", "KeyRound");
export const LayoutDashboard = make("layout-dashboard", "LayoutDashboard");
export const List = make("list", "List");
export const Loader2Icon = make("loader", "Loader2");
export const LogOut = make("log-out", "LogOut");
export const MessageSquare = make("message", "MessageSquare");
export const MinusIcon = make("minus", "Minus");
export const MoreHorizontal = make("more", "MoreHorizontal");
export const OctagonAlert = make("octagon-alert", "OctagonAlert");
export const PanelLeftIcon = make("sidebar", "PanelLeft");
export const Pencil = make("pencil", "Pencil");
export const Plus = make("plus", "Plus");
export const Receipt = make("receipt", "Receipt");
export const RefreshCw = make("sync", "RefreshCw");
export const Repeat2 = make("repeat", "Repeat2");
export const SearchIcon = make("search", "Search");
export const Settings2 = make("sliders", "Settings2");
export const Share2 = make("share-nodes", "Share2");
export const ShieldCheck = make("shield-check", "ShieldCheck");
export const ShoppingBasket = make("shopping-basket", "ShoppingBasket");
export const Sparkles = make("sparkles", "Sparkles");
export const Tag = make("tag", "Tag");
export const Target = make("target", "Target");
export const Trash2 = make("trash", "Trash2");
export const TrendingDown = make("trending-down", "TrendingDown");
export const TrendingUp = make("trending-up", "TrendingUp");
export const TriangleAlert = make("warning", "TriangleAlert");
export const UserRound = make("user-round", "UserRound");
export const UserRoundPlus = make("user-round-plus", "UserRoundPlus");
export const Users = make("users", "Users");
export const Utensils = make("utensils", "Utensils");
export const Wallet = make("wallet", "Wallet");
export const XIcon = make("x", "X");
export const ChevronLeftIcon = ChevronLeft;
export const MoreHorizontalIcon = MoreHorizontal;
export const CircleCheckIcon = CircleCheck;
export const TriangleAlertIcon = TriangleAlert;
export const InfoIcon = make("info", "Info");
export const OctagonXIcon = make("octagon-x", "OctagonX");
export const HandCoins = make("hand-coins", "HandCoins");
export const Split = make("split", "Split");
export const Eye = make("eye", "Eye");
export const EyeOff = make("eye-off", "EyeOff");
export const Sun = make("sun", "Sun");
export const Moon = make("moon", "Moon");
export const Lock = make("lock", "Lock");
export const Bell = make("bell", "Bell");
export const Hash = make("hash", "Hash");
export const Inbox = make("inbox", "Inbox");
export const Shield = make("shield", "Shield");
export const UserPlus = make("user-plus", "UserPlus");
export const PiggyBank = make("piggy-bank", "PiggyBank");
export const QrCode = make("qr-code", "QrCode");
export const HousePlus = make("house-plus", "HousePlus");
export const Plane = make("plane", "Plane");
export const Heart = make("heart", "Heart");
export const Briefcase = make("briefcase", "Briefcase");
export const Gift = make("gift", "Gift");
export const Crown = make("crown", "Crown");
export const BellDot = make("bell-dot", "BellDot");
export const Home = make("home", "Home");
export const History = make("history", "History");
export const CircleUser = make("circle-user", "CircleUser");
export const SettingsGear = make("settings", "SettingsGear");
// Drawn for EvenFold in the Hairline style; not part of the Hairline set.
export const FaceScan = make("face-id", "FaceScan");
export const Fingerprint = make("fingerprint", "Fingerprint");
// Shopping category. Drawn for EvenFold in the Hairline style; not part of the Hairline set.
export const ShoppingBag = make("shopping-bag", "ShoppingBag");
// Goal icons. Drawn for EvenFold in the Hairline style; not part of the Hairline set.
export const Beach = make("beach", "Beach");
export const Car = make("car", "Car");
export const Bike = make("bike", "Bike");
export const Phone = make("phone", "Phone");
export const Laptop = make("laptop", "Laptop");
export const Camera = make("camera", "Camera");
export const Gamepad = make("game", "Gamepad");
export const Health = make("health", "Health");
export const Ring = make("ring", "Ring");
export const Paw = make("paw", "Paw");
export const Music = make("music", "Music");
