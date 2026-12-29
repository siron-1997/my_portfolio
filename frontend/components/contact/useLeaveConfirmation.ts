import { useEffect } from 'react';

import { CONFIRM_MESSAGE } from '@/constants/contact';

/** 編集と確認を往復しても、戻る操作を受け止める履歴は1件だけにする。 */
export default function useLeaveConfirmation(dirty: boolean) {
  useEffect(() => {
    if (!dirty) {
      if (window.history.state?.contactDraft) window.history.back();
      return;
    }

    function protect() {
      window.history.pushState(
        { contactDraft: true },
        '',
        window.location.href,
      );
    }
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    function back() {
      if (window.confirm(CONFIRM_MESSAGE)) window.history.back();
      else protect();
    }

    /** サイト内リンクは popstate も beforeunload も発生しないため、遷移の前に確認する。 */
    function leave(event: MouseEvent) {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>('a[href]');
      if (
        !link ||
        (link.target && link.target !== '_self') ||
        link.origin !== window.location.origin ||
        link.pathname === window.location.pathname ||
        window.confirm(CONFIRM_MESSAGE)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
    }

    if (!window.history.state?.contactDraft) protect();
    window.addEventListener('click', leave, true);
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('click', leave, true);
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('popstate', back);
    };
  }, [dirty]);
}
