import type { Language } from './guideWords';

export const pairSlug = (a: string, b: string) => [a, b].sort().join('-versus-');

export function pairPath(a: string, b: string, lang: Language = 'en') {
  return (lang === 'en' ? '' : '/' + lang) + '/compare/' + pairSlug(a, b);
}
