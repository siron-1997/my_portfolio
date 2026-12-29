import ProjectNotes from '@/components/works/ProjectNotes';
import { workMetadata } from '@/services/workMetadata';

export const metadata = workMetadata(
  '/works/ar400',
  'AR400 Polarizer Mount 制作ノート',
  '偏光フィルターの効果と、5層の構造や磁石による着脱を3Dで伝えるための制作ノート。',
  '/images/ar400.webp',
);
export default function Page() {
  return <ProjectNotes project="polarizer" />;
}
