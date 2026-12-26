import ProjectNotes from '@/components/works/ProjectNotes';
import { workMetadata } from '@/services/workMetadata';

export const metadata = workMetadata(
  '/works/rc-plane-2',
  'RC Plane 2 制作ノート',
  '可動する翼や着陸装置、機体を追うカメラをBlenderとThree.jsで実装した制作ノート。',
  '/test/images/rc_plane.png',
);

export default function Page() {
  return <ProjectNotes project="plane" />;
}
