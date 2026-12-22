import { handle } from './app';
import { cleanUp } from './cleanup';
import type { Env } from './env';

// The main file exports only the handlers: Cloudflare treats every named export of it as an
// entry point, so anything else (a constant, a helper) lives in another module.
export default {
  fetch: handle,
  // The cron of wrangler.jsonc: the deletions that must happen on time, not on a request.
  scheduled: async (_event: unknown, env: Env): Promise<void> => cleanUp(env),
};
