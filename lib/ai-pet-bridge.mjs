/**
 * Teammate-ready AI Chatbot Bridge for the floating Ask AI Pet ("JT Buddy").
 *
 * Teammates can connect any AI chatbot directly in 3 ways (no UI changes needed):
 *   1. Register `window.__JIIT_AI_CHAT_HANDLER__ = async (prompt, history, meta) => replyText`
 *   2. Set `window.__JIIT_AI_CHAT_ENDPOINT__ = '/api/your-ai-route'` or `NEXT_PUBLIC_AI_CHAT_ENDPOINT`
 *   3. Listen to `window.addEventListener('jiit:ask-pet', handler)` for open/prompt events
 */

export function resolveAiPetEndpoint(explicitEndpoint) {
  if (typeof explicitEndpoint === 'string' && explicitEndpoint.trim()) {
    return explicitEndpoint.trim();
  }
  const winEndpoint =
    typeof globalThis !== 'undefined' && typeof globalThis.__JIIT_AI_CHAT_ENDPOINT__ === 'string'
      ? globalThis.__JIIT_AI_CHAT_ENDPOINT__.trim()
      : '';
  if (winEndpoint) return winEndpoint;

  const envEndpoint =
    typeof process !== 'undefined' && typeof process.env?.NEXT_PUBLIC_AI_CHAT_ENDPOINT === 'string'
      ? process.env.NEXT_PUBLIC_AI_CHAT_ENDPOINT.trim()
      : '';
  return envEndpoint || null;
}

export function hasExternalAiHandler(explicitEndpoint) {
  const hasFn =
    typeof globalThis !== 'undefined' && typeof globalThis.__JIIT_AI_CHAT_HANDLER__ === 'function';
  return hasFn || Boolean(resolveAiPetEndpoint(explicitEndpoint));
}

export function dispatchAiPetEvent(action, detail = {}) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  window.dispatchEvent(new CustomEvent('jiit:ask-pet', { detail: { action, ...detail } }));
}

export function buildLocalAssistantReply(prompt, section = 'home') {
  const q = String(prompt ?? '').toLowerCase();

  if (q.includes('attendance') || q.includes('75')) {
    return 'In Academics -> Calculators, you can compute your exact safe skip buffer above the 75% attendance requirement without entering any WebKiosk password.';
  }
  if (q.includes('placement') || q.includes('package') || q.includes('lpa') || q.includes('ctc')) {
    return 'The Placements tab auto-syncs every 2 minutes from jiit.ac.in (Batch 2027 peak ₹62.83 LPA by Google, Batch 2026 peak ₹94.25 LPA by LinkedIn) and DuckDNS branch stats, with a full 2021–2027 trend chart.';
  }
  if (q.includes('hackathon') || q.includes('sih')) {
    return 'Open the Hackathons tab to browse admin-verified JIIT, NCR, and national hackathons (like SIH), filter by city/deadline, or submit a verified event for contributor credit.';
  }
  if (q.includes('sgpa') || q.includes('cgpa') || q.includes('grade') || q.includes('csv')) {
    return 'Use Academics -> Calculators for instant credit-weighted SGPA & CGPA modeling, or Account -> Academics to import and manage private semester grade CSVs.';
  }
  if (q.includes('exam') || q.includes('ics') || q.includes('calendar') || q.includes('pyq')) {
    return 'Exams lets you track T1/T2/T3 dates and export one-click .ICS calendars, while Study Vault links directly to PYQJIIT papers and personal HTTPS resources.';
  }

  return `You are viewing "${section}". Ask me about 75% attendance, SGPA/CGPA, verified hackathons, live placements, or exams — or connect your team AI bot via window.__JIIT_AI_CHAT_HANDLER__ or NEXT_PUBLIC_AI_CHAT_ENDPOINT.`;
}

export async function sendAiPetMessage({
  prompt,
  history = [],
  section = 'home',
  customEndpoint,
  fetchImpl = fetch,
}) {
  const trimmed = String(prompt ?? '').trim();
  if (!trimmed) {
    return { reply: 'Type a question so I can help.', mode: 'local_preview' };
  }

  dispatchAiPetEvent('message', { prompt: trimmed, section });

  const customHandler =
    typeof globalThis !== 'undefined' ? globalThis.__JIIT_AI_CHAT_HANDLER__ : undefined;
  if (typeof customHandler === 'function') {
    const raw = await customHandler(trimmed, history, { section });
    const text =
      typeof raw === 'string'
        ? raw.trim()
        : String(raw?.reply ?? raw?.message ?? raw?.text ?? raw?.answer ?? '').trim();
    if (text) {
      return { reply: text, mode: 'connected_handler' };
    }
  }

  const endpoint = resolveAiPetEndpoint(customEndpoint);
  if (endpoint) {
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ message: trimmed, history, section }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = String(
          data?.reply ?? data?.message ?? data?.text ?? data?.answer ?? '',
        ).trim();
        if (text) {
          return { reply: text, mode: 'connected_endpoint' };
        }
      }
    } catch {
      // Fall back smoothly to local preview guidance if teammate endpoint is offline
    }
  }

  return {
    reply: buildLocalAssistantReply(trimmed, section),
    mode: 'local_preview',
  };
}
