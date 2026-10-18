/**
 * Renders **bold** markdown to React elements.
 * Bold segments become <strong> with indigo styling.
 */
export function fmt(text) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-bold text-indigo-600 dark:text-indigo-400">
        {part}
      </strong>
    ) : (
      part
    )
  );
}

/** Promise-based sleep helper */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
