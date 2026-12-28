const collections = { Bukhari: 'Sahih al-Bukhari', Muslim: 'Sahih Muslim' };

export function gradingDetails(item) {
  // Protect notes and consecutive numbers such as "4652/4653" when separating books.
  const parts = item.hadith_book_and_number.match(/(?:\([^)]*\)|\d+\/\d+|[^/;,()])+/g) || [];
  const references = parts.flatMap(part => part.trim().split(/ and /)).map(part => {
    const [, name, number, note] = part.match(/^([^\d(]*?)(?:\s+(\d+(?:\/\d+)*))?(\s*\(.*\)|\s+same story)?$/) || [];
    return {
      book: name ? (collections[name] || name) + (note || '') : part,
      number: number || '—',
    };
  });
  // The dataset uses this shared tag even for single-collection citations.
  const grader = ['Bukhari-Muslim', 'text'].includes(item.graded_by) ? null : item.graded_by;
  return { references, grader };
}
