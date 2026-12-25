import { useCallback, useRef, useState, type ReactNode } from 'react';
import { AskContext, type Ask, type Question } from './askContext';
import { AskForm } from './AskForm';
import { Dialog } from './Dialog';

/** The one window that asks before an act, for the whole site. */
export function AskProvider({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<Question>();
  const answer = useRef<(yes: boolean) => void>(undefined);
  const cancel = useRef<HTMLButtonElement>(null);

  const reply = useCallback((yes: boolean) => {
    answer.current?.(yes);
    answer.current = undefined;
    setQuestion(undefined);
  }, []);
  const ask = useCallback<Ask>((next) => {
    answer.current?.(false);
    setQuestion(next);
    return new Promise((resolve) => {
      answer.current = resolve;
    });
  }, []);

  return (
    <AskContext.Provider value={ask}>
      {children}
      <Dialog
        open={question !== undefined}
        onClose={() => reply(false)}
        label={question?.yes ?? ''}
        header={<h2>{question?.yes}</h2>}
        focus={cancel}
        asks
      >
        {question && <AskForm question={question} cancelRef={cancel} onReply={reply} />}
      </Dialog>
    </AskContext.Provider>
  );
}
