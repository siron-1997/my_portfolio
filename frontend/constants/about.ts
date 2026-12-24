import {
  type CareerHistory,
  type SectionHeader,
  type Skills,
} from '@/types/common';

/** About ページのポータルタイトル */
export const ABOUT_PORTAL_TITLE = 'About';

/** プロフィール画像のファイルパス */
export const ABOUT_PROFILE_IMAGE_PATH = '/images/siron/siron.webp';

/** プロフィール画像の代替テキスト */
export const ABOUT_PROFILE_IMAGE_ALT = 'プロフィール画像';

/** プロフィール画像要素の ID */
export const ABOUT_PROFILE_IMAGE_ID = 'profile-image';

/** 自己紹介セクション要素の ID */
export const ABOUT_INTRODUCTION_SECTION_ID = 'about-introduction-section';

/** キャリアヒストリーアイテムのクラス名 */
export const ABOUT_CAREER_HISTORY_ITEM_CLASS = 'career-history-item';

const path = '/icons/';
const svg = '.svg';
const webp = '.webp';

export const INTRODUCTION: SectionHeader = {
  title: 'Junpei Oue',
  description:
    '1997年、大阪生まれ。京都精華大学で彫刻を学び、2022年に卒業しました。粘土で人の形をつくるときも、画面の中で飛行機を組み立てるときも、視点を変えると新しい形が見えてきます。今は3DCGとWeb開発を組み合わせ、見る人が自分で視点を選べる作品をつくっています。',
};

export const SKILLS: Skills[] = [
  {
    title: 'Languages & Frameworks',
    skills: [
      {
        image: path + 'html5_48x48' + svg,
        alt: 'HTML5',
        name: 'HTML5',
        year: '5 years',
      },
      {
        image: path + 'css3_48x48' + svg,
        alt: 'CSS3',
        name: 'CSS3',
        year: '5 years',
      },
      {
        image: path + 'javascript_48x48' + svg,
        alt: 'JavaScript',
        name: 'JavaScript',
        year: '4 years',
      },
      {
        image: path + 'react' + svg,
        alt: 'React',
        name: 'React',
        year: '3 years',
      },
      {
        image: path + 'next_js_100x100' + svg,
        alt: 'Next.js',
        name: 'Next.js',
        year: '3 years',
      },
      {
        image: path + 'three_js' + webp,
        alt: 'Three.js',
        name: 'Three.js',
        year: '2 ~ 3 years',
      },
      {
        image: path + 'node_js_48x48' + svg,
        alt: 'Node.js',
        name: 'Node.js',
        year: '3 months',
      },
      {
        image: path + 'python_256x256' + svg,
        alt: 'Python',
        name: 'Python',
        year: '2 years',
      },
      {
        image: path + 'fastapi_256x256' + svg,
        alt: 'FastAPI',
        name: 'FastAPI',
        year: '1 ～ 2 years',
      },
      {
        image: path + 'sql_256x256' + svg,
        alt: 'SQL',
        name: 'SQL',
        year: '1 year',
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
      },
      {
        image: path + 'github_48x48' + svg,
        alt: 'GitHub',
        name: 'GitHub',
        year: '4 years',
      },
      {
        image: path + 'git_48x48' + svg,
        alt: 'Git',
        name: 'Git',
        year: '4 years',
      },
      {
        image: path + 'docker_256x256' + svg,
        alt: 'Docker',
        name: 'Docker',
        year: '2 years',
      },
      {
        image: path + 'ubuntu_256x256' + svg,
        alt: 'Ubuntu (Linux)',
        name: 'Ubuntu (Linux)',
        year: '2 years',
      },
      {
        image: path + 'blender_48x48' + svg,
        alt: 'Blender',
        name: 'Blender',
        year: '1 year',
      },
      {
        image: path + 'autodesk_fusion360' + svg,
        alt: 'Fusion360',
        name: 'Fusion360',
        year: '4 years',
      },
    ],
  },
];

export const CAREER_HISTORIES: CareerHistory[] = [
  {
    year: '2016年',
    title: '京都精華大学 芸術学部 造形学科 立体専攻 入学',
    description:
      '塑像、木彫、石彫、ブロンズ鋳造を通じて、素材ごとの形のつくり方を学びました。\nまた、在学中に独学で3D技術（3DCAD、3Dプリンター）やプログラミングを学び、ドローンやWebサイトの制作にも取り組みました。',
    iconType: 'school',
    color: 'primary',
  },
  {
    year: '2021年',
    title: '株式会社グーテンベルク インターン勤務',
    description:
      'X（旧Twitter）でドローン制作に関する発信を行っていたことがきっかけで、3Dプリンターの開発・製造を手がける東京のモノづくりベンチャー企業へインターンとして参画。\n約2年間、2次元図面からの3Dモデル作成や修正、Webアプリケーションの開発を担当しました。',
    iconType: 'work',
    color: 'secondary',
  },
  {
    year: '2023年\n～\n現在',
    title: 'ラーニングギフト株式会社 入社',
    description:
      'フルスタックとして、クライアントのBIツール（タスク・進捗管理）開発を一貫して担当。Pythonを主言語に、Snowflake（データウェアハウス）、FastAPI（API/バックエンド）、Streamlit（フロントエンド）を活用し、開発・テストからAWS EC2へのデプロイまで対応しました。',
    iconType: 'work',
    color: 'secondary',
  },
];
