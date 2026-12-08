export const meetingNoteLimit = 1000000;

export function meetingNote(notes) {
  if (Object.hasOwn(notes, 'meeting')) return notes.meeting;
  return {
    text: Object.entries(notes).filter(([key, note]) => !key.startsWith('ayah-') && note.text?.trim()).map(([key, note]) =>
      key === 'private' ? note.text : 'Ayah ' + key + '\n' + note.text
    ).join('\n\n'),
    tag: ''
  };
}

export function revealedNoteText(notes) {
  return notes.map(note => `${note.name} · Ayah ${note.key}${note.visibility === 'private' ? ' · Private' : ''}\n${note.text}`).join('\n\n');
}

export function downloadRevealedNotes(title, notes) {
  const blob = new Blob([title + '\n\n' + revealedNoteText(notes)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = (title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'Mauiza') + ' - Revealed notes.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
