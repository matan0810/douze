import { apiOrigin, signInUrl } from '../../net/api';
import { useI18n } from '../../i18n/context';
import { isBack } from '../../../shared/accounts';
import { GoogleMark } from '../../ui/GoogleMark';

/**
 * Sends the person to Google through the Worker, remembering where they were so they come
 * back to it. The site only navigates: no script from Google runs here.
 */
export function SignInButton() {
  const { t } = useI18n();
  const go = () => {
    // Back to the screen the person is on: its path, which the Worker checks again.
    const here = location.hash.replace(/^#/, '');
    const url = signInUrl(isBack(here) ? here : '/');
    if (url) location.assign(url);
  };
  // Only a build with no server's address: nothing behind the button would answer.
  if (!apiOrigin()) return <p className="note note-warn">{t.signIn.unavailable}</p>;
  return (
    <button type="button" className="btn btn-google" onClick={go}>
      <GoogleMark />
      {t.signIn.button}
    </button>
  );
}
