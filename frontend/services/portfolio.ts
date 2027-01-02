import { FEATURED_SLUGS, SYMPHONY_COVER } from '@/constants/works';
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
  image_url: SYMPHONY_COVER.src,
  alternative_text: SYMPHONY_COVER.alt,
  category_key: 'web-1',
  category_name: 'web',
};

const planeDescription =
  '翼と胴体がつながる、3DプリントのRC機。中身を見たり、脚や舵を動かして飛ぶ仕組みを試せます。';

const parts = new Map([
  [
    'LandingGear',
    '機体を下から見ると、車輪と支柱が胴体に収まる様子が分かります。',
  ],
  [
    'NavigationLight',
    '翼端の赤と緑の灯りに注目してください。機体の左右を見分ける目印です。',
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
  const cards: WorkCard[] = works.map((work) => {
    // Symphony の表紙はサイト本体の 3D シーンと一緒に更新する。
    if (work.slug === symphony.slug)
      return {
        ...work,
        image_url: symphony.image_url,
        alternative_text: symphony.alternative_text,
      };
    if (work.slug !== '3d/rc_plane') return work;
    return {
      ...work,
      image_url:
        work.image_url?.endsWith('/rc_plane.png') ||
        work.image_url?.endsWith('/rc_plane')
          ? '/images/rc-plane-2.webp'
          : work.image_url,
      description: publishedCopy(work.description, planeDescription),
      alternative_text:
        !work.alternative_text || work.alternative_text === 'rc_plane'
          ? 'RC Plane 2 の機体'
          : work.alternative_text,
    };
  });
  if (!cards.some((card) => card.slug === symphony.slug)) cards.push(symphony);
  if (!cards.some((card) => card.slug === '3d/ar400')) {
    cards.splice(1, 0, {
      title: 'AR400 Polarizer Mount',
      description:
        '磁石で着脱できる偏光フィルター。撮影時の映り込みの変化を、同じ構図で見比べられます。',
      slug: '3d/ar400',
      image_url: '/images/ar400.webp',
      alternative_text:
        '枠とアクリル板、偏光フィルムを5層に分けたAR400用フィルター',
      category_key:
        works.find((item) => item.slug.startsWith('3d/'))?.category_key ?? '3d',
      category_name: '3D',
    });
  }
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

/** 補完したカードには日時・IDがない。Home用の配列は変更しない。 */
type ListCard = WorkCard & Partial<Pick<WorkSummary, 'id' | 'created_at'>>;

export function sortWorks<T extends ListCard>(cards: readonly T[]): T[] {
  const priority = new Map(FEATURED_SLUGS.map((slug, index) => [slug, index]));
  const rank = (c: T) => priority.get(c.slug) ?? priority.size;
  const created = (c: T) => Date.parse(c.created_at ?? '') || 0;
  return [...cards].sort(
    (a, b) =>
      rank(a) - rank(b) || created(b) - created(a) || (b.id ?? 0) - (a.id ?? 0),
  );
}

/** CMSと補完カードでキーが違う場合も、3DとWebはそれぞれ一つにまとめる。 */
export function workCategory(card: WorkCard) {
  const label = card.category_name.trim() || card.category_key;
  const name = label.toLowerCase();
  if (name === 'web') return { key: 'web', label: 'Web' };
  if (name === '3d') return { key: '3d', label: '3D' };
  return { key: card.category_key, label };
}

export function workCategories(cards: readonly WorkCard[]) {
  const groups = new Map<
    string,
    { key: string; label: string; count: number }
  >();
  for (const card of cards) {
    const category = workCategory(card);
    const group = groups.get(category.key);
    if (group) group.count++;
    else groups.set(category.key, { ...category, count: 1 });
  }
  const order = (key: string) => (key === '3d' ? 0 : key === 'web' ? 1 : 2);
  return Array.from(groups.values()).sort(
    (a, b) => order(a.key) - order(b.key),
  );
}
