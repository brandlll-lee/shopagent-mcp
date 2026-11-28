export function searchEntries(entries, query, locale) {
  const term = query.trim().toLowerCase();
  return entries
    .filter(
      (e) =>
        e.locale === locale &&
        (!term || `${e.title} ${e.text}`.toLowerCase().includes(term)),
    )
    .slice(0, 20)
    .map((e) => {
      const pos = e.text.toLowerCase().indexOf(term);
      return {
        ...e,
        excerpt: e.text.slice(
          Math.max(0, pos - 40),
          Math.max(0, pos - 40) + 160,
        ),
      };
    });
}
export async function copyText(text, clipboard) {
  if (!clipboard?.writeText) throw Error("Clipboard unavailable");
  await clipboard.writeText(text);
}
