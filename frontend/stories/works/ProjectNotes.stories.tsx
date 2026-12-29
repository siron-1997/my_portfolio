import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Footer, Header } from '@/components/layout';
import NotePage from '@/components/works/notes/NotePage';
import { projectNotes } from '@/constants/projectNotes';
import type { Note, Picture } from '@/types/notes';

import after from '../assets/notes/after.jpg';
import before from '../assets/notes/before.jpg';
import about from '../assets/notes/pc-about.jpg';
import works from '../assets/notes/pc-works.jpg';
import profile from '../assets/notes/phone-about.jpg';
import contact from '../assets/notes/phone-contact.jpg';
import list from '../assets/notes/phone-works.jpg';
import proposal from '../assets/notes/proposal.svg';
import report from '../assets/notes/report.svg';

const meta = {
  title: 'Works/ProjectNotes',
  component: NotePage,
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true, navigation: { pathname: '/works/example' } },
  },
  decorators: [
    (Story) => (
      <>
        <Header />
        <main>
          <Story />
        </main>
        <Footer />
      </>
    ),
  ],
} satisfies Meta<typeof NotePage>;
export default meta;
type Story = StoryObj<typeof meta>;

// ViteのURLとNext.jsの静的画像メタデータの両方を扱う。
function photo(
  source: string | { src: string },
  alt: string,
  width: number,
  height: number,
): Picture {
  return {
    src: typeof source === 'string' ? source : source.src,
    alt,
    width,
    height,
  };
}

const desktop = photo(works, '作品一覧の画面', 1280, 836);
const phones = [
  photo(profile, 'スマホのプロフィール画面', 585, 7506),
  photo(list, 'スマホの作品一覧', 585, 1889),
  photo(contact, 'スマホのお問い合わせ画面', 585, 1401),
] as const;
const documents = [
  photo(proposal, '見出しと図を配置した資料の例', 420, 594),
  photo(report, '資料を2列で整理した例', 420, 594),
] as const;

const web = {
  title: 'ポートフォリオサイト',
  breakAt: 7,
  lead: '作品の一覧から連絡まで、同じ流れで見られるように画面を作り直しました。',
  action: { label: 'サイトを見る', href: 'https://example.com/' },
  cover: { kind: 'screen', image: desktop },
  facts: [
    { label: '種類', value: 'サイト制作' },
    { label: '担当範囲', value: '企画・デザイン・実装' },
    { label: '使ったもの', value: 'Next.js / React / Three.js' },
  ],
  chapters: [
    {
      title: '作品を一覧から選ぶ',
      body: '上位3件を大きく見せ、説明も一緒に出します。種類で絞り込めるので、作品が増えても探せます。',
      visual: { kind: 'screen', image: desktop },
    },
    {
      title: '長いページは、枠の中で流れる',
      body: '横長の枠に入りきらない画面は、切り取らずに見せます。読み進めると、枠の中を上から下へ流れます。',
      visual: {
        kind: 'screen',
        image: photo(about, 'プロフィールの長い画面', 1280, 3420),
      },
    },
    {
      title: 'スマホの画面を並べる',
      body: '縦長の画面は、3つまで横に並べます。同じ枠の高さにそろえるので、横長の画面と続けても見た目が乱れません。',
      visual: { kind: 'phones', images: phones },
    },
    {
      title: '画像のない章は、文章を広く置く',
      body: '判断した理由や、画像を公開できない内容を説明する章です。枠を出さず、文章だけで読めるようにします。前後の章に画像があっても、そのまま続けられます。',
    },
    {
      title: '変更の前後を比べる',
      body: '作り直した仕事では、変更前と変更後を並べます。画像の下に、どちらの画面かを必ず書きます。',
      visual: {
        kind: 'compare',
        before: photo(before, '更新前の制作ノート', 1000, 625),
        after: photo(after, '更新後の制作ノート', 1000, 625),
      },
    },
  ],
} as const satisfies Note;

const plan = {
  title: '企画のタイトル',
  lead: '何のための企画かを、1〜2文で書きます。見せる画像がない作品は、題名を大きく置いて始めます。',
  facts: [
    { label: '種類', value: '企画' },
    { label: '担当範囲', value: '調査・企画・資料作成' },
    { label: '期間', value: '必要なときだけ書く' },
  ],
  chapters: [
    {
      title: '背景と課題を書く',
      body: 'だれが、何に困っていたのかを書きます。流れで説明できる内容は、写真の代わりに簡単な図を置きます。',
      visual: { kind: 'flow', steps: ['課題', '企画', '検証'] },
    },
    {
      title: '資料の一部を見せる',
      body: '縦長の資料は、ページ全体が見える大きさで並べます。社内の書類や顧客の情報は載せず、公開できるページだけを使います。',
      visual: { kind: 'pages', images: documents },
    },
    {
      title: '進め方を見せる',
      body: '期間や順番は、短い表や図にまとめます。細かい日付より、何をどの順に進めたかが伝わる形にします。',
      visual: {
        kind: 'schedule',
        rows: [
          { label: '調査', start: 0, length: 28 },
          { label: '企画', start: 22, length: 34 },
          { label: '試作', start: 50, length: 26 },
          { label: '検証', start: 72, length: 28 },
        ],
      },
    },
    {
      title: '結果と学びを書く',
      body: '公開できる数字があれば書きます。ない場合は、分かったことや次に直したいことを文章で書きます。',
    },
  ],
} as const satisfies Note;

export const Website: Story = {
  name: 'サイト制作',
  args: { note: web, next: projectNotes[0] },
};
export const Planning: Story = {
  name: '企画',
  args: { note: plan, next: projectNotes[2] },
};
export const Scene: Story = {
  name: '場面',
  args: { note: projectNotes[0], next: projectNotes[1] },
};
export const Single: Story = {
  name: '1章のみ',
  args: {
    note: {
      title: '資料1枚',
      chapters: [
        {
          ...plan.chapters[1],
          visual: { kind: 'pages', images: [documents[0]] },
        },
      ],
    },
  },
};
export const TextOnly: Story = {
  name: '文章のみ',
  args: {
    note: { title: '文章のみ', chapters: [web.chapters[3], plan.chapters[3]] },
  },
};
export const Eight: Story = {
  name: '8章と長い文章',
  args: {
    note: {
      title: '8章の例',
      chapters: [
        { ...web.chapters[2], visual: { kind: 'phones', images: [phones[0]] } },
        {
          ...web.chapters[2],
          visual: { kind: 'phones', images: [phones[0], phones[1]] },
        },
        {
          ...plan.chapters[0],
          visual: { kind: 'flow', steps: ['企画', '検証'] },
        },
        {
          ...plan.chapters[0],
          visual: { kind: 'flow', steps: ['調査', '企画', '試作', '検証'] },
        },
        web.chapters[3],
        plan.chapters[3],
        { ...web.chapters[1], body: web.chapters[1].body.repeat(18) },
        web.chapters[4],
      ],
    },
  },
};
