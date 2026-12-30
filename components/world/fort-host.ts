import { createMailbox } from '@/lib/world/mailbox.mjs';
import { createPageWatch } from '@/lib/world/pace.mjs';
import { pageProgress } from '@/lib/world/page-progress.mjs';
import type { FortSettings, FortView, FortWorld, SkyState } from './fort-world';
import type { FortCall, FortControls, FromWorker, ToWorker } from './fort-worker-messages';

/**
 * The page's side of the 3D fort. It watches the size, the scroll and the tab,
 * and passes them on to the fort, which draws in a worker so that building it
 * never blocks the page. Browsers that cannot do that (Safari before 17) build
 * it here instead, one short step at a time.
 */

type Start = {
  /** The canvas is added to this element and removed again on dispose. */
  stage: HTMLElement;
  sky: SkyState;
  still: boolean;
  station: string;
  lowPower: boolean;
  life: boolean;
  /** The first picture is on the canvas. */
  onReady: () => void;
  onTooSlow: () => void;
};

export type Fort = {
  setStation: (key: string) => void;
  setSky: (sky: SkyState) => void;
  setStill: (still: boolean) => void;
  setLife: (on: boolean) => void;
  dispose: () => void;
};

/** How long a worker may take to put its things away before it is stopped. */
const FAREWELL_MS = 1500;

const canUseWorker = () => typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;

export function startFort({ stage, sky, still: startStill, station: startStation, lowPower, life, onReady, onTooSlow }: Start): Fort {
  let disposed = false;
  let still = startStill;
  let station = startStation;
  let canvas: HTMLCanvasElement;
  let stop = () => {};
  let latest: { sky: SkyState; life: boolean } = { sky, life };
  let send: (...call: Parameters<ReturnType<typeof createMailbox<FortControls>>['send']>) => void = () => {};

  // ---------------------------------------------------------------- measuring the page
  const view = (): FortView => ({ width: canvas.clientWidth || window.innerWidth, height: canvas.clientHeight || window.innerHeight, dpr: window.devicePixelRatio });
  const progress = () => {
    // A still fort is one picture per page, whatever the scroll.
    if (still) return 0;
    const chapters = station === 'home' ? Array.from(document.querySelectorAll<HTMLElement>('[data-fort-stop]')) : [];
    return pageProgress({
      scrollY: window.scrollY,
      viewHeight: window.innerHeight,
      pageHeight: document.documentElement.scrollHeight,
      chapterTops: chapters.map(el => el.getBoundingClientRect().top + window.scrollY),
    });
  };
  const settings = (): FortSettings => ({ view: view(), scroll: progress(), visible: !document.hidden, still, station, lowPower, ...latest });

  let measuring = 0;
  let ptrFrame = 0;
  let ptrX = 0;
  let ptrY = 0;
  /** Measures the page at most once per frame, however many scroll events arrive. */
  const onScroll = () => {
    if (still || measuring) return;
    watch.look();
    measuring = window.requestAnimationFrame(() => {
      measuring = 0;
      send('setScroll', progress());
    });
  };
  const onPointerMove = (event: PointerEvent) => {
    if (still || event.pointerType === 'touch') return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ptrX = Math.max(-1, Math.min(1, (event.clientX / w) * 2 - 1));
    ptrY = Math.max(-1, Math.min(1, (event.clientY / h) * 2 - 1));
    if (!ptrFrame) {
      ptrFrame = window.requestAnimationFrame(() => {
        ptrFrame = 0;
        send('setPointer', ptrX, ptrY);
      });
    }
  };
  const onPointerLeave = () => {
    if (still) return;
    ptrX = 0;
    ptrY = 0;
    send('setPointer', 0, 0);
  };
  const onVisibility = () => {
    send('setVisible', !document.hidden);
    watchPage();
  };
  const observer = new ResizeObserver(() => send('setView', view()));
  // Page content can change height after load (lazy sections, data arriving).
  const layoutObserver = new ResizeObserver(onScroll);

  // ---------------------------------------------------------------- the two ways to draw it
  const hangCanvas = () => {
    if (canvas) observer.unobserve(canvas);
    canvas = document.createElement('canvas');
    canvas.className = 'world-canvas';
    stage.replaceChildren(canvas);
    observer.observe(canvas);
  };
  const ready = () => { if (!disposed) onReady(); };
  const tooSlow = () => {
    if (disposed || still) return;
    still = true;
    watch.stop();
    onTooSlow();
  };
  // A fort in a worker cannot tell that it is slowing the page, so the page checks for itself.
  let inWorker = false;
  const watch = createPageWatch({
    onSlow: () => {
      send('setStill', true, 0);
      tooSlow();
    },
    frame: cb => window.requestAnimationFrame(cb),
    cancelFrame: id => window.cancelAnimationFrame(id),
    later: (cb, ms) => window.setTimeout(cb, ms),
    cancelLater: id => window.clearTimeout(id),
  });
  const watchPage = () => {
    if (inWorker && !still && !document.hidden) watch.start();
    else watch.stop();
  };

  function drawInWorker() {
    hangCanvas();
    const worker = new Worker(new URL('./fort.worker.ts', import.meta.url), { type: 'module' });
    const post = (message: ToWorker, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
    let shown = false;
    const giveUp = () => {
      if (disposed || shown) return;
      worker.terminate();
      drawHere();
    };
    worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (data.type === 'failed') giveUp();
      else if (data.type === 'tooSlow') tooSlow();
      else {
        shown = true;
        inWorker = true;
        ready();
        watchPage();
      }
    };
    worker.onerror = giveUp;
    const offscreen = canvas.transferControlToOffscreen();
    post({ type: 'start', canvas: offscreen, settings: settings() }, [offscreen]);
    send = (name: FortCall, ...args: unknown[]) => post({ type: 'call', name, args });
    stop = () => {
      post({ type: 'dispose' });
      window.setTimeout(() => worker.terminate(), FAREWELL_MS);
    };
  }

  function drawHere() {
    hangCanvas();
    const mailbox = createMailbox<FortControls>();
    let world: FortWorld | null = null;
    send = mailbox.send;
    stop = () => {
      mailbox.close();
      world?.dispose();
    };
    void import('./fort-world').then(async ({ createFortWorld }) => {
      if (disposed) return;
      world = await createFortWorld(canvas, settings(), {
        pause: () => new Promise(resolve => { window.setTimeout(resolve, 0); }),
        sliceMs: 6,
        cancelled: () => disposed,
        onReady: ready,
        onTooSlow: tooSlow,
      });
      if (world) mailbox.open(world);
    }).catch(() => { /* No WebGL: the painted sky stays. */ });
  }

  if (canUseWorker()) {
    try { drawInWorker(); } catch { drawHere(); }
  } else drawHere();

  layoutObserver.observe(document.body);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeave);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    setStation(key) {
      station = key;
      send('setStation', key, progress());
      watch.look();
    },
    setSky(next) {
      latest = { ...latest, sky: next };
      send('setSky', next);
    },
    setStill(value) {
      still = value;
      send('setStill', value, progress());
      watchPage();
    },
    setLife(on) {
      latest = { ...latest, life: on };
      send('setLife', on);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      window.cancelAnimationFrame(measuring);
      window.cancelAnimationFrame(ptrFrame);
      watch.stop();
      observer.disconnect();
      layoutObserver.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
      stage.replaceChildren();
    },
  };
}
