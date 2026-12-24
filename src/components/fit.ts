/** How much a title may shrink to need fewer lines. */
const smallest = 0.8;

/** Divides a title over lines and says how much smaller it must be, so that words never break. Widths are at full size. */
export function fitWords(words: string[], widths: number[], gap: number, room: number): { lines: string[]; scale: number } {
  const divide = (scale: number) => {
    const lines: string[] = [];
    let used = Infinity;
    words.forEach((word, i) => {
      const wider = used + gap + widths[i];
      if (wider * scale <= room) {
        lines[lines.length - 1] += ` ${word}`;
        used = wider;
      } else {
        lines.push(word);
        used = widths[i];
      }
    });
    return { lines, scale };
  };
  // A word on its own always has to fit, even if that takes more shrinking.
  const largest = divide(Math.min(1, room / Math.max(...widths)));
  const options = [largest];
  for (let percent = 98; percent >= smallest * 100; percent -= 2) if (percent / 100 < largest.scale) options.push(divide(percent / 100));
  return options.find((o) => o.lines.length === 1) ?? options.find((o) => o.lines.length === 2) ?? largest;
}
