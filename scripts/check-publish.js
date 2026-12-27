// Run with `node scripts/check-publish.js`. A failing draft is expected.
// This is a release gate, not a substitute for checking real network requests.
const fs = require('node:fs');
const path = require('node:path');
const config = require('../site.config.js');
const root = path.resolve(__dirname, '..');
const warnings = [];
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
if (config.preview === true) warnings.push('プレビュー設定が true のままです。');

for (const [name, value] of [
  ['運営者名', config.operatorName], ['メールアドレス', config.contactEmail],
  ['利用規約の制定日', config.terms.effectiveDate], ['利用規約の最終改定日', config.terms.revisedDate],
  ['プライバシーポリシーの制定日', config.privacy.effectiveDate], ['プライバシーポリシーの最終改定日', config.privacy.revisedDate]
]) if (!String(value || '').trim()) warnings.push(`${name}が未設定です。`);

const gamePage = read('index.html');
try {
  if (new URL(config.officialDomain).protocol !== 'https:') warnings.push('正式URLは HTTPS にしてください。');
} catch { warnings.push('正式URLの形式が不正です。'); }
const publisherId = gamePage.match(/<script\b[^>]*\bsrc="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-(\d+)"/i)?.[1];
const adsLine = publisherId && `google.com, pub-${publisherId}, DIRECT, f08c47fec0942fa0`;
if (!adsLine || !fs.existsSync(path.join(root, 'ads.txt')) || !read('ads.txt').split(/\r?\n/).includes(adsLine)) {
  warnings.push('ads.txt に head の AdSense 審査用スクリプトのパブリッシャーIDと一致する行がありません。');
}
for (const service of config.services) {
  if (!service.name || !service.provider || !service.destination || !service.data || !service.purpose || !service.privacyUrl || typeof service.usesCookies !== 'boolean') {
    warnings.push(`services の ${service.id || '項目'} に必須情報がありません。`);
  }
  for (const marker of service.codeMarkers || []) {
    if (!gamePage.includes(marker)) warnings.push(`${service.name} のコード「${marker}」がゲームページにありません。`);
  }
}

// Static first-party code: list all URLs that can automatically load or send data.
// Policy links are intentionally excluded; a link click is not automatic transmission.
const resources = [read('index.html'), read('styles.css'), read('site-pages.css'), read('game.js')];
const external = new Set();
const addUrl = (url) => {
  if (!/^https?:\/\//i.test(url)) return;
  try { external.add(new URL(url.replace(/&amp;/g, '&')).hostname); }
  catch { warnings.push(`外部URLを解析できません: ${url}`); }
};
for (const source of resources) {
  for (const match of source.matchAll(/<(?:script|img|audio|video|source|iframe)\b[^>]*\bsrc=["']([^"']+)["']/gi)) addUrl(match[1]);
  for (const match of source.matchAll(/<link\b([^>]*)\bhref=["']([^"']+)["']/gi)) {
    // Canonical URLs identify a page; browsers do not fetch them automatically.
    if (!/\brel=["']canonical["']/i.test(match[1])) addUrl(match[2]);
  }
  for (const match of source.matchAll(/(?:@import|url\()\s*["']?(https?:\/\/[^\s"')]+)/gi)) addUrl(match[1]);
  for (const match of source.matchAll(/(?:fetch|sendBeacon|open|WebSocket|EventSource|importScripts)\s*\(\s*["'`](https?:\/\/[^"'`]+)/g)) addUrl(match[1]);
  // Also catch hard-coded network URLs in application JS, even if constructed later.
  if (source === resources[3]) for (const match of source.matchAll(/https?:\/\/[^\s"'`<>]+/g)) addUrl(match[0]);
}
const declaredHosts = new Set(config.services.flatMap((service) => service.hosts || []));
for (const host of external) if (!declaredHosts.has(host)) warnings.push(`ポリシーにない外部通信先: ${host}`);

if (warnings.length) {
  for (const warning of warnings) console.warn(`公開前警告: ${warning}`);
  console.error(`公開不可: ${warnings.length} 件の確認事項があります。`);
  process.exitCode = 1;
} else {
  console.log(`静的な公開前チェックに合格。自動通信先: ${[...external].join(', ') || 'なし'}`);
  console.log('運営者は実際のブラウザ通信、取得情報、法務文面を公開直前に再確認してください。');
}
