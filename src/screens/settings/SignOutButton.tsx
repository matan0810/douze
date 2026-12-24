import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { clearSession } from '../../state/session';

export function SignOutButton() {
  const { t } = useI18n();
  const signOut = async () => {
    await api.signOut();
    clearSession();
  };
  return (
    <button type="button" className="btn btn-line" onClick={() => void signOut()}>
      {t.signIn.out}
    </button>
  );
}
