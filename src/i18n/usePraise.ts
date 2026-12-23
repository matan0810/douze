import { countryById } from '../domain/archive';
import type { Praise } from '../domain/praise';
import { useI18n } from './context';

/** A good word, in the page's language. */
export function usePraise(): (praise: Praise) => string {
  const { t, language } = useI18n();
  return (p) => {
    switch (p.kind) {
      case 'gap':
        return t.praise.gap(p.points);
      case 'mostExact':
        return t.praise.mostExact(p.count);
      case 'mostTop':
      case 'top':
        return t.praise.top(p.count);
      case 'onlyExact':
        return t.praise.onlyExact(countryById.get(p.country)?.name[language] ?? p.country);
      case 'exact':
        return t.praise.exact(p.count);
      case 'share':
        return t.praise.share(p.percent);
      default:
        return t.praise[p.kind];
    }
  };
}
