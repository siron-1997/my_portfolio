import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import WorksClient from '@/components/works/WorksClient';
import { portfolioCards, sortWorks, type WorkCard } from '@/services/portfolio';

const meta = {
  title: 'Components/Works/WorksClient',
  component: WorksClient,
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
} satisfies Meta<typeof WorksClient>;
export default meta;
type Story = StoryObj<typeof meta>;

const primary = sortWorks(
  portfolioCards([
    {
      id: 1,
      title: 'RC Plane 2',
      slug: '3d/rc_plane',
      category_key: '3d',
      category_name: '3D',
      image_url: '/images/rc-plane-2.webp',
      alternative_text: 'RC Plane 2',
      description: 'text',
      created: '2026-01-01',
      created_at: '2026-01-01',
    },
  ]),
);

/** 件数の確認用。追加の作品はStorybook内だけで生成する。 */
function example(count: number): Story {
  const worksDatum = Array.from({ length: count }, (_, i): WorkCard => {
    if (i < primary.length) return primary[i];
    const sample = primary[i % 3];
    return {
      ...sample,
      slug: sample.slug + '-' + i,
      title: '作品名 ' + String(i + 1).padStart(2, '0'),
    };
  });
  return { args: { worksDatum } };
}
export const Empty = example(0);
export const One = example(1);
export const Two = example(2);
export const Three = example(3);
export const Four = example(4);
export const Six = example(6);
export const Twelve = example(12);
export const TwentyFour = example(24);
export const More = example(37);
export const Categories: Story = {
  args: {
    worksDatum: [
      ...primary,
      ...['Illustration', '写真', 'Design', 'Print', 'Music'].map(
        (name, i) => ({
          ...primary[2],
          title: name,
          category_key: name,
          category_name: name,
          slug: 'extra-' + i,
          image_url: '',
          description: primary[2].description.repeat(6),
        }),
      ),
    ],
  },
};
