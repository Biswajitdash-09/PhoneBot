import {
  Phone,
  Delete,
  Volume2,
  VolumeX,
  History,
  Download,
  X,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
  BookOpen,
  Briefcase,
  Smile,
  WifiOff,
  MessageSquare,
  RefreshCw,
  TriangleAlert,
  LayoutGrid,
  Signal,
  BatteryFull,
  Wifi,
  Grip,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

type IconSize = "xs" | "sm" | "md" | "lg" | "xl";

export type IconProps = Omit<LucideProps, "size" | "ref"> & { size?: IconSize };

/** Wraps a Lucide icon so sizing keeps coming from the `.icon-*` token classes. */
function withTokens(Glyph: LucideIcon) {
  return function TokenIcon({ size = "md", className, ...rest }: IconProps) {
    const classes = ["icon", `icon-${size}`, className].filter(Boolean).join(" ");
    return <Glyph aria-hidden="true" focusable="false" strokeWidth={1.8} className={classes} {...rest} />;
  };
}

export const PhoneIcon = withTokens(Phone);
export const BackspaceIcon = withTokens(Delete);
export const VolumeOnIcon = withTokens(Volume2);
export const VolumeOffIcon = withTokens(VolumeX);
export const HistoryIcon = withTokens(History);
export const InstallIcon = withTokens(Download);
export const CloseIcon = withTokens(X);
export const ChevronRightIcon = withTokens(ChevronRight);
export const ArrowLeftIcon = withTokens(ArrowLeft);
export const ArrowRightIcon = withTokens(ArrowRight);
export const CheckIcon = withTokens(Check);
export const SparklesIcon = withTokens(Sparkles);
export const BookIcon = withTokens(BookOpen);
export const BriefcaseIcon = withTokens(Briefcase);
export const SmileIcon = withTokens(Smile);
export const WifiOffIcon = withTokens(WifiOff);
export const MessageIcon = withTokens(MessageSquare);
export const RefreshIcon = withTokens(RefreshCw);
export const AlertIcon = withTokens(TriangleAlert);
export const GridIcon = withTokens(LayoutGrid);
export const SignalIcon = withTokens(Signal);
export const BatteryIcon = withTokens(BatteryFull);
export const WifiIcon = withTokens(Wifi);
export const KeypadIcon = withTokens(Grip);
