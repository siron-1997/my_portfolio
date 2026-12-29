/** 制作ノートの公開ページとStorybookで共有するデータ。 */
export type Picture = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

type OneOrTwo<T> = readonly [T] | readonly [T, T];

export type Visual =
  | { kind: 'scene' | 'screen'; image: Picture }
  | {
      kind: 'phones';
      images: OneOrTwo<Picture> | readonly [Picture, Picture, Picture];
    }
  | { kind: 'compare'; before: Picture; after: Picture }
  | { kind: 'pages'; images: OneOrTwo<Picture> }
  | {
      kind: 'flow';
      steps:
        | readonly [string, string]
        | readonly [string, string, string]
        | readonly [string, string, string, string];
    }
  | {
      kind: 'schedule';
      rows: readonly { label: string; start: number; length: number }[];
    };

export type Chapter = { title: string; body: string; visual?: Visual };

export type NoteTitle = {
  title: string;
  /** 長い作品名に使う小さめの見出し。 */
  compact?: boolean;
  /** 日本語などで改行を優先する、先頭からの文字数。 */
  breakAt?: number;
};

export type Note = NoteTitle & {
  lead?: string;
  cover?:
    | {
        kind: 'scene';
        image: Picture;
        placement?: 'above-title' | 'beside-title';
      }
    | { kind: 'screen'; image: Picture };
  action?: { label: string; href: `/${string}` | `https://${string}` };
  facts?: readonly { label: string; value: string }[];
  english?: string;
  chapters: readonly [Chapter, ...Chapter[]];
};

export type PublishedNote = Note & { id: string; slug: string };
export type NextNote = NoteTitle & { slug: string };
