/** ページ共通コンポーネントの型 */
export type SectionHeader = Readonly<{
  /** セクションのタイトル文字列 */
  title: string;

  /** セクションの説明文 */
  description: string;
}>;

/** SiteMapItem の型定義 */
export type SiteMapItem = Readonly<{
  /** ナビゲーションに表示するリンクテキスト */
  title: string;

  /** リンク先のパス */
  href: string;
}>;

/** Sns の型定義 */
export type Sns = Readonly<{
  /** SNS アイコン画像のファイルパス */
  imageFilePath: string;

  /** アイコン画像の代替テキスト */
  alt: string;

  /** SNS プロフィールページへの URL */
  href: string;
}>;

/** About ページ関連の型 */
export type Skill = Readonly<{
  /** スキルアイコン画像のパス */
  image: string;

  /** スキルアイコンの代替テキスト */
  alt: string;

  /** スキル名 */
  name: string;

  /** 経験年数の表示文字列 */
  year: string;

  /** 経験年数。範囲の場合は下限を示す。 */
  years: number;
  maxYears?: number;
}>;

/** Skills の型定義 */
export type Skills = Readonly<{
  /** スキルカテゴリのタイトル */
  title: string;

  /** カテゴリに属するスキルの配列 */
  skills: Skill[];
}>;

export type CareerHistory = SectionHeader &
  Readonly<{
    year: string;
    current?: boolean;
    jobs: readonly (SectionHeader & { period: string; technology: string })[];
  }>;

export type PersonalProject = SectionHeader &
  Readonly<{
    question: string;
    technology: string;
  }>;

/** GSAP アニメーション設定の型 */
export type AnimationFrom = Readonly<{
  /** アニメーション開始時の X 方向オフセット（px） */
  x?: number;

  /** アニメーション開始時の Y 方向オフセット（px） */
  y?: number;

  /** アニメーション開始時の不透明度（0、1） */
  opacity: number;
}>;

/** AnimationTo の型定義 */
export type AnimationTo = Readonly<{
  /** アニメーション終了時の X 方向オフセット（px） */
  x?: number;

  /** アニメーション終了時の Y 方向オフセット（px） */
  y?: number;

  /** アニメーション終了時の不透明度（0、1） */
  opacity: number;

  /** アニメーションの再生時間（秒） */
  duration: number;

  /** アニメーション開始までの遅延時間（秒） */
  delay?: number;

  /** GSAP のイージング関数名 */
  ease: string;
}>;

/** GsapAnimationConfig の型定義 */
export type GsapAnimationConfig = Readonly<{
  /** アニメーション開始時の状態 */
  from: AnimationFrom;

  /** アニメーション終了時の状態 */
  to: AnimationTo;
}>;
