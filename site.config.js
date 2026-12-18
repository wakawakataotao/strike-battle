// Single source for text shown on the site's informational pages.
// This is a preview draft: fill the empty fields and run check-publish.js before release.
module.exports = {
  serviceName: 'GAUGE BATTLE',
  officialDomain: 'https://gauge-battle.vercel.app',
  preview: true,
  previewRobots: 'noindex, nofollow',
  operatorName: 'GAUGE BATTLE 運営事務局',
  disclosure: '運営者の氏名・住所は、お問い合わせいただいた場合、遅滞なく回答します。',
  contactEmail: 'gaugebattle@gmail.com',
  copyright: '© 2026 GAUGE BATTLE. All rights reserved.',
  terms: { effectiveDate: '2026年12月15日', revisedDate: '2026年12月15日' },
  privacy: { effectiveDate: '2026年12月15日', revisedDate: '2026年12月15日' },
  services: [
    {
      id: 'hosting',
      name: 'Cloudflare Pages', provider: 'Cloudflare, Inc.',
      destination: 'Cloudflare, Inc.（Cloudflare Pages のホスティング基盤）',
      data: 'IPアドレス、リクエスト日時、アクセス先、端末・ブラウザ情報などのアクセスログ',
      purpose: 'サイトの配信、運用、セキュリティ確保',
      privacyUrl: 'https://www.cloudflare.com/privacypolicy/',
      usesCookies: false,
      hosts: [],
      codeMarkers: []
    },
    {
      id: 'advertising',
      name: 'Google AdSense', provider: 'Google LLC',
      destination: 'Google LLC（pagead2.googlesyndication.com 等）',
      data: 'IPアドレス、端末・ブラウザ情報、Cookie 等の識別子、閲覧・広告利用情報',
      purpose: '広告の配信、最適化、効果測定',
      privacyUrl: 'https://policies.google.com/privacy?hl=ja',
      usesCookies: true,
      hosts: ['pagead2.googlesyndication.com', 'googleads.g.doubleclick.net', 'tpc.googlesyndication.com', 'www.google.com'],
      codeMarkers: ['adsbygoogle.js?client=ca-pub-']
    }
  ]
};
