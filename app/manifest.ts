import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'JIIT Toppers',
    short_name: 'JIIT Toppers',
    description: 'Your JIIT timetable, mess menu, exams, attendance and notes in one place. Works offline.',
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0f1828',
    theme_color: '#0f1828',
    categories: ['education', 'productivity'],
    icons: [
      { src: '/pwa/icon-192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa/icon-512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa/maskable-512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Share a copied portal page or its PDF to the installed app. The service worker takes it on the device (public/sw.js).
    share_target: {
      action: '/portal/share',
      method: 'POST',
      enctype: 'multipart/form-data',
      params: { text: 'text', files: [{ name: 'file', accept: ['application/pdf', '.pdf'] }] },
    },
    shortcuts: [
      { name: 'Timetable', url: '/timetable', description: 'Your next class and the week' },
      { name: 'Mess menu', url: '/mess', description: 'What is cooking today' },
      { name: 'Exams', url: '/exams', description: 'Exam dates and revision plan' },
      { name: 'Attendance', url: '/portal', description: 'Live attendance from the portal' },
    ],
  };
}
