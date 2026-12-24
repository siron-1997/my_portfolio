import '@/styles/globals.css';

import localFont from 'next/font/local';
import Script from 'next/script';

import type { Metadata } from 'next';
import NextTopLoader from 'nextjs-toploader';

import { Footer, Header } from '@/components/layout';
import { APP_THEME_COLORS, COLOR_PALETTE } from '@/constants/colors';
import { ThemeProviderWrapper } from '@/contexts';

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

/** Noto Sans JP フォントの設定 */
const notoSansJP = localFont({
  src: [
    {
      path: '../public/fonts/Noto_Sans_JP/NotoSansJP-Bold.woff2',
      weight: '700',
    },
    {
      path: '../public/fonts/Noto_Sans_JP/NotoSansJP-Regular.woff2',
      weight: '400',
    },
  ],
  preload: false,
  variable: '--font-noto-sans-jp',
  display: 'swap',
});

/** Roboto フォントの設定 */
const roboto = localFont({
  src: [
    { path: '../public/fonts/Roboto/Roboto-Bold.woff2', weight: '700' },
    { path: '../public/fonts/Roboto/Roboto-Medium.woff2', weight: '500' },
    { path: '../public/fonts/Roboto/Roboto-Regular.woff2', weight: '400' },
  ],
  variable: '--font-roboto',
  display: 'swap',
});

/** サイトオーナー名 */
const myName = 'Junpei Oue';

const xUserName = '@Jsiron2029';

const site = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL &&
      'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.BASE_URL ||
    'http://localhost:3000',
);
const imagePath = new URL('/og', site);
const description =
  'Junpei Oue のポートフォリオ。3DCGやWeb開発、ブラウザで操作できる立体作品を紹介します。';

export const metadata: Metadata = {
  metadataBase: site,
  description,
  title: {
    default: myName,
    template: `${myName} | %s`,
  },
  keywords: 'Siron-1997,portfolio',
  openGraph: {
    title: myName,
    description,
    siteName: myName,
    images: [
      {
        url: imagePath,
        width: 1200,
        height: 630,
        alt: 'Junpei Oue — Creative Developer / 3D Artist',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: xUserName,
    creator: xUserName,
    title: myName,
    description,
    images: [imagePath],
  },
};

type RootLayoutProps = {
  children: React.ReactNode;
};

export default function RootLayout({ children }: Readonly<RootLayoutProps>) {
  /** Google Analytics のトラッキングID */
  const googleAnalyticsId = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS;

  return (
    <html suppressHydrationWarning lang="ja">
      <head>
        {/** Favicon 設定 */}
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/images/favicons/apple-touch-icon.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/images/favicons/favicon-32x32.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/images/favicons/favicon-16x16.png"
        />
        <link rel="manifest" href="/images/favicons/site.webmanifest" />
        <link
          rel="mask-icon"
          href="/images/favicons/safari-pinned-tab.svg"
          color="#5bbad5"
        />
        <meta
          name="msapplication-TileColor"
          content={COLOR_PALETTE.faviconTileColor}
        />
        <meta name="theme-color" content={COLOR_PALETTE.white} />

        {/* Google Analytics の設定 */}
        {googleAnalyticsId && (
          <>
            <Script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`}
              strategy="afterInteractive"
            />
            <Script
              id="google-analytics"
              strategy="afterInteractive"
              onLoad={() => {
                window.dataLayer = window.dataLayer || [];
                window.gtag = (...args: unknown[]) => {
                  window.dataLayer.push(args);
                };
                window.gtag('js', new Date());
                window.gtag('config', googleAnalyticsId, {
                  page_path: window.location.pathname,
                });
              }}
            />
          </>
        )}
      </head>

      <body
        suppressHydrationWarning
        className={`${notoSansJP.className} ${roboto.className}`}
      >
        {/* ページ読み込み時のトップローダー */}
        <NextTopLoader
          color={APP_THEME_COLORS.navigation}
          initialPosition={0.08}
          crawlSpeed={200}
          height={3}
          crawl
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow={`0 0 10px ${APP_THEME_COLORS.navigation},0 0 5px ${APP_THEME_COLORS.navigation}`}
          zIndex={9999}
        />

        {/* メイン */}
        <ThemeProviderWrapper notoSansJP={notoSansJP} roboto={roboto}>
          <Header />
          <main>{children}</main>
          <Footer />
        </ThemeProviderWrapper>
      </body>
    </html>
  );
}
