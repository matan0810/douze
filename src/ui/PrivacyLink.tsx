import { useState, type ReactNode } from 'react';
import { PRIVACY_PAGE } from '../../shared/privacyPage';
import { useI18n } from '../i18n/context';
import { Dialog } from './Dialog';
import styles from './PrivacyLink.module.css';

/**
 * The privacy page the owner's sites share, in a window over the site: the page itself, so its
 * words have one source. Still a real link, for a new tab and for whoever checks the site.
 */
export function PrivacyLink({ className, children }: { className?: string; children?: ReactNode }) {
  const { t, language } = useI18n();
  const [open, setOpen] = useState(false);
  // The page is in Hebrew, then in English.
  const address = language === 'en' ? `${PRIVACY_PAGE}#en` : PRIVACY_PAGE;
  return (
    <>
      <a
        className={className}
        href={address}
        onClick={(e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        {children ?? t.privacy}
      </a>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        label={t.privacy}
        wide
        header={<h2>{t.privacy}</h2>}
        footer={
          <a className="btn btn-line" href={address} target="_blank" rel="noreferrer">
            {t.privacyTab}
          </a>
        }
      >
        <iframe
          className={styles.page}
          src={address}
          title={t.privacy}
          onLoad={(e) => settle(e.currentTarget)}
        />
      </Dialog>
    </>
  );
}

/**
 * Makes the page at home in the window: the window's own dark behind it, and links out of it
 * beside the site, since other sites refuse to be shown in a frame. A local copy of the site
 * is another origin and shows the page as it is.
 */
function settle(frame: HTMLIFrameElement) {
  const page = frame.contentDocument;
  page?.documentElement.style.setProperty('color-scheme', 'dark');
  page?.documentElement.style.setProperty('--bg', 'transparent');
  const links = page?.querySelectorAll<HTMLAnchorElement>(
    'a[href]:not([href^="#"], [href^="mailto:"])',
  );
  links?.forEach((link) => {
    link.target = '_blank';
    link.rel = 'noreferrer';
  });
}
