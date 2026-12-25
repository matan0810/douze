import { Component, type ReactNode } from 'react';
import { I18nContext } from '../i18n/context';
import { tellFailure } from '../net/failures';
import { PageTitle } from './PageTitle';
import styles from './ErrorBoundary.module.css';

interface Props {
  children: ReactNode;
  /** The address of what is inside: another one is another screen, and gets its chance. */
  at?: string;
}
interface State {
  failed: boolean;
  at: string | undefined;
}

/**
 * A screen that throws says so and offers a way back, not a blank page. A class, because
 * React offers error boundaries only through the class lifecycle.
 */
export class ErrorBoundary extends Component<Props, State> {
  static contextType = I18nContext;
  declare context: React.ContextType<typeof I18nContext>;
  state: State = { failed: false, at: this.props.at };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps({ at }: Props, state: State): State | null {
    return at === state.at ? null : { failed: false, at };
  }

  componentDidCatch(error: Error) {
    tellFailure(error);
  }

  goHome = () => {
    window.location.hash = '#/';
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    const { t } = this.context;
    return (
      <div role="alert" className={styles.page}>
        <PageTitle title={t.crash.title} lead={t.crash.text} />
        <button type="button" className="btn btn-line" onClick={this.goHome}>
          {t.crash.home}
        </button>
      </div>
    );
  }
}
