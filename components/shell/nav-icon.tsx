import { BadgeCheck, BarChart3, BriefcaseBusiness, DoorOpen, Building2, CalendarClock, CalendarDays, Clock3, GraduationCap, LayoutDashboard, Library, UtensilsCrossed, MessagesSquare, NotebookPen, PartyPopper, Trophy, type LucideProps } from 'lucide-react';
import type { NavItem } from '@/lib/site/nav';

const icons = {
  dashboard: LayoutDashboard,
  portal: BadgeCheck,
  timetable: Clock3,
  mess: UtensilsCrossed,
  calendar: CalendarDays,
  academics: GraduationCap,
  vault: Library,
  exams: CalendarClock,
  placements: BarChart3,
  careers: BriefcaseBusiness,
  campus: Building2,
  community: MessagesSquare,
  hackathons: Trophy,
  classroom: NotebookPen,
  rooms: DoorOpen,
  events: PartyPopper,
} as const;

export function NavIcon({ name, ...props }: { name: NavItem['icon'] } & LucideProps) {
  const Icon = icons[name];
  return <Icon aria-hidden="true" {...props} />;
}
