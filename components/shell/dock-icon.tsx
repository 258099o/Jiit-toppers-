import type { NavItem } from '@/lib/site/nav';

export type DockIconName = NavItem['icon'] | 'home' | 'more';

export function DockIcon({ name, active = false }: { name: DockIconName; active?: boolean }) {
  const fillOpacity = active ? 0.24 : 0.1;
  const props = {
    viewBox: '0 0 24 24',
    width: 20,
    height: 20,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: active ? 1.95 : 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    className: active ? 'dock-svg is-active' : 'dock-svg',
  };

  switch (name) {
    case 'home':
      return (
        <svg {...props}>
          <path d="M4 10V6h3v2h3V5h4v3h3V6h3v4l-1.5 2V20H5.5v-8L4 10Z" fill="currentColor" fillOpacity={fillOpacity} />
          <path d="M9.5 20v-4.5a2.5 2.5 0 0 1 5 0V20" />
          <path d="M12 3v2" />
        </svg>
      );
    case 'dashboard':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={fillOpacity * 0.7} />
          <path d="M7.5 9.2h9L12 17.4 7.5 9.2Z" fill="currentColor" fillOpacity={fillOpacity + 0.08} />
          <circle cx="12" cy="12.2" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'timetable':
      return (
        <svg {...props}>
          <rect x="5" y="4" width="14" height="16" rx="4" fill="currentColor" fillOpacity={fillOpacity} />
          <circle cx="12" cy="12.5" r="4.2" />
          <path d="M12 10.3v2.2l1.6 1" />
          <path d="M9 4V2.5M15 4V2.5" />
        </svg>
      );
    case 'portal':
      return (
        <svg {...props}>
          <path d="M5 4h14v7.5c0 4.5-3 7.7-7 9.5-4-1.8-7-5-7-9.5V4Z" fill="currentColor" fillOpacity={fillOpacity} />
          <path d="M9.2 11.8l2 2 3.8-4.2" />
        </svg>
      );
    case 'mess':
      return (
        <svg {...props}>
          <path d="M4.5 16.5a7.5 7.5 0 0 1 15 0H4.5Z" fill="currentColor" fillOpacity={fillOpacity} />
          <path d="M3 16.5h18" />
          <path d="M12 7.2V9M10.5 6.8h3" />
          <path d="M6.5 19.5h11" />
        </svg>
      );
    case 'vault':
      return (
        <svg {...props}>
          <path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v12.5H7.5A2.5 2.5 0 0 0 5 22V4.5Z" fill="currentColor" fillOpacity={fillOpacity} />
          <path d="M5 19.5A2.5 2.5 0 0 1 7.5 17H19" />
          <path d="M9.5 4.5V12l2-1.4L13.5 12V4.5" />
        </svg>
      );
    case 'rooms':
      return (
        <svg {...props}>
          <path d="M6 20V10a6 6 0 0 1 12 0v10H6Z" fill="currentColor" fillOpacity={fillOpacity} />
          <path d="M4 20h16" />
          <path d="M10.5 20v-7.5a1.5 1.5 0 0 1 3 0V20" />
          <circle cx="15" cy="14" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...props}>
          <rect x="4" y="5" width="16" height="15" rx="3.5" fill="currentColor" fillOpacity={fillOpacity} />
          <path d="M4 9.5h16M8.5 3.5v3M15.5 3.5v3" />
          <path d="M12 12.2l2.1 2.1L12 16.4l-2.1-2.1 2.1-2.1Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'campus':
      return (
        <svg {...props}>
          <path d="M12 3.5 4 8h16l-8-4.5Z" fill="currentColor" fillOpacity={fillOpacity + 0.06} />
          <path d="M6.5 8v9.5M10.2 8v9.5M13.8 8v9.5M17.5 8v9.5" />
          <path d="M4 17.5h16M3 20.5h18" />
        </svg>
      );
    case 'community':
      return (
        <svg {...props}>
          <path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-5l-4.2 3.5V16H7a2.5 2.5 0 0 1-2.5-2.5v-7Z" fill="currentColor" fillOpacity={fillOpacity} />
          <circle cx="9.2" cy="10" r="1" fill="currentColor" stroke="none" />
          <circle cx="12" cy="10" r="1" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="10" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'hackathons':
      return (
        <svg {...props}>
          <path d="M7.5 4.5h9v5.2a4.5 4.5 0 0 1-9 0V4.5Z" fill="currentColor" fillOpacity={fillOpacity} />
          <path d="M7.5 6.5H5a1.5 1.5 0 0 0-1.5 1.5v.8a2.7 2.7 0 0 0 4 2.4M16.5 6.5H19a1.5 1.5 0 0 1 1.5 1.5v.8a2.7 2.7 0 0 1-4 2.4" />
          <path d="M12 14.2v3.8M8.5 19.5h7" />
        </svg>
      );
    case 'more':
    default:
      return (
        <svg {...props}>
          <rect x="4" y="4" width="6.5" height="6.5" rx="2" fill="currentColor" fillOpacity={fillOpacity} />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" fill="currentColor" fillOpacity={fillOpacity} />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" fill="currentColor" fillOpacity={fillOpacity} />
          <path d="M16.75 13l3.75 3.75-3.75 3.75L13 16.75 16.75 13Z" fill="currentColor" fillOpacity={fillOpacity + 0.1} />
        </svg>
      );
  }
}
