import { useRef } from 'react';

import s from './viewer.module.css';

export const note = '画像は効果をCGで再現したものです';

export function Comparison() {
  const slider = useRef<HTMLInputElement>(null);
  const split = useRef<HTMLDivElement>(null);
  function setPosition(value: number) {
    if (!split.current || !slider.current) return;
    slider.current.value = String(value);
    split.current.dataset.mode =
      value === 100 ? 'without' : value === 0 ? 'with' : 'split';
    split.current.style.setProperty('--manual', value + '%');
  }
  return (
    <div
      ref={split}
      className={s.split}
      data-from="11.68"
      data-to="12.45"
      data-split=""
      role="group"
      aria-label="反射の比較"
    >
      <div className={s.without} />
      <div className={s.with} />
      <input
        ref={slider}
        type="range"
        min="0"
        max="100"
        defaultValue="50"
        aria-label="フィルターなしの表示割合（%）"
        aria-describedby="comparison-hint"
        onInput={(e) => setPosition(e.currentTarget.valueAsNumber)}
      />
      <i aria-hidden="true">
        <svg
          viewBox="0 0 36 36"
          width="36"
          height="36"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m12 13 -5 5 5 5m12-10 5 5-5 5" />
        </svg>
      </i>
      <div className={s.choices}>
        <button type="button" onClick={() => setPosition(100)}>
          フィルターなし
        </button>
        <button type="button" onClick={() => setPosition(50)}>
          左右比較
        </button>
        <button type="button" onClick={() => setPosition(0)}>
          フィルターあり
        </button>
      </div>
      <span className={s.help} id="comparison-hint">
        左右にドラッグ、または矢印キーで比較
      </span>
      <small>{note}</small>
      <b />
    </div>
  );
}
