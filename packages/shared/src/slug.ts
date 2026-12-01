// Turns a name into a slug for addresses: "Pikado & Pivo Bar Čačak" → "pikado-pivo-bar-cacak".
// Serbian letters become their plain Latin forms; anything else becomes a dash.

const REPLACEMENTS: Record<string, string> = { đ: 'dj', ž: 'z', ć: 'c', č: 'c', š: 's' };

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[đžćčš]/g, (letter) => REPLACEMENTS[letter] ?? letter)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}
