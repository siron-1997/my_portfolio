import { renderCard } from '@/services/renderCard';

export const dynamic = 'force-static';
export function GET() {
  return renderCard('Junpei Oue', 'Creative Developer / 3D Artist');
}
