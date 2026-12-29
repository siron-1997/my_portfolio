import { projectNotes } from '@/constants/projectNotes';
import { nextNote } from '@/utils/projectNotes';

import NotePage from './notes/NotePage';

export default function ProjectNotes({
  project,
}: {
  project: (typeof projectNotes)[number]['id'];
}) {
  const note = projectNotes.find((item) => item.id === project)!;
  return <NotePage note={note} next={nextNote(projectNotes, project)} />;
}
