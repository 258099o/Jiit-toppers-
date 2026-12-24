import { Github, Globe, Linkedin, Mail } from 'lucide-react';

const ICONS = { email: Mail, github: Github, linkedin: Linkedin, portfolio: Globe } as const;

export function OwnerIcon({ name, size = 16 }: { name: keyof typeof ICONS; size?: number }) {
  const Icon = ICONS[name];
  return <Icon size={size} aria-hidden="true" />;
}
