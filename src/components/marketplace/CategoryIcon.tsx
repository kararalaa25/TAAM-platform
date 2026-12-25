import {
  Briefcase,
  Clapperboard,
  Code2,
  Compass,
  GraduationCap,
  HeartHandshake,
  Megaphone,
  Palette,
  PenTool,
  Sparkles,
} from "lucide-react";

const ICON_MAP = {
  Palette,
  Clapperboard,
  Code2,
  Megaphone,
  PenTool,
  Sparkles,
  Briefcase,
  Compass,
  GraduationCap,
  HeartHandshake,
} as const;

export function CategoryIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] ?? Briefcase;
  return <Icon className={className} aria-hidden="true" />;
}
