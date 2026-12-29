/// <reference lib="webworker" />
import { createMailbox } from '@/lib/world/mailbox.mjs';
import { createFortWorld, type FortWorld } from './fort-world';
import type { FortControls, FromWorker, ToWorker } from './fort-worker-messages';

/**
 * Draws the 3D fort off the page's thread. Creating a WebGL context, linking
 * shaders and the first picture all wait for the graphics driver; here that
 * wait freezes nothing. fort-host.ts is the other end.
 */
const scope = self as unknown as DedicatedWorkerGlobalScope;
const say = (type: FromWorker['type']) => scope.postMessage({ type } satisfies FromWorker);

const mailbox = createMailbox<FortControls>();
let world: FortWorld | null = null;
let cancelled = false;

async function start({ canvas, settings }: Extract<ToWorker, { type: 'start' }>) {
  try {
    if (typeof scope.requestAnimationFrame !== 'function') throw new Error('No animation frames in workers');
    world = await createFortWorld(canvas, settings, {
      pause: () => new Promise(resolve => { setTimeout(resolve, 0); }),
      sliceMs: 60,
      cancelled: () => cancelled,
      onReady: () => say('ready'),
      onTooSlow: () => say('tooSlow'),
    });
    if (world) mailbox.open(world);
    else scope.close();
  } catch {
    say('failed');
  }
}

scope.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'start') void start(data);
  else if (data.type === 'call') (mailbox.send as (name: string, ...args: unknown[]) => void)(data.name, ...data.args);
  else {
    cancelled = true;
    mailbox.close();
    // Still building: the build stops itself at its next step.
    if (!world) return;
    world.dispose();
    scope.close();
  }
};
