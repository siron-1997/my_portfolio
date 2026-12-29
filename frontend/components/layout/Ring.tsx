import s from '@/styles/layout.module.css';

/** 外周は読み込み表示と同じ100分率。回転は矢印に影響しないように分離する。 */
export default function Ring({ arrow = false }: { arrow?: boolean }) {
  return (
    <svg
      className={s.ring}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="50" cy="50" r="46" stroke="#33296b" />
      <circle
        className={s.arc}
        cx="50"
        cy="50"
        r="46"
        pathLength="100"
        stroke="currentColor"
        strokeLinecap="round"
        transform="rotate(-90 50 50)"
      />
      {arrow && (
        <path
          d="M39 50h22m-8-8 8 8-8 8"
          stroke="currentColor"
          strokeWidth="2"
        />
      )}
    </svg>
  );
}
