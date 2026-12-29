import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import About from '@/components/about/About';
import { CAREER_HISTORIES } from '@/constants/about';

const meta = {
  title: 'Components/About',
  component: About,
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
} satisfies Meta<typeof About>;

export default meta;
type Story = StoryObj<typeof meta>;

function jobs(count: number): Story {
  return {
    args: {
      histories: CAREER_HISTORIES.map((history) => ({
        ...history,
        jobs: history.jobs.slice(0, count),
      })),
    },
  };
}

export const NoJobs = jobs(0);
export const OneJob = jobs(1);
export const TwoJobs = jobs(2);
export const ThreeJobs = jobs(3);
export const FourJobs = jobs(4);
export const WithoutProjects: Story = { args: { projects: [] } };
