import { ViewTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';

import { expandCard } from '@/animations/works';
import { SYMPHONY_COVER } from '@/constants/works';
import { type WorkCard, workCategory } from '@/services/portfolio';
import s from '@/styles/workCard.module.css';

type Props = { card: WorkCard; index: number; total: number; home?: boolean };

function imageSizes(index: number, total: number) {
  const wide =
    total === 1
      ? 'min(90vw, 1360px)'
      : index === 0
        ? 'min(calc(56.41vw - 10px), 842px)'
        : index < 3
          ? 'min(calc(33.6vw - 6px), 502px)'
          : 'min(calc(30vw - 11px), 443px)';
  const medium = index === 0 ? 'calc(100vw - 64px)' : 'calc(50vw - 40px)';
  const small = index < 3 ? 'calc(100vw - 40px)' : 'calc(50vw - 28px)';
  return (
    '(min-width: 1024px) ' +
    wide +
    ', (min-width: 768px) ' +
    medium +
    ', ' +
    small
  );
}

// ページ遷移には適用せず、絞り込みのときだけ同じ作品を対応付ける。
const move = { default: 'none', 'filter-works': 'works-move' };
const fade = { default: 'none', 'filter-works': 'works-fade' };

export default function Tile({ card, index, total, home = false }: Props) {
  const Title = home ? 'h3' : 'h2';
  const isModel = card.slug.startsWith('3d/');
  const kind = index === 0 ? 'lead' : index < 3 ? 'side' : 'small';
  const scene = card.image_url === SYMPHONY_COVER.src;
  // The 3:1 panorama fills the image area by height on narrower cards.
  const sceneSizes = index === 0 ? '(min-width: 768px) 1360px, 900px' : '750px';

  return (
    <ViewTransition
      name={'work-' + encodeURIComponent(card.slug).replaceAll('%', '_')}
      update={move}
      share={move}
      enter={fade}
      exit={fade}
    >
      <Link
        href={'/works/' + card.slug}
        className={s.tile}
        data-size={kind}
        data-pair={(total === 2 && index === 1) || undefined}
        onClick={isModel ? expandCard : undefined}
      >
        {card.image_url && (
          <div className={s.media} data-scene={scene || undefined}>
            <Image
              src={card.image_url}
              alt={card.alternative_text || ''}
              fill
              sizes={scene ? sceneSizes : imageSizes(index, total)}
              preload={!home && index === 0}
            />
          </div>
        )}
        <div className={s.copy}>
          <span>{workCategory(card).label}</span>
          <Title>
            {card.title}
            <span className={s.arrow} aria-hidden>
              ↗
            </span>
          </Title>
          {index < 3 && <p>{card.description}</p>}
        </div>
      </Link>
    </ViewTransition>
  );
}
