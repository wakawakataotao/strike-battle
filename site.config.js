// Single source for text shown on the site's informational pages.
// Public indexing is enabled for the official Cloudflare Pages URL.
module.exports = {
  serviceName: 'GAUGE BATTLE',
  officialDomain: 'https://gaugebattle.pages.dev',
  preview: false,
  previewRobots: 'noindex, nofollow',
  operatorName: 'GAUGE BATTLE 運営事務局',
  disclosure: '運営者の氏名・住所は、お問い合わせいただいた場合、遅滞なく回答します。',
  contactEmail: 'gaugebattle@gmail.com',
  copyright: '© 2026 GAUGE BATTLE. All rights reserved.',
  terms: { effectiveDate: '2026年12月15日', revisedDate: '2026年12月26日' },
  privacy: { effectiveDate: '2026年12月15日', revisedDate: '2026年12月26日' },
  contact: { revisedDate: '2026年12月26日' },
  services: [
    {
      id: 'hosting',
      name: 'Cloudflare Pages', provider: 'Cloudflare, Inc.',
      destination: 'Cloudflare, Inc.（Cloudflare Pages のホスティング基盤）',
      data: 'IPアドレス、リクエスト日時、アクセス先、端末・ブラウザ情報などのアクセスログ。セキュリティ機能が作動する場合はCookie等の識別子',
      purpose: 'サイトの配信、運用、セキュリティ確保',
      privacyUrl: 'https://www.cloudflare.com/privacypolicy/',
      usesCookies: true,
      cookieUsage: 'セキュリティ機能が作動する場合に使用',
      hosts: [],
      codeMarkers: []
    },
    {
      id: 'webAnalytics',
      name: 'Cloudflare Web Analytics', provider: 'Cloudflare, Inc.',
      destination: 'Cloudflare, Inc.（cloudflareinsights.com 等）',
      data: '閲覧ページのURL、参照元、ブラウザ・端末情報、表示速度などの性能情報',
      purpose: '利用状況の分析、表示性能の改善',
      privacyUrl: 'https://www.cloudflare.com/privacypolicy/',
      usesCookies: false,
      hosts: ['static.cloudflareinsights.com'],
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
