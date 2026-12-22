import 'server-only';

export const applicationSelect = {
  id: true, company: true, role: true, kind: true, status: true, location: true,
  url: true, deadline: true, appliedAt: true, notes: true, createdAt: true, updatedAt: true,
} as const;

export const resumeSelect = { id: true, title: true, url: true, notes: true, isPrimary: true, createdAt: true, updatedAt: true } as const;
