import { workMetadata } from '@/services/workMetadata';

import Viewer from './Viewer';
export const metadata = workMetadata(
  '/works/3d/rc_plane',
  'RC Plane 2',
  '3Dプリントで作るRC機の中身と、離陸から着陸までの脚や舵、灯火の動きを、スクロールでたどる3Dで紹介します。',
  '/images/rc-plane-2.webp',
);
export default function Page() {
  return <Viewer />;
}
