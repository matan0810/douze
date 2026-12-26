import type { Strings } from '../i18n/strings';
import { downloadBlob, fileName } from './download';
import type { GroupData } from './groupData';
import { sheetsOf } from './sheets';
import { xlsx } from './xlsx';

export type Kind = 'xlsx' | 'json';
const TYPES: Readonly<Record<Kind, string>> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  json: 'application/json',
};

/** Makes the file here on the device and saves it; `year` names one that holds a single year. */
export function saveData(kind: Kind, data: GroupData, t: Strings, rtl: boolean, year?: number) {
  const file = kind === 'json' ? JSON.stringify(data, null, 2) : xlsx(sheetsOf(data, t), rtl);
  // The day here, not in UTC. ASCII only: some browsers save a Hebrew name as "download".
  const day = new Date(data.downloadedAt).toLocaleDateString('sv');
  downloadBlob(
    new Blob([file], { type: TYPES[kind] }),
    fileName(`douze${year ? `-${year}` : ''}_${day}`, kind),
  );
}
