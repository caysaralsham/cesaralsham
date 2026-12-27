// يضع الترويسة الموحّدة (ومعها زر البحث) في صفحة الكتالوج. مولّد الكتالوج يعيد كتابة الصفحة
// بشريطه القديم، فنستبدله هنا. يُشغَّل من build-seo.mjs ومن catalog-build.yml.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {arHeader, HEADER_ASSETS, HEADER_JS} from './site-header.mjs';

export function katalogHeader(ROOT, html) {
  const block = `<!--SEO:HEADER-->${arHeader(ROOT, {active: 'katalog'})}<!--/SEO:HEADER-->`;
  const marked = /<!--SEO:HEADER-->[\s\S]*?<!--\/SEO:HEADER-->/;
  if (marked.test(html)) return html.replace(marked, () => block);
  const top = /<div class="top">.*<\/div>(?=\r?\n)/;
  html = top.test(html) ? html.replace(top, () => block) : html.replace(/<body>/, () => '<body>' + block);
  // عناوين أقسام الكتالوج عناصر <header> أيضًا: نمنع أن تأخذ شكل ترويسة الموقع
  const reset = '<style>.ks header{position:static;background:none;box-shadow:none;backdrop-filter:none;z-index:auto;font-family:inherit}</style>';
  return html.replace('</head>', () => HEADER_ASSETS + reset + '</head>').replace('</body>', () => HEADER_JS + '</body>');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const f = path.join(ROOT, 'katalog/index.html');
  fs.writeFileSync(f, katalogHeader(ROOT, fs.readFileSync(f, 'utf8')));
}
