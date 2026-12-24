/** Who builds and runs JIIT Toppers, shown on /contact and in the footer. */
export const OWNER = {
  name: 'Kaustubh Dua',
  role: 'Electronics & Computer Science student at JIIT Noida',
  email: 'jiittoppers@gmail.com',
  github: 'https://github.com/kaustubhdua',
  linkedin: 'https://www.linkedin.com/in/kaustubh-dua-2b5a76416',
  portfolio: 'https://kaustubhdua.vercel.app/',
} as const;

export const OWNER_LINKS = [
  { key: 'email', label: 'Email', value: OWNER.email, href: `mailto:${OWNER.email}` },
  { key: 'github', label: 'GitHub', value: 'github.com/kaustubhdua', href: OWNER.github },
  { key: 'linkedin', label: 'LinkedIn', value: 'Kaustubh Dua', href: OWNER.linkedin },
  { key: 'portfolio', label: 'Portfolio', value: 'kaustubhdua.vercel.app', href: OWNER.portfolio },
] as const;

/** The project's own accounts, separate from the builder's personal ones. */
export const PROJECT_LINKS = [
  { key: 'github', label: 'GitHub', value: 'github.com/Jiit-toppers', href: 'https://github.com/Jiit-toppers' },
  { key: 'instagram', label: 'Instagram', value: '@jiittoppers', href: 'https://www.instagram.com/jiittoppers' },
  { key: 'linkedin', label: 'LinkedIn', value: 'JIIT Toppers', href: 'https://www.linkedin.com/company/jiit-toppers' },
] as const;
