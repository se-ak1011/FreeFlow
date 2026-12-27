/** What a talk is called in the list: how it began. */
export const titleFor = (words: string) => {
  const line = words.trim().replace(/\s+/g, ' ');
  return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line || 'Thinking it through';
};

/** The server gives up after two and a half minutes, so an answer that isn't there by then won't come anymore. */
export const overdue = (at: string, now: Date) => now.getTime() - Date.parse(at) > 170_000;

/** After a day, too much may have changed since to simply put something back as it was. */
export const tooLate = (at: string | undefined, now = new Date()) => Boolean(at) && now.getTime() - Date.parse(at!) > 86_400_000;

/** A name for a row that nobody has to be unable to guess. */
export const uuid = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
