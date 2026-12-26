import type { Instrumentation } from 'next';

/** 例外本文、リクエストURLやヘッダー、利用者情報は出力しない。 */
export const onRequestError: Instrumentation.onRequestError = async (
  _error,
  _request,
  context,
) => {
  if (process.env.NODE_ENV === 'production') {
    console.error('portfolio.request_failed', context.routeType);
  }
};
