import { createContext, useContext } from 'react';
import type { MyGroup } from '../../shared/accounts';
import type { Failure } from '../net/api';

/**
 * Who is here and which group they are looking at: the bar, the opening page and "my
 * prediction" all read this one state (DESIGN.md, section 4, "One world").
 */
export type AccountState =
  | { kind: 'out' }
  | { kind: 'loading' }
  | { kind: 'failed'; error: Failure }
  /** `code` names the account to the owner; `admin` is the site's admin (`shared/accounts.ts`). */
  | { kind: 'ready'; groups: MyGroup[]; code: string; admin: boolean };

export interface Account {
  state: AccountState;
  /** The group on show, once the groups are known and there is one. */
  group: MyGroup | undefined;
  /** Shows another of the account's groups, remembered on this device. */
  choose: (id: string) => void;
  /** Asks the server again, after a group was opened, joined, left or deleted. */
  reload: () => Promise<void>;
}

/** The group on show: the one chosen on this device if still in it, else the first joined. */
export function groupOnShow(
  groups: readonly MyGroup[],
  chosen: string | null,
): MyGroup | undefined {
  return groups.find((g) => g.id === chosen) ?? groups[0];
}

export const AccountContext = createContext<Account | null>(null);

/** Whether the person here is the site's admin; the server checks it again on every call. */
export function useIsAdmin(): boolean {
  const { state } = useAccount();
  return state.kind === 'ready' && state.admin;
}

export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount outside AccountProvider');
  return account;
}
