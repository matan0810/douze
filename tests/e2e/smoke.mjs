// Browser smoke test: drives the built site in a real Chromium, on a desktop and on an
// emulated phone, in Hebrew and English.
//
//   npm run build && npm run e2e
//
// It checks the build in dist/, then builds its own copy with the server's address
// (.env.e2e, into dist-e2e/) and runs the real Worker in Node on SQLite (api.mjs) for the
// groups. It fails on any page error, console error or Content Security Policy violation,
// on any request that leaves this machine, and on sideways scroll. It walks every screen
// and flow, one file for each in steps/; a new flow is a step there, and a new screen a line
// in steps/screens.mjs.

import { start } from './lib.mjs';
import * as opening from './steps/opening.mjs';
import * as account from './steps/account.mjs';
import * as admin from './steps/admin.mjs';
import * as rehearsal from './steps/rehearsal.mjs';
import * as invite from './steps/invite.mjs';
import * as official from './steps/official.mjs';
import * as predict from './steps/predict.mjs';
import * as night from './steps/night.mjs';
import * as years from './steps/years.mjs';
import * as manage from './steps/manage.mjs';
import * as goodbye from './steps/goodbye.mjs';
import * as outside from './steps/outside.mjs';
import * as crash from './steps/crash.mjs';
import * as download from './steps/download.mjs';
import * as screens from './steps/screens.mjs';

/** In order: each goes on from where the ones before it left the site. */
const STEPS = [
  opening,
  account,
  admin,
  rehearsal,
  invite,
  official,
  predict,
  night,
  years,
  manage,
  goodbye,
  outside,
  crash,
  download,
  screens,
];

async function main() {
  const site = await start();
  // What a step leaves for the later ones (a person's page, an invitation) joins the site.
  for (const { run } of STEPS) Object.assign(site, await run(site));
  await site.close();
  if (site.problems.length) {
    console.error(site.problems.join('\n'));
    process.exit(1);
  }
  console.log('all good');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
