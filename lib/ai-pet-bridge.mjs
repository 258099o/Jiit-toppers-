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

  if (q.includes('password') || q.includes('stored') || q.includes('safe') || q.includes('privacy')) {
    return 'You sign in to the JIIT portal with Google on JIIT’s own site; JIIT Toppers never sees a password or your Google account. The Connect add-on carries over only the session that sign-in creates. That session stays in your browser: in this tab, or on this device if you tick Stay connected, so attendance syncs on its own until JIIT ends the session, you press Disconnect or you sign out.';
  }
  if (q.includes('attendance') || q.includes('75') || q.includes('miss') || q.includes('bunk') || q.includes('skip')) {
    return 'Open My JIIT and connect your portal: every subject shows its live percentage, how many classes you can miss and how many you need to attend to stay at 75%. Prefer not to connect? Academics > Calculators works with numbers you type in.';
  }
  if (q.includes('portal') || q.includes('connect') || q.includes('webkiosk') || q.includes('login')) {
    return 'Go to My JIIT and press Connect, then sign in on the JIIT portal with your college Google account. On a computer the Connect add-on brings you back connected. On a phone, copy the page you see on the portal and paste it into My JIIT, or connect once on a computer while signed in to JIIT Toppers. You get attendance, your datesheet and semester results in one place.';
  }
  if (q.includes('placement') || q.includes('package') || q.includes('lpa') || q.includes('ctc') || q.includes('company')) {
    return 'Careers > Placement stats shows figures only from published, linked sources, with the source next to each number. You can also track your own applications and resumes there, and read moderated interview experiences.';
  }
  if (q.includes('hackathon') || q.includes('sih')) {
    return 'The Hackathons page lists moderated hackathons, each with its official link and dates. Filter by mode or status and export any of them to your calendar.';
  }
  if (q.includes('sgpa') || q.includes('cgpa') || q.includes('grade') || q.includes('csv')) {
    return 'Academics > Calculators does credit-weighted SGPA and CGPA, and the Forecast tab tells you the SGPA you need for a target CGPA. Connected on My JIIT? The Results tab shows every semester from the portal.';
  }
  if (q.includes('exam') || q.includes('ics') || q.includes('calendar') || q.includes('datesheet') || q.includes('revision')) {
    return 'On My JIIT, open Datesheet and press "Add to my exam planner". The Exams page then counts down to each paper, exports to your calendar and can build a spaced revision plan.';
  }
  if (q.includes('note') || q.includes('pyq') || q.includes('paper') || q.includes('resource')) {
    return 'The Study Vault has notes and past papers shared by students and reviewed by moderators. Preview Drive files right there, or share your own from the Share tab.';
  }
  if (q.includes('help') || q.includes('what can')) {
    return 'I can point you to live attendance (My JIIT), SGPA and CGPA tools (Academics), exam planning (Exams), notes and papers (Study Vault), placements prep (Careers) and the community Q&A.';
  }

  return `I am a quick guide to this site, so I can't answer everything yet. Try asking about attendance, SGPA/CGPA, exams, notes or placements. You are on the ${section === 'home' || section === 'default' ? 'main' : section} section.`;
}

export async function sendAiPetMessage({
  prompt,
  history = [],
  section = 'home',
  customEndpoint,
  fetchImpl = fetch,
  voice = false,
  myData = '',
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
        body: JSON.stringify({ message: trimmed, history, section, ...(voice ? { voice: true } : {}), ...(myData ? { myData: String(myData).slice(0, 8000) } : {}) }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = String(
          data?.reply ?? data?.message ?? data?.text ?? data?.answer ?? '',
        ).trim();
        if (text) {
          const mode = data?.mode === 'assistant_llm' || data?.mode === 'assistant_local' ? data.mode : 'connected_endpoint';
          const links = Array.isArray(data?.links)
            ? data.links.filter(l => l && typeof l.label === 'string' && typeof l.href === 'string' && l.href.startsWith('/')).slice(0, 6)
            : [];
          const extra = mode === 'assistant_local' && typeof data?.context === 'string' ? { context: data.context.slice(0, 12000), needsModel: data?.needsModel === true } : {};
          return { reply: text, mode, links, ...extra };
        }
      }
      if (res.status === 429) {
        const data = await res.json().catch(() => null);
        return { reply: data?.reply || 'Too many questions at once. Please try again in a minute.', mode: 'connected_endpoint' };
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
