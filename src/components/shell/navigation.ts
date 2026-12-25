import { ArrowLeftRight, CalendarRange, ChartColumn, House, Route, Settings, Siren, Users, Webhook } from "lucide-react";

export const destinations = [
  { href: "/", label: "Home", icon: House },
  { href: "/incidents", label: "Incidents", icon: Siren },
  { href: "/schedules", label: "Schedules", icon: CalendarRange },
  { href: "/swaps", label: "Swaps and time off", icon: ArrowLeftRight },
  { href: "/escalation-policies", label: "Escalation policies", icon: Route },
  { href: "/services", label: "Services", icon: Webhook },
  { href: "/analytics", label: "Analytics", icon: ChartColumn },
  { href: "/teams", label: "Teams", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export type Destination = (typeof destinations)[number];

export const isCurrent = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
