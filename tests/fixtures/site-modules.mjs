import { existsSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Lets a test import the site's own TypeScript modules, `@/` paths included. */
const root = fileURLToPath(new URL('../../', import.meta.url));

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
    const base = specifier.startsWith('@/') ? path.join(root, specifier.slice(2))
      : specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? fileURLToPath(new URL(specifier, context.parentURL))
        : null;
    const file = base && ['', '.ts', '/index.ts'].map(end => base + end).find(name => existsSync(name) && statSync(name).isFile());
    if (file) return nextResolve(pathToFileURL(file).href, context);
    // Next.js publishes these without an ESM export map.
    return nextResolve(/^next\/[a-z]+$/.test(specifier) ? `${specifier}.js` : specifier, context);
  },
});
