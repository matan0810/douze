import { signInUrl } from '../../net/api';
import { useI18n } from '../../i18n/context';
import { isBack } from '../../../shared/accounts';
import { Icon } from '../../ui/Icon';

/**
 * Sends the person to Google through the Worker, remembering where they were so they come
 * back to it. The site only navigates: no script from Google runs here.
 */
export function SignInButton() {
  const { t } = useI18n();
  const go = () => {
    // Back to the screen the person is on: its path, which the Worker checks again.
    const here = location.hash.replace(/^#/, '');
    const url = signInUrl(isBack(here) ? here : '/groups');
    if (url) location.assign(url);
  };
  return (
    <button type="button" className="btn btn-primary" onClick={go}>
      <Icon name="group" size={16} />
      {t.signIn.button}
    </button>
  );
}
