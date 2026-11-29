// Builds the deployable site: dist/index.html
//
//   SUPABASE_URL=https://xxxx.supabase.co \
//   SUPABASE_ANON_KEY=your-anon-or-publishable-key \
//   SITE_URL=https://questly.ai \
//   node build.mjs
//
// index.html is written as a Claude artifact page (no <html>/<head> wrapper), so this
// script adds the document wrapper, moves the title/meta/styles into <head>, and fills
// in the Supabase settings. Without the settings the form stays in preview mode.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';

const env = (name) => (process.env[name] || '').trim();
const url = env('SUPABASE_URL').replace(/\/+$/, '');
const key = env('SUPABASE_ANON_KEY');
// SITE_URL is optional on Vercel: it falls back to the project's production domain,
// which Vercel provides at build time (your custom domain once you add one).
const vercelHost = env('VERCEL_PROJECT_PRODUCTION_URL').replace(/^https?:\/\//, '').replace(/\/+$/, '');
const site = (env('SITE_URL') || (vercelHost ? `https://${vercelHost}` : '')).replace(/\/+$/, '');
// Launch switch: set APP_URL (e.g. https://questly-app.vercel.app) and the page swaps every
// waitlist form for a "Start free" button pointing at the app. Unset = waitlist mode.
const app = env('APP_URL').replace(/\/+$/, '');

function check(name, value, re) {
  if (value && !re.test(value)) {
    console.error(`✗ ${name} doesn't look right: ${value}`);
    process.exit(1);
  }
}
check('SUPABASE_URL', url, /^https:\/\/[a-z0-9.-]+(:\d+)?$/i);
check('SUPABASE_ANON_KEY', key, /^[A-Za-z0-9._-]+$/);
check('SITE_URL', site, /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i);
check('APP_URL', app, /^https:\/\/[a-z0-9.-]+$/i);

let src = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const fill = (placeholder, value) => { if (value) src = src.replaceAll(placeholder, value); };
fill('__SUPABASE_URL__', url);
fill('__SUPABASE_ANON_KEY__', key);
fill('__SITE_URL__', site);
// Without APP_URL the launch-only links are hidden; point them somewhere harmless anyway.
src = src.replaceAll('__APP_URL__', app || '');
if (!app) src = src.replaceAll('href="/signup"', 'href="#join"');
// No known address: point share tags at the site root instead of a placeholder.
src = src.replaceAll('__SITE_URL__/', '/');

const cut = src.indexOf('</style>');
if (cut === -1) { console.error('✗ index.html has no <style> block'); process.exit(1); }
const head = src.slice(0, cut + '</style>'.length);
const body = src.slice(cut + '</style>'.length);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px/1.4 system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
${head.trim()}
</head>
<body${app ? ' class="launched"' : ''}>
${body.trim()}
</body>
</html>
`;

const dist = new URL('./dist/', import.meta.url);
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
const pub = new URL('./public/', import.meta.url);
if (existsSync(pub)) cpSync(pub, dist, { recursive: true });
writeFileSync(new URL('./index.html', dist), html);

console.log(app ? `✓ LAUNCHED: buttons point to ${app}/signup` : '✓ Waitlist mode (set APP_URL to switch to "Start free")');
console.log(`✓ Site address: ${site || '(none: invite links use the address the page is opened at)'}`);
if (url && key) console.log(`✓ Built dist/index.html, saving signups to ${url}`);
else console.warn('⚠ Built dist/index.html in PREVIEW mode: set SUPABASE_URL and SUPABASE_ANON_KEY so signups are saved.');
