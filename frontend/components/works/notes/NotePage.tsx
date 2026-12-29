import Image from 'next/image';
import Link from 'next/link';

import Ring from '@/components/layout/Ring';
import s from '@/styles/notes.module.css';
import type { NextNote, Note, NoteTitle } from '@/types/notes';
import { chapterGroups } from '@/utils/projectNotes';

import ChapterTrack from './ChapterTrack';
import ChapterVisual from './ChapterVisual';

function Title({ title, breakAt }: NoteTitle) {
  if (!breakAt) return title;
  return (
    <>
      {title.slice(0, breakAt)}
      <wbr />
      {title.slice(breakAt)}
    </>
  );
}

function Action({ label, href }: NonNullable<Note['action']>) {
  if (href.startsWith('https://')) {
    return (
      <a
        className={s.action}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label + '（新しいタブで開く）'}
      >
        {label}
        <span aria-hidden="true">↗</span>
      </a>
    );
  }
  return (
    <Link className={s.action} href={href}>
      {label}
      <span aria-hidden="true">→</span>
    </Link>
  );
}

function Introduction({ note }: { note: Note }) {
  const { cover, action, lead } = note;
  return (
    <header className={s.hero} data-cover={cover?.kind ?? 'title'}>
      <div className={s.inner}>
        <Link className={s.back} href="/works">
          <span aria-hidden="true">←</span> Works
        </Link>
        <h1 data-compact={note.compact}>
          <Title {...note} />
        </h1>
        {cover && (
          <div
            className={s.heroImage}
            data-placement={
              cover.kind === 'scene' ? cover.placement : undefined
            }
          >
            <Image
              {...cover.image}
              alt={cover.image.alt}
              sizes={
                cover.kind === 'scene'
                  ? cover.placement === 'beside-title'
                    ? '(max-width: 767px) 1035px, max(76vw, 1950px)'
                    : '100vw'
                  : '(max-width: 767px) calc(100vw - 40px), min(63vw, 900px)'
              }
              preload
            />
          </div>
        )}
        {(lead || action) && (
          <div className={s.intro}>
            {lead && <p>{lead}</p>}
            {action && <Action {...action} />}
          </div>
        )}
      </div>
    </header>
  );
}

function NextProject({ next }: { next: NextNote }) {
  return (
    <nav aria-label="次の作品" className={s.more}>
      <Link
        className={s.next}
        href={'/works/' + next.slug}
        aria-label={'次の作品 ' + next.title}
      >
        <span className={s.inner}>
          <span>
            次の作品
            <strong data-compact={next.compact}>
              <Title {...next} />
            </strong>
          </span>
          <Ring arrow />
        </span>
      </Link>
    </nav>
  );
}

export default function NotePage({
  note,
  next,
}: {
  note: Note;
  next?: NextNote;
}) {
  const { facts, english, chapters } = note;
  const total = chapters.length;
  return (
    <article className={s.article}>
      <Introduction note={note} />
      {facts?.length || english ? (
        <div className={s.info}>
          {!!facts?.length && (
            <dl className={s.facts}>
              {facts.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {english && (
            <details lang="en">
              <summary>English overview</summary>
              <p>{english}</p>
            </details>
          )}
        </div>
      ) : null}
      <ChapterTrack
        total={total}
        groups={chapterGroups(chapters).map(({ start, chapters: group }) => ({
          start,
          items: group.map(({ title, body, visual }) => ({
            title,
            body,
            screen: visual?.kind === 'screen',
            frame: visual && <ChapterVisual visual={visual} />,
          })),
        }))}
      />
      {next && <NextProject next={next} />}
    </article>
  );
}
