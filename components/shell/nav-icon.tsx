import { BadgeCheck, BriefcaseBusiness, Building2, CalendarClock, Clock3, GraduationCap, LayoutDashboard, Library, UtensilsCrossed, MessagesSquare, Trophy, type LucideProps } from 'lucide-react';
import type { NavItem } from '@/lib/site/nav';

const icons = {
  dashboard: LayoutDashboard,
  portal: BadgeCheck,
  timetable: Clock3,
  mess: UtensilsCrossed,
  academics: GraduationCap,
  vault: Library,
  exams: CalendarClock,
  careers: BriefcaseBusiness,
  campus: Building2,
  community: MessagesSquare,
  hackathons: Trophy,
} as const;

export function NavIcon({ name, ...props }: { name: NavItem['icon'] } & LucideProps) {
  const Icon = icons[name];
  return <Icon aria-hidden="true" {...props} />;
}
