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

    if (!window.history.state?.contactDraft) protect();
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('popstate', back);
    };
  }, [dirty]);
}
