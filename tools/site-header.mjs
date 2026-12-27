// ترويسة الموقع العربية الموحّدة: المصدر الوحيد هو <header> في index.html (الصفحة الرئيسية)
import fs from 'node:fs';
import path from 'node:path';

let CACHE = null; // يُقرأ مرة واحدة بأول استدعاء، فتكون كل الصفحات بنفس النسخة حتى لو تغيّرت الرئيسية أثناء البناء
export function arHeader(ROOT, {active = '', frHref = '/fr/'} = {}) {
  if (!CACHE) {
    const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const m = src.match(/<header>[\s\S]*?<\/header>/);
    if (!m) throw new Error('header missing in index.html');
    CACHE = m[0];
  }
  let h = CACHE;
  h = h.replace(/<div id="navCategoryDropdown"[\s\S]*?<\/div>\s*(?=<\/div>\s*<\/div>\s*<div class="brand">)/, '');
  h = h.replace(/ id="(navGallery|navVideos|headerSocial)"/g, '');
  h = h.replace(/ class="active"/g, '');
  h = h.replace('href="#home"', 'href="/"').replace('href="#about"', 'href="/#about"').replace('href="#contact"', 'href="/#contact"');
  h = h.replace(/(<a href="\/fr\/")/, `<a href="${frHref}"`).replace(/<a href="\/fr\/" hreflang/, `<a href="${frHref}" hreflang`);
  const map = {home: 'href="/"', works: 'href="/works"', facades: 'href="/taghlif-wajihat-hajar"', videos: 'href="/videos"', katalog: 'href="/katalog/"'};
  if (map[active]) h = h.replace(`<a ${map[active]}`, `<a ${map[active]} class="active"`);
  // الشعار يرجع للرئيسية
  h = h.replace('<div class="brand">', '<a class="brand" href="/" style="text-decoration:none">').replace(/(<div class="sub">[^<]*<\/div>\s*<\/div>\s*)<\/div>/, '$1</a>');
  return h;
}
export const HEADER_ASSETS = '<link rel="stylesheet" href="/css/site-header.css?v=1"><link rel="stylesheet" href="/css/brand-lux.css?v=1">';
export const HEADER_JS = '<script src="/js/site-header.js" defer></script><script src="/js/search.js?v=1" defer></script>';
