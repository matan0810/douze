import { BRAKES } from '../../../shared/site';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { adminApi } from '../../net/api';
import { Danger } from '../../ui/Danger';
import { Switch } from '../../ui/Switch';
import { Handover } from './Handover';
import type { Whole } from './useOverview';

/** For when something goes wrong: stopping new groups or sign-in, and a group that lost its owner. */
export function Brakes(whole: Whole) {
  const { t } = useI18n();
  const ask = useAsk();
  const { overview, busy, run } = whole;
  if (!overview) return null;
  return (
    <Danger warning={t.site.dangerWarning}>
      {BRAKES.map((what) => {
        const on = overview.paused[what];
        return (
          <Switch
            key={what}
            label={t.site.pause[what]}
            hint={t.site.pauseHint[what]}
            on={on}
            disabled={busy}
            onChange={async (paused) => {
              const sure = {
                text: t.site.pauseConfirm[what],
                yes: t.site.pause[what],
                danger: true,
              };
              if (paused && !(await ask(sure))) return;
              void run(adminApi.setPause(what, paused), paused ? t.site.paused : t.site.resumed);
            }}
          />
        );
      })}
      <Handover {...whole} />
    </Danger>
  );
}
