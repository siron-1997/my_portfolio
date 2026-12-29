const supabaseHostname = 'sszpjlziqoogvouruaee.supabase.co';

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://${supabaseHostname}`,
  `connect-src 'self' data: blob: https://${supabaseHostname}`,
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          {
            key: 'Permissions-Policy',
            value:
              'geolocation=(self), camera=(), microphone=(), payment=(), usb=()',
          },
          {
            key: 'Content-Security-Policy-Report-Only',
            value: contentSecurityPolicy,
          },
        ],
      },
    ];
  },
  // 非本番ビルドでは解析 SDK の import 自体を除外する。
  compiler: {
    defineServer: { 'process.env.VERCEL_ENV': process.env.VERCEL_ENV ?? '' },
  },
  // R3F v9 + @react-three/postprocessing は React Strict Mode の二重 invoke と
  // forceContextLoss() の組み合わせで WebGL コンテキストが破壊されるため無効化する。
  // (development 専用の問題。production では Strict Mode は非適用のためエラーは発生しない)
  reactStrictMode: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: supabaseHostname,
        port: '',
        pathname: '/storage/v1/object/**',
      },
    ],
    /** Next.js 16 以降で必須となる quality 設定。使用している全 quality 値を列挙する */
    qualities: [1, 75, 100],
  },
  // three.js / R3F 系パッケージをサーバーバンドルから除外し、
  // Next.js 15 SSG 中の react-reconciler 起因のエラーを防ぐ
  serverExternalPackages: [
    'three',
    '@react-three/fiber',
    '@react-three/drei',
    '@react-three/postprocessing',
  ],
};

export default nextConfig;
