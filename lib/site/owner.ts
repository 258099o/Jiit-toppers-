/** Who builds and runs JIIT Toppers, shown on /contact and in the footer. */
export const OWNER = {
  name: 'Kaustubh Dua',
  role: 'Electronics & Computer Science student at JIIT Noida',
  email: 'kaustubhdua1991@gmail.com',
  github: 'https://github.com/kaustubhdua',
  linkedin: 'https://www.linkedin.com/in/kaustubh-dua-2b5a76416',
  portfolio: 'https://kaustubhdua.vercel.app/',
  repo: 'https://github.com/kaustubhdua/Jiit-toppers-',
} as const;

export const OWNER_LINKS = [
  { key: 'email', label: 'Email', value: OWNER.email, href: `mailto:${OWNER.email}` },
  { key: 'github', label: 'GitHub', value: 'github.com/kaustubhdua', href: OWNER.github },
  { key: 'linkedin', label: 'LinkedIn', value: 'Kaustubh Dua', href: OWNER.linkedin },
  { key: 'portfolio', label: 'Portfolio', value: 'kaustubhdua.vercel.app', href: OWNER.portfolio },
] as const;
