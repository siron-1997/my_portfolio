import Image from 'next/image';

import s from '@/styles/noteVisual.module.css';
import type { Picture, Visual } from '@/types/notes';

const sceneSizes =
  '(max-width: 767px) 100vw, (max-width: 1023px) calc(58vw - 37px), min(888px, calc(65.28vw - 83.56px))';

function PictureImage({ image, sizes }: { image: Picture; sizes: string }) {
  return <Image {...image} alt={image.alt} sizes={sizes} />;
}

export default function ChapterVisual({ visual }: { visual: Visual }) {
  switch (visual.kind) {
    case 'scene':
      return (
        <div className={s.scene}>
          <PictureImage image={visual.image} sizes={sceneSizes} />
        </div>
      );
    case 'screen':
      return (
        <div className={s.inset}>
          <div className={s.window}>
            <PictureImage
              image={visual.image}
              sizes="(max-width: 767px) 74vw, min(666px, 46vw)"
            />
          </div>
        </div>
      );
    case 'phones':
    case 'pages':
      return (
        <div className={s.inset}>
          <div className={visual.kind === 'phones' ? s.phones : s.pages}>
            {visual.images.map((image, i) => (
              <div key={i}>
                <PictureImage
                  image={image}
                  sizes={
                    visual.kind === 'phones'
                      ? '(max-width: 767px) 22vw, min(200px,14vw)'
                      : '(max-width: 767px) 36vw, min(340px,23vw)'
                  }
                />
              </div>
            ))}
          </div>
        </div>
      );
    case 'compare':
      return (
        <div className={s.compare}>
          {[visual.before, visual.after].map((image, i) => (
            <figure key={i}>
              <PictureImage
                image={image}
                sizes="(max-width: 767px) 45vw, min(400px, 30vw)"
              />
              <figcaption>{i === 0 ? '変更前' : '変更後'}</figcaption>
            </figure>
          ))}
        </div>
      );
    case 'flow':
      return (
        <ol className={s.flow}>
          {visual.steps.map((step, i) => (
            <li key={i}>
              {i > 0 && <span aria-hidden="true">⟶</span>}
              {step}
            </li>
          ))}
        </ol>
      );
    case 'schedule':
      return (
        <dl className={s.schedule}>
          {visual.rows.map(({ label, start, length }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <span className={s.srOnly}>
                  全期間の{start}%から{start + length}%まで
                </span>
                <span
                  className={s.bar}
                  style={{ marginLeft: start + '%', width: length + '%' }}
                />
              </dd>
            </div>
          ))}
        </dl>
      );
  }
}
