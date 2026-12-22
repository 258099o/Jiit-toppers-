'use client';

/**
 * Topper's free AI, running on the student's own device. No keys, no server
 * cost, and questions never leave the browser.
 *
 * 1. Chrome's built-in model (Prompt API), when the browser already has it:
 *    used automatically, nothing to download.
 * 2. Otherwise an open-source model (Qwen3 1.7B, Apache-2.0) through WebLLM
 *    (Apache-2.0) on WebGPU. It is a one-time download of about 1 GB, so the
 *    student turns it on once; after that the browser keeps it and Topper
 *    loads it by itself.
 *
 * The hosted model (Neon or Vercel AI Gateway), when configured, still comes
 * first; this is what answers when it is not.
 */

import type { MLCEngineInterface } from '@mlc-ai/web-llm';

export type LocalAiStatus = 'unknown' | 'off' | 'unsupported' | 'loading' | 'ready' | 'error';
export type LocalAiState = { status: LocalAiStatus; engine: 'builtin' | 'webllm' | null; progress: number; note: string };
export type LocalTurn = { role: 'user' | 'assistant'; text: string };

const PREF_KEY = 'jt-local-ai';
const MODEL_F16 = 'Qwen3-1.7B-q4f16_1-MLC';
const MODEL_F32 = 'Qwen3-1.7B-q4f32_1-MLC';
export const LOCAL_AI_SIZE = 'about 1 GB';

// Chrome's Prompt API, typed just enough for what is used here.
type BuiltinSession = { promptStreaming(input: string, options?: { signal?: AbortSignal }): AsyncIterable<string>; destroy(): void };
type BuiltinApi = {
  availability(): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  create(options: { initialPrompts: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> }): Promise<BuiltinSession>;
};
const builtinApi = () => (globalThis as unknown as { LanguageModel?: BuiltinApi }).LanguageModel;

let state: LocalAiState = { status: 'unknown', engine: null, progress: 0, note: '' };
const listeners = new Set<() => void>();
const set = (next: Partial<LocalAiState>) => { state = { ...state, ...next }; listeners.forEach(fn => fn()); };
export const subscribeLocalAi = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const getLocalAi = () => state;
const SERVER_STATE: LocalAiState = { status: 'unknown', engine: null, progress: 0, note: '' };
export const getLocalAiServer = () => SERVER_STATE;

let engine: MLCEngineInterface | null = null;
let loading: Promise<boolean> | null = null;

const remembered = () => { try { return window.localStorage.getItem(PREF_KEY); } catch { return null; } };
const remember = (value: string | null) => {
  try { if (value) window.localStorage.setItem(PREF_KEY, value); else window.localStorage.removeItem(PREF_KEY); } catch { /* storage blocked */ }
};

async function builtinReady() {
  const api = builtinApi();
  if (!api) return false;
  try { return (await api.availability()) === 'available'; } catch { return false; }
}

async function gpuModel(): Promise<string | null> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu;
  if (!gpu) return null;
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) return null;
    return adapter.features.has('shader-f16') ? MODEL_F16 : MODEL_F32;
  } catch {
    return null;
  }
}

/**
 * Finds what this device can run without asking the student for anything:
 * the built-in model, or the open-source model if it was turned on before
 * (it then loads from the browser's cache).
 */
export async function detectLocalAi(): Promise<LocalAiState> {
  if (state.status === 'ready' || state.status === 'loading') return state;
  if (await builtinReady()) {
    set({ status: 'ready', engine: 'builtin', note: "Chrome's built-in model" });
    return state;
  }
  const model = await gpuModel();
  if (!model) {
    set({ status: 'unsupported', engine: null, note: 'This browser has no WebGPU. Chrome or Edge on a laptop, or a recent Android phone, can run it.' });
    return state;
  }
  if (remembered()) void enableLocalAi();
  else set({ status: 'off', engine: null });
  return state;
}

/** Downloads (first time) or loads (after that) the open-source model. */
export function enableLocalAi(): Promise<boolean> {
  if (state.status === 'ready') return Promise.resolve(true);
  if (loading) return loading;
  loading = (async () => {
    const model = await gpuModel();
    if (!model) {
      set({ status: 'unsupported', engine: null });
      return false;
    }
    set({ status: 'loading', engine: 'webllm', progress: 0, note: 'Starting…' });
    loadingModel = model;
    try {
      const webllm = await import('@mlc-ai/web-llm');
      const worker = loadingWorker = new Worker(new URL('../../components/assistant/local-ai.worker.ts', import.meta.url), { type: 'module' });
      engine = await webllm.CreateWebWorkerMLCEngine(worker, model, {
        initProgressCallback: report => set({ progress: Math.round((report.progress ?? 0) * 100), note: report.text ?? '' }),
      });
      if (loadingModel !== model) return false;
      remember(model);
      set({ status: 'ready', engine: 'webllm', progress: 100, note: 'Qwen3 1.7B on this device' });
      return true;
    } catch (error) {
      engine = null;
      if (loadingModel !== model) return false;
      set({ status: 'error', engine: null, note: error instanceof Error ? error.message.slice(0, 160) : 'The model could not start.' });
      return false;
    } finally {
      loading = null;
      loadingWorker = null;
      if (loadingModel === model) loadingModel = null;
    }
  })();
  return loading;
}

let loadingModel: string | null = null;
let loadingWorker: Worker | null = null;

/** Stops a download in progress and deletes the part already saved. */
export async function cancelLocalAi() {
  const model = loadingModel;
  loadingModel = null;
  loadingWorker?.terminate();
  loadingWorker = null;
  set({ status: 'off', engine: null, progress: 0, note: '' });
  if (model) {
    try { const webllm = await import('@mlc-ai/web-llm'); await webllm.deleteModelAllInfoInCache(model); } catch { /* nothing cached */ }
  }
}

/** Removes the downloaded model from this browser. */
export async function removeLocalAi() {
  const model = remembered();
  remember(null);
  try { await engine?.unload(); } catch { /* already gone */ }
  engine = null;
  if (model) {
    try { const webllm = await import('@mlc-ai/web-llm'); await webllm.deleteModelAllInfoInCache(model); } catch { /* nothing cached */ }
  }
  set({ status: 'off', engine: null, progress: 0, note: '' });
}

let current: AbortController | null = null;
/** Stops an answer that is being written. */
export function stopLocalAi() {
  current?.abort();
  try { engine?.interruptGenerate(); } catch { /* idle */ }
}

/**
 * Answers with the on-device model. `context` is Topper's instructions with
 * today's JIIT facts (from /api/assistant). Calls onText with the reply so far.
 */
export async function askLocalAi(context: string, history: LocalTurn[], prompt: string, onText: (text: string) => void, voice = false): Promise<string | null> {
  if (state.status !== 'ready') return null;
  current = new AbortController();
  const signal = current.signal;
  const turns = history.slice(-6).map(turn => ({ role: turn.role, content: turn.text.slice(0, 2000) }));
  let text = '';
  const emit = (raw: string) => {
    // Qwen3 can think aloud first; students only see the answer.
    text = raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
    onText(text);
  };
  try {
    if (state.engine === 'builtin') {
      const api = builtinApi();
      if (!api) return null;
      const session = await api.create({ initialPrompts: [{ role: 'system', content: context }, ...turns] });
      try {
        let raw = '';
        for await (const chunk of session.promptStreaming(prompt, { signal })) {
          raw += chunk;
          emit(raw);
        }
      } finally {
        session.destroy();
      }
    } else if (engine) {
      const chunks = await engine.chat.completions.create({
        messages: [{ role: 'system', content: `${context}\n\n/no_think` }, ...turns, { role: 'user', content: prompt }],
        stream: true,
        temperature: 0.6,
        max_tokens: voice ? 220 : 1200,
      });
      let raw = '';
      for await (const chunk of chunks) {
        if (signal.aborted) break;
        raw += chunk.choices[0]?.delta?.content ?? '';
        emit(raw);
      }
    } else {
      return null;
    }
    return text.trim() || null;
  } catch {
    return text.trim() || null;
  } finally {
    current = null;
  }
}
