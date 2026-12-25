'use client';

import { type JSX } from 'react';

import { CssBaseline } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';

import { theme } from '@/configs/theme';

type ThemeProviderWrapperProps = {
  children: React.ReactNode;
};

/**
 * MUI テーマプロバイダー
 * App Router の SSR/Client 間で Emotion の CSS が二重挿入されないよう
 * AppRouterCacheProvider でキャッシュを統一し、Hydration mismatch を防ぐ。
 *
 * @param children - ラップ対象の子要素
 * @returns テーマ適用済みのラップ済み JSX
 */
export default function ThemeProviderWrapper({
  children,
}: ThemeProviderWrapperProps): JSX.Element {
  return (
    <AppRouterCacheProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
