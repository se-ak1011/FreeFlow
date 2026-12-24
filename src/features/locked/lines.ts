/** The lines of a note, and what copying each one gives: only the password of "Password: abc". */
export const linesOf = (body: string) => body.split('\n').map((l) => l.trim()).filter(Boolean)
  .map((text) => ({ text, copy: text.replace(/^[^:]{1,30}:\s+(?=\S)/, '') }));
