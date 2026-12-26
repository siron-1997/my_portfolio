import { renderCard } from '@/services/renderCard';

export const dynamic = 'force-static';
export function GET() {
  return renderCard('Symphony', 'Weather & WebGL / Junpei Oue');
}
