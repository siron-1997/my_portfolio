import {
  type CareerHistory,
  type PersonalProject,
  type SectionHeader,
  type Skills,
} from '@/types/common';

/** About ページのポータルタイトル */
export const ABOUT_PORTAL_TITLE = 'About';

/** プロフィール画像のファイルパス */
export const ABOUT_PROFILE_IMAGE_PATH = '/images/siron/siron.webp';

/** プロフィール画像の代替テキスト */
export const ABOUT_PROFILE_IMAGE_ALT = 'プロフィール画像';

const path = '/icons/';
const svg = '.svg';
const webp = '.webp';

export const INTRODUCTION: SectionHeader = {
  title: 'Junpei Oue',
  description:
    '1997年、大阪生まれ。京都精華大学で彫刻を学び、2022年に卒業しました。粘土で人の形をつくるときも、画面の中で飛行機を組み立てるときも、視点を変えると新しい形が見えてきます。今は3DCGとWeb開発を組み合わせ、見る人が自分で視点を選べる作品をつくっています。',
};

export const PRINCIPLES: SectionHeader[] = [
  {
    title: '前提から考える',
    description:
      '「なぜ今の形なのか」から考え始めます。使い慣れた仕組みにも、別の形があるかもしれません。',
  },
  {
    title: '分野をつなぐ',
    description:
      '彫刻、3DCG、Web、AI。離れた分野を組み合わせて、新しい見せ方や仕組みを探します。',
  },
  {
    title: 'つくって確かめる',
    description:
      '思いついたことは、動くものにして試します。できることも限界も、つくると見えてきます。',
  },
];

export const SKILLS: Skills[] = [
  {
    title: 'Languages & Frameworks',
    skills: [
      {
        image: path + 'html5_48x48' + svg,
        alt: 'HTML5',
        name: 'HTML5',
        year: '5 years',
        years: 5,
      },
      {
        image: path + 'css3_48x48' + svg,
        alt: 'CSS3',
        name: 'CSS3',
        year: '5 years',
        years: 5,
      },
      {
        image: path + 'javascript_48x48' + svg,
        alt: 'JavaScript',
        name: 'JavaScript',
        year: '4 years',
        years: 4,
      },
      {
        image: path + 'react' + svg,
        alt: 'React',
        name: 'React',
        year: '3 years',
        years: 3,
      },
      {
        image: path + 'next_js_100x100' + svg,
        alt: 'Next.js',
        name: 'Next.js',
        year: '3 years',
        years: 3,
      },
      {
        image: path + 'three_js' + webp,
        alt: 'Three.js',
        name: 'Three.js',
        year: '2 ~ 3 years',
        years: 2,
        maxYears: 3,
      },
      {
        image: path + 'node_js_48x48' + svg,
        alt: 'Node.js',
        name: 'Node.js',
        year: '3 months',
        years: 0.25,
      },
      {
        image: path + 'python_256x256' + svg,
        alt: 'Python',
        name: 'Python',
        year: '2 years',
        years: 2,
      },
      {
        image: path + 'fastapi_256x256' + svg,
        alt: 'FastAPI',
        name: 'FastAPI',
        year: '1 ～ 2 years',
        years: 1,
        maxYears: 2,
      },
      {
        image: path + 'sql_256x256' + svg,
        alt: 'SQL',
        name: 'SQL',
        year: '1 year',
        years: 1,
      },
    ],
  },
  {
    title: 'Development Tools',
    skills: [
      {
        image: path + 'visual_studio_code_48x48' + svg,
        alt: 'VSCode',
        name: 'VSCode',
        year: '5 years',
        years: 5,
      },
      {
        image: path + 'github_48x48' + svg,
        alt: 'GitHub',
        name: 'GitHub',
        year: '4 years',
        years: 4,
      },
      {
        image: path + 'git_48x48' + svg,
        alt: 'Git',
        name: 'Git',
        year: '4 years',
        years: 4,
      },
      {
        image: path + 'docker_256x256' + svg,
        alt: 'Docker',
        name: 'Docker',
        year: '2 years',
        years: 2,
      },
      {
        image: path + 'ubuntu_256x256' + svg,
        alt: 'Ubuntu (Linux)',
        name: 'Ubuntu (Linux)',
        year: '2 years',
        years: 2,
      },
      {
        image: path + 'blender_48x48' + svg,
        alt: 'Blender',
        name: 'Blender',
        year: '1 year',
        years: 1,
      },
      {
        image: path + 'autodesk_fusion360' + svg,
        alt: 'Fusion360',
        name: 'Fusion360',
        year: '4 years',
        years: 4,
      },
    ],
  },
];

export const CAREER_HISTORIES: CareerHistory[] = [
  {
    year: '2016',
    title: '京都精華大学 芸術学部 造形学科 立体専攻 入学',
    description:
      '塑像、木彫、石彫、ブロンズ鋳造を通じて、素材ごとの形のつくり方を学びました。\nまた、在学中に独学で3D技術（3DCAD、3Dプリンター）やプログラミングを学び、ドローンやWebサイトの制作にも取り組みました。',
    jobs: [],
  },
  {
    year: '2021',
    title: '株式会社グーテンベルク インターン勤務',
    description:
      'X（旧Twitter）でドローン制作に関する発信を行っていたことがきっかけで、3Dプリンターの開発・製造を手がける東京のモノづくりベンチャー企業へインターンとして参画。\n約2年間、2次元図面からの3Dモデル作成や修正、Webアプリケーションの開発を担当しました。',
    jobs: [
      {
        period: '2021～2022年',
        title: 'ECサイトの開発',
        description: '要件定義からテストまでを担当。',
        technology: 'Next.js / TypeScript / Three.js / Strapi',
      },
      {
        period: '2021～2023年',
        title: 'コーポレートサイトの開発',
        description: '画面の設計と実装、テストを担当。',
        technology: 'Next.js / React / Strapi',
      },
      {
        period: '2022年',
        title: '3Dプリントの見積もりを自動化するWebアプリ',
        description: '画面とサーバー側の実装、テストを担当。',
        technology: 'Next.js / Three.js / Express',
      },
      {
        period: '2023年',
        title: '加工機用のファイルを作るデスクトップアプリ',
        description: '入力内容からファイルを生成する機能を開発。',
        technology: 'Electron / React',
      },
    ],
  },
  {
    year: '2023',
    current: true,
    title: 'ラーニングギフト株式会社 入社',
    description:
      '業務用のWebアプリを、設計から実装、テスト、リリースまで担当。Pythonのバックエンドと、ReactやStreamlitのフロントエンドを手がけています。',
    jobs: [
      {
        period: '2025年～現在',
        title: '多言語対応のWebアプリ',
        description:
          '詳細設計とフロントエンドを担当。操作画面や、権限に応じた表示の切り替えを実装。',
        technology: 'React / MUI / Storybook / TanStack Query',
      },
      {
        period: '2023～2025年',
        title: 'タスク・進捗管理のBIツール',
        description:
          '設計からリリースまでを担当。データの集計とグラフ表示、APIと画面を開発。',
        technology: 'Python / FastAPI / Streamlit / Snowflake',
      },
      {
        period: '2023～2025年',
        title: 'タスク連携システム',
        description: 'タスクの登録・更新と、ファイル添付のバックエンドを開発。',
        technology: 'Python / Docker / AWS',
      },
      {
        period: '2025年',
        title: 'アプリの利用データを比較するWebアプリ',
        description: '画面の実装とAPIとの接続を担当。',
        technology: 'Next.js / TypeScript / Recharts',
      },
    ],
  },
];

export const PERSONAL_PROJECTS: PersonalProject[] = [
  {
    question: '少人数のチームでも、AIを気軽に使える環境をつくれるだろうか。',
    title: 'AI Workspace',
    description:
      'AIとの対話と、外部ツールを使う作業を一つの画面に統合。費用と導入の手間を抑えることを目指して開発しています。',
    technology: 'LibreChat / Docker / MCP',
  },
  {
    question: '画像を見て、書き写して、検索する。その手間をなくせるだろうか。',
    title: 'card-text-extractor',
    description:
      'カードの画像から文字を読み取り、外部の検索までを自動で行うツールを開発しました。',
    technology: 'OCR / 画像処理 / ブラウザ自動化',
  },
];
