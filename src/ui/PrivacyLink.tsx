import { useI18n } from '../i18n/context';
import type { Language } from '../i18n/strings';

/** The privacy page the owner's sites share (repository `matan0810.github.io`): Hebrew, then English. */
const PAGE: Record<Language, string> = {
  he: 'https://matan0810.github.io/privacy.html',
  en: 'https://matan0810.github.io/privacy.html#en',
};

export function PrivacyLink({ className }: { className?: string }) {
  const { t, language } = useI18n();
  return (
    <a className={className} href={PAGE[language]}>
      {t.privacy}
    </a>
  );
}
