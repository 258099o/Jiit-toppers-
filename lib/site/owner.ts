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

/**
 * Our Discord server. This invite stops working on 28 January 2027: make one in
 * Discord with "Expire after: Never" and replace the link here before then.
 */
export const DISCORD_INVITE = 'https://discord.gg/PzBTYE7du';

/** The project's own accounts, separate from the builder's personal ones. */
export const PROJECT_LINKS = [
  { key: 'github', label: 'GitHub', value: 'github.com/Jiit-toppers', href: 'https://github.com/Jiit-toppers' },
  { key: 'instagram', label: 'Instagram', value: '@jiittoppers', href: 'https://www.instagram.com/jiittoppers' },
  { key: 'linkedin', label: 'LinkedIn', value: 'JIIT Toppers', href: 'https://www.linkedin.com/company/jiit-toppers' },
  { key: 'discord', label: 'Discord', value: 'Chat with other students', href: DISCORD_INVITE },
] as const;

/** People who help run JIIT Toppers, shown on /contact. */
export const TEAM = [
  { name: 'Abhinav Gautam', role: 'Social media manager', icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/abhinav-gautam-154a26326' },
  { name: 'Kharanshu Jaimini', role: 'Study material', icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/kharanshu-jaimini-b8b995441' },
  { name: 'Dev Garg', role: 'Developer', icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/dev-garg-a3b185351' },
  { name: 'Harshil Gupta', role: 'Developer', icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/harshilgupta1' },
] as const;
