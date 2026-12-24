/** A line of the privacy page: `**bold**` and `` `code` `` are its only marks. */
export function RichText({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((piece, i) => {
    if (piece.startsWith('**')) return <strong key={i}>{piece.slice(2, -2)}</strong>;
    if (piece.startsWith('`'))
      return (
        <code key={i} dir="ltr">
          {piece.slice(1, -1)}
        </code>
      );
    return piece;
  });
}
