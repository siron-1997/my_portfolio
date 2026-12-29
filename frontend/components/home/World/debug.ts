import { IS_DEV } from '@/constants/common';

export * from '@/components/common/sceneDebug';

export function debugPanel() {
  return IS_DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('debug')
    : null;
}
