import ProjectNotes from '@/components/works/ProjectNotes';
import { workMetadata } from '@/services/workMetadata';

export const metadata = workMetadata(
  '/works/symphony',
  'Symphony 制作ノート',
  '現在地の天気と時間で変化する空と、扉の先まで続くスクロール演出の制作ノート。',
  '/og/symphony',
);

export default function Page() {
  return <ProjectNotes project="sky" />;
}
