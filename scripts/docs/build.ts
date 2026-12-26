import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, extname, relative } from 'node:path';
import { marked } from 'marked';

const root = resolve(process.cwd());
const document = resolve(root, 'docs/COME_L_HO_FATTO.md');
const mime: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
function dataUrl(path: string) {
  if (relative(root, path).startsWith('..')) throw new Error('Article asset must stay in the repository');
  return `data:${mime[extname(path)] ?? 'application/octet-stream'};base64,${readFileSync(path).toString('base64')}`;
}
const diagram = readFileSync(resolve(root, 'docs/architecture.svg'), 'utf8');
const markdown = readFileSync(document, 'utf8').replace(/```mermaid\n[\s\S]*?\n```/g, '<div id="architecture-placeholder"></div>');
let article = marked.parse(markdown, { async: false });
article = article.replace('<div id="architecture-placeholder"></div>', () => `<div class="diagram">${diagram}</div>`);
article = article.replace(/(<img\b[^>]*\bsrc=")([^"\n]+)(")/g, (_match, before, url: string, after) => {
  if (/^(https?:|data:)/.test(url)) throw new Error('Article images must be bundled locally');
  return before + dataUrl(resolve(dirname(document), url)) + after;
});
// Repository file links remain readable references; source browsing stays in the developer document.
article = article.replace(/<a\b[^>]*href="(?!https?:|#)[^"]*"[^>]*>([\s\S]*?)<\/a>/g, '<span class="reference">$1</span>');
const sections = article.split(/(?=<h2>)/);
article = sections.map((section, index) => {
  const heading = section.match(/^<h2>([\s\S]*?)<\/h2>/);
  const title = heading?.[1] ?? 'Overview';
  const content = heading ? section.slice(heading[0].length) : section;
  return `<details class="chapter"><summary>${title}</summary>${content}</details>`;
}).join('\n');
const regular = dataUrl(resolve(root, 'node_modules/@expo-google-fonts/nunito-sans/400Regular/NunitoSans_400Regular.ttf'));
const bold = dataUrl(resolve(root, 'node_modules/@expo-google-fonts/nunito-sans/700Bold/NunitoSans_700Bold.ttf'));
const grain = dataUrl(resolve(root, 'src/ui/organica/grana.png'));
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"><style>
@font-face{font-family:Nunito;src:url('${regular}')}@font-face{font-family:Nunito;src:url('${bold}');font-weight:700}
*{box-sizing:border-box}html{background:#1b36a6}body{margin:0;padding:16px 18px 40px;color:#fbf4e6;background-image:url('${grain}');font:16px/1.65 Nunito,sans-serif;overflow-wrap:anywhere}h1,h2,h3{line-height:1.25;font-weight:700;margin:28px 0 12px}h1{font-size:30px}h2{font-size:24px}h3{font-size:20px}p{margin:12px 0}a{color:#f4b68c;text-underline-offset:3px}img{max-width:100%;height:auto}p[align] img{width:100%!important;max-width:640px!important;display:block;margin:12px auto}pre{overflow-x:auto;background:#142b80;padding:14px;border-radius:12px;font-size:13px;white-space:pre}code{font-family:monospace}table{border-collapse:collapse;display:block;overflow-x:auto}td,th{padding:10px;border-bottom:1px solid #536dd8;text-align:left}blockquote{margin:12px 0;padding-left:14px;border-left:2px solid #f4b68c}summary{min-height:48px;padding:12px 0;cursor:pointer}.diagram{overflow-x:auto;background:#fbf4e6;padding:12px;border-radius:12px}.diagram svg{width:2200px;max-width:none;height:auto}.reference{color:#d0daf4}ul,ol{padding-left:24px}li{margin:8px 0}
</style></head><body>${article}</body></html>`;
const output = resolve(root, 'src/contenuti/come-l-ho-fatto.generated.html');
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, html);
console.log(`Built offline story (${Math.round(Buffer.byteLength(html) / 1024)} KiB).`);
