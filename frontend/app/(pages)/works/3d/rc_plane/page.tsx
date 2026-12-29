import { workMetadata } from '@/services/workMetadata';

import Viewer from './Viewer';
export const metadata = workMetadata(
  '/works/3d/rc_plane',
  'RC Plane 2',
  '離陸から着陸までの1回の飛行をスクロールでたどり、脚や舵、灯火の動きを3Dで紹介します。',
  '/images/rc-plane-2.webp',
);
export default function Page() {
  return <Viewer />;
}
