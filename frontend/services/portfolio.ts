import type { WorkDetail, WorkSummary } from '@/types/api';

export type WorkCard = Pick<
  WorkSummary,
  | 'title'
  | 'description'
  | 'slug'
  | 'image_url'
  | 'alternative_text'
  | 'category_key'
  | 'category_name'
>;

const symphony: WorkCard = {
  title: 'Symphony',
  description:
    '天気と時間で表情を変える3D空間。スクロールで扉を開き、部屋の中へ進みます。',
  slug: 'symphony',
  image_url: '/images/symphony.svg',
  alternative_text: '星空と水面の間に光る一枚の扉',
  category_key: 'web-1',
  category_name: 'web',
};

const planeDescription =
  'コンセプトRC飛行機を、翼の動きや着陸装置の仕組みまで観察できる3Dモデルにしました。';

const parts = new Map([
  [
    'LandingGear',
    '主翼の付け根にある白い着陸灯が点灯します。機体の下では車輪と支柱が胴体に収まります。',
  ],
  [
    'NavigationLight',
    '操縦席から見て左翼端は赤、右は緑。両翼の白いストロボは1秒ごとに、背中の赤いビーコンは1.5秒ごとに光ります。',
  ],
  [
    'VerticalStabilizer',
    '垂直尾翼のラダーが左右に動き、機首の向きを変えます。',
  ],
  ['Aileron', '左右の主翼の後ろにあるエルロンが逆向きに動き、機体を傾けます。'],
  [
    'HorizontalStabilizer',
    '水平尾翼のエレベーターが上下に動き、機首の上げ下げを調整します。',
  ],
]);

// CMS に本稿が入ったフィールドはそのまま使う。
function publishedCopy(value: string, fallback: string) {
  return !value?.trim() ||
    /^(?:text(?:\s+text)*|this is (?:an introduction|a control) model\.?)$/i.test(
      value.trim(),
    )
    ? fallback
    : value;
}

export function portfolioCards(
  works: WorkSummary[],
  limit?: number,
): WorkCard[] {
  const cards: WorkCard[] = works.map((work) =>
    work.slug === '3d/rc_plane'
      ? {
          ...work,
          description: publishedCopy(work.description, planeDescription),
          alternative_text:
            !work.alternative_text || work.alternative_text === 'rc_plane'
              ? 'RC Plane 2 の機体'
              : work.alternative_text,
        }
      : work,
  );
  if (!cards.some((card) => card.slug === symphony.slug)) cards.push(symphony);
  return cards.slice(0, limit);
}

export function portfolioDetail(work: WorkDetail): WorkDetail {
  if (work.slug !== '3d/rc_plane') return work;
  return {
    ...work,
    description: publishedCopy(work.description, planeDescription),
    introduction_description: publishedCopy(
      work.introduction_description,
      '機体をドラッグで回転させて、主翼の厚みや尾翼の角度を見比べてみてください。',
    ),
    controls_description: publishedCopy(
      work.controls_description,
      '部位を選ぶと、カメラが近づいて動きを映します。',
    ),
    controls: work.controls.map((control) => ({
      ...control,
      description: publishedCopy(
        control.description,
        parts.get(control.animation_name) ?? control.title,
      ),
    })),
  };
}
