import type { Chapter, PublishedNote } from '@/types/notes';

export function nextNote(notes: readonly PublishedNote[], id: string) {
  const index = notes.findIndex((note) => note.id === id);
  if (notes.length < 2 || index < 0) return undefined;
  return notes[(index + 1) % notes.length];
}

// 画像なしの章は独立させる。章番号はグループをまたいでも作品内で通しにする。
export function chapterGroups(chapters: readonly Chapter[]) {
  const groups: { start: number; chapters: Chapter[] }[] = [];
  chapters.forEach((chapter, index) => {
    const previous = groups.at(-1);
    if (chapter.visual && previous?.chapters[0].visual) {
      previous.chapters.push(chapter);
    } else {
      groups.push({ start: index + 1, chapters: [chapter] });
    }
  });
  return groups;
}
