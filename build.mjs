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
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const env = (name) => (process.env[name] || '').trim();
const url = env('SUPABASE_URL').replace(/\/+$/, '');
const key = env('SUPABASE_ANON_KEY');
const site = env('SITE_URL').replace(/\/+$/, '');

function check(name, value, re) {
  if (value && !re.test(value)) {
    console.error(`✗ ${name} doesn't look right: ${value}`);
    process.exit(1);
  }
}
check('SUPABASE_URL', url, /^https:\/\/[a-z0-9.-]+(:\d+)?$/i);
check('SUPABASE_ANON_KEY', key, /^[A-Za-z0-9._-]+$/);
check('SITE_URL', site, /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i);

let src = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const fill = (placeholder, value) => { if (value) src = src.replaceAll(placeholder, value); };
fill('__SUPABASE_URL__', url);
fill('__SUPABASE_ANON_KEY__', key);
fill('__SITE_URL__', site);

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
<body>
${body.trim()}
</body>
</html>
`;

mkdirSync(new URL('./dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('./dist/index.html', import.meta.url), html);

if (url && key) console.log(`✓ Built dist/index.html, saving signups to ${url}`);
else console.warn('⚠ Built dist/index.html in PREVIEW mode: set SUPABASE_URL and SUPABASE_ANON_KEY so signups are saved.');
