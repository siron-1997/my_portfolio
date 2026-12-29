import { workMetadata } from '@/services/workMetadata';

import Viewer from './Viewer';
export const metadata = workMetadata(
  '/works/3d/ar400',
  'AR400 Polarizer Mount',
  '磁石で着脱できる偏光フィルター。撮影時の映り込みの変化を、同じ構図で見比べられます。',
  '/images/ar400.webp',
);
export default function Page() {
  return <Viewer />;
}
