import ProjectNotes from '@/components/works/ProjectNotes';
import { workMetadata } from '@/services/workMetadata';

export const metadata = workMetadata(
  '/works/rc-plane-2',
  'RC Plane 2 制作ノート',
  '3Dプリントで作るRC機の設計と、舵や脚、機体を追うカメラをBlenderとThree.jsで実装した制作ノート。',
  '/images/rc-plane-2.webp',
);

export default function Page() {
  return <ProjectNotes project="plane" />;
}
