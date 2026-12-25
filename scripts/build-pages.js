// Dependency-free static-page build. No script is added to the game page.
const fs = require('node:fs');
const path = require('node:path');
const config = require('../site.config.js');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const siteOrigin = new URL(config.officialDomain).origin;
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const line = (label, value) => value ? `<li>${escape(label)}：${escape(value)}</li>` : '';
const previewMeta = config.preview ? `<meta name="robots" content="${escape(config.previewRobots)}">` : '';
const nav = [
  ['/about', 'ゲームについて'], ['/terms', '利用規約'],
  ['/privacy', 'プライバシーポリシー'], ['/contact', 'お問い合わせ']
];
function footer() {
  return `<footer class="site-footer"><div class="site-footer__inner">
    <a class="site-footer__brand" href="/" aria-label="${escape(config.serviceName)} のゲーム画面へ"><img src="/assets/footer-brand-reference.png" alt="" width="2172" height="724" loading="lazy" decoding="async"></a>
    <p class="site-footer__tagline">Master your timing. Unleash your power.</p>
    <nav class="site-footer__nav" aria-label="サイト案内">${nav.map(([url, label]) => `<a href="${url}">${label}</a>`).join('')}</nav>
    <div class="site-footer__cookie-slot" id="cookie-settings-slot"></div>
    <p class="site-footer__copyright">${escape(config.copyright)}</p>
  </div></footer>`;
}
const playButton = '<div class="button-row"><a class="play-link" href="/">ゲームをプレイする</a></div>';
const homeButton = '<div class="button-row"><a class="play-link" href="/">ゲームに戻る</a></div>';
const operatorLines = () => `<ul class="meta-list">${line('運営者', config.operatorName)}</ul>`;
const dateLines = (dates) => dates.effectiveDate || dates.revisedDate
  ? `<ul class="meta-list">${line('制定日', dates.effectiveDate)}${line('最終改定日', dates.revisedDate)}</ul>` : '';
const servicesTable = () => `<div class="service-table-wrap"><table class="service-table"><thead><tr><th>サービス名</th><th>送信先</th><th>送信される情報</th><th>利用目的</th></tr></thead><tbody>${config.services.map((s) => `<tr><td>${escape(s.name)}<br><small>${escape(s.provider)}</small><br><a href="${escape(s.privacyUrl)}" target="_blank" rel="noopener noreferrer">プライバシーポリシー</a></td><td>${escape(s.destination)}</td><td>${escape(s.data)}</td><td>${escape(s.purpose)}<br>Cookie等：${escape(s.cookieUsage || (s.usesCookies ? '使用' : '使用なし'))}</td></tr>`).join('')}</tbody></table></div>`;
const pages = {
  about: {
    title: 'ゲームについて | GAUGE BATTLE',
    description: 'GAUGE BATTLEのゲーム内容、特徴、サービス運営についてご案内します。',
    body: `<h1>ABOUT GAUGE BATTLE</h1>
      <p class="lede">GAUGE BATTLEは、ゲージを絶妙なタイミングで止め、最高のパフォーマンスを目指すブラウザ型タイミングアクションゲームです。</p>
      <p>シンプルな操作と奥深いタイミング要素を組み合わせ、誰でも気軽に楽しめるゲーム体験を提供します。</p>
      <p>限界までゲージを引き付け、PERFECTを狙い、龍の力を解き放ちましょう。</p>
      <h2>ゲームの特徴</h2><ul><li>シンプルで直感的な操作</li><li>反射神経とタイミングを競うゲームシステム</li><li>迫力のあるアニメーションとエフェクト</li><li>スマートフォン・PC対応</li><li>ダウンロード不要</li><li>基本プレイ無料</li></ul>
      <p>GAUGE BATTLEは独立したゲームサービスです。明示されている場合を除き、第三者の企業、作品、ゲームおよびブランドとの公式な提携関係を有するものではありません。</p>
      <h2>サービス運営</h2><p>GAUGE BATTLEは、快適なゲーム体験を提供するため、継続的なサービスの改善およびコンテンツの充実に取り組んでいます。</p>
      <p>本サービスは、広告配信、スポンサーシップおよびその他の事業活動を通じて運営されています。</p><p><a href="/how-to-play">遊び方を見る</a></p>${playButton}`
  },
  'how-to-play': {
    title: '遊び方 | GAUGE BATTLE',
    description: 'GAUGE BATTLEのSTART、STOP、PERFECT判定、制限時間と記録の保存について説明します。',
    body: `<h1>HOW TO PLAY</h1><p class="lede">最高のタイミングを見極め、PERFECTを狙おう。</p>
      <h2><span class="step-number">STEP 01</span> — START</h2><p>ゲームを開始すると、ゲージが動き始めます。</p>
      <h2><span class="step-number">STEP 02</span> — TIMING</h2><p>ゲージが最大値に近づくタイミングを見極めてください。</p>
      <h2><span class="step-number">STEP 03</span> — STOP</h2><p>最適なタイミングでボタンを押し、ゲージを停止させます。ボタンのタップ・クリック、Spaceキー、Enterキーに対応しています。</p>
      <h2><span class="step-number">STEP 04</span> — PERFECT</h2><p>表示スコアが98以上でPERFECT。龍の力を解き放ちましょう。内部のゲージ値を四捨五入して判定するため、実際の境界は約97.5%です。ゲージ値が約99.5%以上なら、特別な青い炎になります。</p>
      <h2>ルールとレベル</h2><p>制限時間はすべてのレベルで3秒。時間切れは0%（MISS）です。速度はLv.1からLv.4まであり、Lv.1が最も遅く、Lv.4が最も速くなります。ランダム設定も選べます。</p>
      <h2>上達のコツ</h2><ul><li>ゲージの動きをよく観察する</li><li>タイミングを一定に保つ</li><li>繰り返し挑戦して自分の記録を更新する</li></ul>
      <h2>プレイ記録</h2><p>PERFECT回数、成功率、最高連続は、利用者のブラウザ内（localStorage）に保存されます。ブラウザのデータを消去すると記録は失われます。</p>${playButton}`
  },
  terms: {
    title: '利用規約 | GAUGE BATTLE',
    description: 'GAUGE BATTLEの利用条件、禁止事項、広告、知的財産権、健康と安全について定めます。',
    body: `<h1>GAUGE BATTLE 利用規約</h1><p>本利用規約（以下「本規約」）は、GAUGE BATTLE（以下「本サービス」）の利用条件を定めるものです。本規約は、民法に定める定型約款に該当します。</p>
      <h2>第1条（適用）</h2><p>本規約は、本サービスの運営者（以下「運営者」）と利用者との間における、本サービスの利用に関する一切の関係に適用されます。</p>
      <h2>第2条（サービス内容）</h2><p>本サービスは、ウェブブラウザを通じて提供されるオンラインゲームサービスです。</p><p>本サービスは基本プレイ無料とし、広告、スポンサーシップ、追加コンテンツその他の関連サービスを含む場合があります。</p><p>有料コンテンツまたは有料サービスを提供する場合、その料金、支払方法、提供時期その他の条件は、購入手続きの前に別途明示します。</p>
      <h2>第3条（アカウントおよび利用者情報）</h2><p>アカウント登録を必要とする機能を提供する場合、利用者は正確な情報を登録し、自己の責任においてアカウントを適切に管理するものとします。</p><p>利用者は、第三者への不正なアカウントの譲渡、貸与またはなりすましを行ってはなりません。</p>
      <h2>第4条（禁止事項）</h2><p>利用者は、以下の行為を行ってはなりません。</p><ul><li>法令または公序良俗に違反する行為</li><li>不正アクセス、改ざん、チート行為</li><li>BOT、自動操作ツール等を利用した不正なゲームプレイ</li><li>プレイ記録、スコア、ランキング等の不正操作</li><li>サーバーやネットワークに過度な負荷を与える行為</li><li>運営者または第三者の知的財産権を侵害する行為</li><li>広告の不正クリック、不正な表示回数の生成</li><li>他の利用者への嫌がらせ、誹謗中傷、迷惑行為</li><li>本サービスの正常な運営を妨害する行為</li></ul>
      <h2>第5条（プレイ記録およびランキング）</h2><p>プレイ記録は、利用者のブラウザ内に保存される場合があり、ブラウザのデータ消去等により失われることがあります。</p><p>ランキング機能を提供する場合、運営者は、不正行為、システム障害、データの異常その他の合理的な理由があるときは、プレイ記録、スコアおよびランキング情報の修正または削除を行うことがあります。</p>
      <h2>第6条（知的財産権）</h2><p>本サービスに含まれるプログラム、画像、デザイン、音声、文章、ロゴその他のコンテンツに関する知的財産権は、運営者または正当な権利者に帰属します。</p><p>法令または各素材のライセンスにより認められる場合を除き、権利者の許可なくコンテンツを複製、転載、販売または再配布することを禁止します。</p><p>通常のゲームプレイに関するスクリーンショット、プレイ動画およびSNSへの投稿は、第三者の権利を侵害せず、本サービスの信用を不当に害しない範囲で認めます。</p>
      <h2>第7条（広告およびスポンサーシップ）</h2><p>本サービスでは、第三者による広告、スポンサーコンテンツおよび外部サービスへのリンクを表示することがあります。</p><p>広告であることが明らかでない表示は行わず、スポンサーによる表示には、広告・PR・スポンサー等の表示を付します。</p><p>広告の内容、広告先の商品またはサービスに関する取引については、当該広告主またはサービス提供者が定める条件が適用されます。</p><p>利用者は、広告の不正クリックその他広告配信システムの正常な運営を妨げる行為を行ってはなりません。</p>
      <h2>第8条（サービスの変更・停止）</h2><p>運営者は、メンテナンス、システム障害、セキュリティ上の問題その他の合理的な理由により、本サービスの全部または一部を変更、一時停止または終了する場合があります。</p>
      <h2>第9条（利用制限）</h2><p>運営者は、利用者が本規約に違反した場合、違反の内容および程度に応じて、記録の削除、アカウントの停止その他必要かつ合理的な措置を講じることがあります。</p>
      <h2>第10条（未成年者の利用）</h2><p>未成年の利用者がお問い合わせ等で個人情報を送信する場合は、保護者の同意を得てください。有料サービスを提供する場合、未成年者が購入するには、法定代理人の同意が必要です。</p>
      <h2>第11条（免責事項）</h2><p>運営者は、本サービスの継続性、完全性、正確性およびすべての利用環境における正常な動作を保証するものではありません。</p><p>本サービスの利用に関して、運営者の債務不履行または不法行為により利用者に損害が生じた場合、運営者に故意または重大な過失があるときを除き、運営者の損害賠償責任は、利用者に現実に生じた直接かつ通常の損害の範囲に限られます。この制限は、運営者の軽過失による場合にのみ適用されます。ただし、法令により制限が認められない責任は、この限りではありません。</p>
      <h2>第12条（健康および安全）</h2><p>本サービスには、光の点滅、画面の動き、視覚的な演出が含まれます。光の刺激に敏感な方や体調に不安がある方は、利用に十分ご注意ください。</p><p>プレイ中に目の疲れ、めまい、吐き気、気分の悪化その他の異常を感じた場合は、直ちに利用を中止してください。長時間の連続プレイを避け、適度な休憩を取ることを推奨します。</p>
      <h2>第13条（個人情報の取扱い）</h2><p>利用者の個人情報およびその他の情報の取扱いについては、本サービスの<a href="/privacy">プライバシーポリシー</a>に従うものとします。</p>
      <h2>第14条（利用規約の変更）</h2><p>運営者は、民法に定める定型約款の変更の要件に従い、次の場合に本規約を変更することがあります。</p><ul><li>変更が利用者の一般の利益に適合する場合</li><li>変更が契約の目的に反せず、かつ変更の必要性、変更後の内容の相当性その他の事情に照らして合理的な場合</li></ul><p>変更を行う場合は、効力発生日を定め、効力発生日までに、変更する旨、変更後の内容および効力発生日を、本サービス上で周知します。</p>
      <h2>第15条（準拠法および裁判管轄）</h2><p>本規約は日本法に準拠します。本サービスに関する紛争については、法令に基づき管轄権を有する日本国内の裁判所を管轄裁判所とします。</p>
      <h2>第16条（お問い合わせ）</h2><p>本規約に関するお問い合わせは、本サービスの<a href="/contact">お問い合わせページ</a>よりご連絡ください。</p>${operatorLines()}${dateLines(config.terms)}${homeButton}`
  },
  privacy: {
    title: 'プライバシーポリシー | GAUGE BATTLE',
    description: 'GAUGE BATTLEにおける利用者情報、広告、ホスティング、外部送信、個人情報の取扱いについて説明します。',
    body: `<h1>GAUGE BATTLE プライバシーポリシー</h1><p>GAUGE BATTLE（以下「本サービス」）は、利用者のプライバシーを尊重し、個人情報その他の利用者情報を適切に取り扱います。</p>
      <h2>1. 取得する情報</h2><p>本サービスでは、利用する機能およびサービスに応じて、以下の情報を取得します。</p><ul><li>IPアドレス</li><li>ブラウザ、OSおよび端末に関する情報</li><li>アクセス日時および本サービス内の利用状況</li><li>ゲームのプレイ記録（PERFECT回数、成功率、最高連続）およびサウンド設定。これらは利用者のブラウザ内（localStorage）に保存され、運営者のサーバーには送信されません</li><li>Cookieおよびその他の識別情報</li><li>広告の表示および利用状況に関する情報</li><li>お問い合わせ時に利用者が提供した氏名、メールアドレスおよびその他の情報</li></ul><p>お問い合わせの際は、対応に必要のない機微な情報を送信しないでください。</p>
      <h2>2. 情報の利用目的</h2><ul><li>本サービスの提供、維持および改善</li><li>ゲーム体験の最適化</li><li>利用状況の分析、統計情報の作成</li><li>広告の配信、最適化および効果測定</li><li>不正利用の防止およびセキュリティの確保</li><li>お問い合わせへの対応</li><li>法令および利用規約に基づく対応</li></ul><p>運営者は、利用者の個人情報を販売しません。</p>
      <h2>3. Cookieおよびローカルストレージ</h2><ul><li>本サービスは、ゲームの設定およびプレイ記録の保存のためにlocalStorageを使用します（保存先は利用者のブラウザ内のみ）</li><li>広告配信サービスは、Cookie等を使用します</li><li>Cloudflareのセキュリティ機能が作動する場合、サイトの保護に必要なCookie等が使用されることがあります</li><li>利用者は、ブラウザの設定によりCookieの利用を制限または無効化することができます。ただし、一部の機能が正常に動作しなくなる場合があります</li><li>ブラウザのデータを消去すると、ゲームの記録が失われます</li></ul>
      <h2>4. 広告配信について</h2><p>本サービスは、${escape(config.services.find((s) => s.id === 'advertising').name)}等の第三者配信広告サービスを利用して広告を配信します。サービス名、利用目的、取得される情報、送信先は第6項の表をご覧ください。</p><p>Googleおよび第三者の広告配信事業者は、Cookie等を使用し、利用者の本サービスや他のウェブサイトへのアクセス情報に基づき広告を配信する場合があります。</p><ul><li><a href="https://myadcenter.google.com/" target="_blank" rel="noopener noreferrer">Googleの広告設定</a>からパーソナライズ広告を管理または無効化できます</li><li><a href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener noreferrer">Googleによる情報の利用</a></li><li><a href="https://optout.aboutads.info/" target="_blank" rel="noopener noreferrer">第三者配信事業者によるパーソナライズ広告の管理</a></li></ul>
      <h2>5. アクセス解析について</h2><p>本サービスでは、利用状況や表示性能を把握するため、Cloudflare Web Analyticsを利用しています。Google Analyticsは利用していません。このほか、ホスティングに伴うアクセスログは、サイトの配信、運用およびセキュリティ確保に用いられます。送信先と送信される情報は第6項の表をご覧ください。</p>
      <h2>6. 外部サービスへの情報送信（電気通信事業法に基づく公表）</h2><p>本サービスの利用者の端末から外部へ送信される情報を、以下に示します。</p>${servicesTable()}
      <h2>7. 個人情報の第三者提供</h2><p>運営者は、以下の場合を除き、取得した個人情報を第三者に提供しません。</p><ul><li>利用者本人の同意がある場合</li><li>法令に基づく場合</li><li>人の生命、身体または財産の保護に必要な場合で、法令上認められる場合</li><li>その他、適用法令により認められる場合</li></ul><p>サービス運営に必要な業務を外部事業者へ委託する場合は、適用法令に従い、必要かつ適切な管理を行います。</p>
      <h2>8. 情報の管理および保存期間</h2><p>運営者は、取得した情報の漏えい、不正アクセス、滅失および改ざんを防止するため、必要かつ適切な安全管理措置を講じます。取得した情報は、利用目的の達成に必要な期間または法令上必要な期間に限り保存します。お問い合わせで受け取った氏名、メールアドレスおよびお問い合わせ内容は、対応完了後、遅滞なく削除します。ただし、法令上保存が必要な場合を除きます。</p>
      <h2>9. 利用者の権利</h2><p>利用者は、適用法令に基づき、自己の個人情報の開示、訂正、削除、利用停止その他の必要な請求を行うことができます。請求は、<a href="/contact">お問い合わせ窓口</a>までご連絡ください。</p>
      <h2>10. 未成年者</h2><p>未成年の利用者がお問い合わせ等で個人情報を送信する場合は、保護者の同意を得てください。</p>
      <h2>11. 提供地域</h2><p>本サービスは、日本国内の利用者を対象に、日本の法令に基づいて提供しています。</p>
      <h2>12. プライバシーポリシーの変更</h2><p>本ポリシーは、法令、サービス内容および運営方針の変更等に応じて改定する場合があります。重要な変更は、本サービス上で周知します。</p>
      <h2>13. 運営者情報およびお問い合わせ</h2>${operatorLines()}<p>お問い合わせ：<a href="/contact">お問い合わせページ</a></p>${dateLines(config.privacy)}${homeButton}`
  },
  contact: {
    title: 'お問い合わせ | GAUGE BATTLE',
    description: 'GAUGE BATTLEへのゲーム、広告掲載、提携、法務・プライバシーに関するお問い合わせ案内。',
    body: `<h1>CONTACT</h1><p class="lede">GAUGE BATTLEをご利用いただき、ありがとうございます。</p><p>ゲームに関するお問い合わせ、広告掲載、スポンサーシップおよびビジネスに関するご相談を受け付けています。</p>
      <h2>General Support</h2><ul><li>ゲームに関するお問い合わせ</li><li>不具合のご報告</li><li>ご意見・ご要望</li><li>アカウントおよびプレイ記録に関するお問い合わせ（機能を提供する場合）</li></ul>
      <h2>Business &amp; Partnerships</h2><ul><li>広告掲載</li><li>スポンサーシップ</li><li>ブランドコラボレーション</li><li>イベントおよびキャンペーン</li><li>法人・店舗との業務提携</li><li>その他のビジネスに関するご相談</li></ul>
      <h2>Legal &amp; Privacy</h2><ul><li>著作権および知的財産権</li><li>個人情報の取扱い</li><li>利用規約およびプライバシーポリシー</li></ul>
      <h2>Contact Information</h2><p>お問い合わせの際は、お問い合わせ内容を具体的に記載してください。不具合のご報告については、ご利用の端末、ブラウザおよび不具合が発生した状況を併せて記載してください。</p>
      ${operatorLines()}${config.contactEmail ? `<p>メール：<a href="mailto:${escape(config.contactEmail)}">${escape(config.contactEmail)}</a></p>` : ''}${dateLines(config.contact)}${homeButton}`
  }
};
function documentFor(slug, page) {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#04152a">${previewMeta}<title>${escape(page.title)}</title><meta name="description" content="${escape(page.description)}"><link rel="canonical" href="${escape(siteOrigin)}/${slug}/"><link rel="stylesheet" href="/site-pages.css"></head><body class="info-page"><header class="info-header"><a href="/">← ${escape(config.serviceName)} に戻る</a></header><main class="info-main">${page.body}</main>${footer()}</body></html>`;
}
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const filename of ['game.js', 'styles.css', 'site-pages.css']) fs.copyFileSync(path.join(root, filename), path.join(out, filename));
fs.cpSync(path.join(root, 'assets'), path.join(out, 'assets'), { recursive: true });
for (const filename of fs.readdirSync(root).filter((name) => name === 'ads.txt' || /^favicon(?:[-.].*)?$/i.test(name))) {
  const source = path.join(root, filename);
  if (fs.statSync(source).isFile()) fs.copyFileSync(source, path.join(out, filename));
}
const game = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!game.includes('<!-- SITE_FOOTER -->')) throw new Error('Game footer marker missing');
fs.writeFileSync(path.join(out, 'index.html'), game
  .replace('<meta name="theme-color" content="#04152a">', (match) => `${match}\n    <link rel="canonical" href="${escape(siteOrigin)}/">${previewMeta ? `\n    ${previewMeta}` : ''}`)
  .replace('<!-- SITE_FOOTER -->', footer()));
for (const [slug, page] of Object.entries(pages)) {
  const target = path.join(out, slug);
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(target, 'index.html'), documentFor(slug, page));
}
// Let crawlers see the preview noindex meta; the sitemap is empty until release.
fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n${config.preview ? '' : `\nSitemap: ${siteOrigin}/sitemap.xml\n`}`);
const urls = config.preview ? [] : ['/', ...Object.keys(pages).map((slug) => `/${slug}/`)];
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>${escape(siteOrigin + url)}</loc></url>`).join('\n')}${urls.length ? '\n' : ''}</urlset>\n`);
console.log(`Built game and five informational pages in dist/ (preview: ${config.preview}).`);
