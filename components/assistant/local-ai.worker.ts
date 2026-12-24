/// <reference lib="webworker" />
// Runs the open-source model (WebLLM, Apache-2.0) off the main thread so the
// page stays smooth while Topper thinks.
import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm';

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (message: MessageEvent) => handler.onmessage(message);
