/** 重なって表示されている読み込み画面の数 */
let locks = 0;
/** 最初に止める前の html と body の overflow */
let previous: [string, string] = ['', ''];

/**
 * ローディング中だけページのスクロールを止めるユーティリティ関数
 * useEffect 内で使用し、戻り値をクリーンアップ関数として返すことを想定。
 *
 * 終了時は auto を残さず元の値に戻す。html と body の両方に overflow が残ると
 * body がスクロール領域になり、3D作品の position: sticky が効かなくなる。
 *
 * @param {boolean} isLoading - ローディング中の場合 true
 * @returns {() => void} overflow を元に戻すクリーンアップ関数
 * @example
 * useEffect(() => disableScroll(isLoading), [isLoading]);
 */
const disableScroll = (isLoading: boolean): (() => void) => {
  if (!isLoading) return () => {};

  const html = document.documentElement.style;
  const body = document.body.style;

  if (locks === 0) previous = [html.overflow, body.overflow];
  locks++;
  html.overflow = body.overflow = 'hidden';
  window.scrollTo(0, 0);

  return () => {
    locks--;
    // 読み込み画面が次の画面に引き継がれる間は、最後の1つが終わるまで止めておく。
    if (locks === 0) [html.overflow, body.overflow] = previous;
  };
};

export default disableScroll;
