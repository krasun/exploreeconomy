import { countries } from './guides';
import { countryName } from './guideReport';
import { langs } from './languages';
import type { Language } from './guideWords';
import { pairPath } from './pairPath';

const locales: Language[] = ['en', ...langs];
const slugs = countries.map((c) => c.slug).sort();
export const pairs = slugs.flatMap((a, i) => slugs.slice(i + 1).map((b) => ({ a, b })));
export const pairUrls = locales.flatMap((lang) => pairs.map(({ a, b }) => pairPath(a, b, lang)));
export const directories = Object.fromEntries(
  locales.map((lang) => [
    lang,
    countries
      .map((c) => ({ slug: c.slug, name: countryName(c, lang) }))
      .sort((a, b) => a.name.localeCompare(b.name, lang)),
  ]),
);
