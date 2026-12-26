import './index.css';
import '@fontsource-variable/overpass';
import '@fontsource-variable/sofia-sans-extra-condensed';
import { openNewest } from './updates.ts';

/** Let the loading picture in index.html reach the screen, and keep answering between the big pieces. */
const picture = () =>
  new Promise<void>((done) => {
    window.setTimeout(done, 250); // hidden pages get no animation frames
    requestAnimationFrame(() => requestAnimationFrame(() => window.setTimeout(done, 0)));
  });

void (async () => {
  await picture();
  await openNewest();
  await import('./game/earthGeo.ts');
  await picture();
  await import('./game/roadNet.ts');
  await picture();
  await import('./game/worldLogic.ts');
  await picture();
  await import('./boot.tsx');
})().catch(() => {
  // a piece went missing on the way (connection dropped, or a new version just landed): try once more
  const last = Number(sessionStorage.getItem('ow.retry') ?? 0);
  if (Date.now() - last < 15000) return;
  sessionStorage.setItem('ow.retry', String(Date.now()));
  window.location.reload();
});
