// Preset questions for the animated walkthrough. Each one is a moment someone at a
// small company would actually live through, told in plain words. The text describes
// only the situation: what each engine answers is computed live, never written here.
import type { L } from '../i18n';
import type { AccessRequest } from './scenario';

export interface Scene {
  id: string;
  /** A short tab label. */
  title: L;
  /** The situation, one or two sentences. */
  story: L;
  req: AccessRequest;
}

export const SCENES: Scene[] = [
  {
    id: 'early',
    title: { en: 'Alice, 08:00', ja: 'Alice、8時' },
    story: {
      en: 'Alice comes in an hour early to fix a typo in her own design doc. The office opens at 09:00, and the rule says no edits before then.',
      ja: 'Alice は始業前の 8 時に出社し、自分の設計書の誤字を直そうとしている。会社のルールでは編集は 9 時から。',
    },
    req: {
      subject: 'alice',
      action: 'edit',
      resource: 'design-doc',
      context: { hour: 8, mfa: true },
    },
  },
  {
    id: 'admin',
    title: { en: 'Bob, 14:00', ja: 'Bob、14時' },
    story: {
      en: 'Bob does not own Alice’s doc, but he administers the engineering folder it lives in. In the afternoon he edits it.',
      ja: 'Bob は Alice の設計書のオーナーではないが、それが入っている engineering フォルダの管理者である。午後に編集しようとしている。',
    },
    req: {
      subject: 'bob',
      action: 'edit',
      resource: 'design-doc',
      context: { hour: 14, mfa: true },
    },
  },
  {
    id: 'public',
    title: { en: 'Alice, 23:00', ja: 'Alice、23時' },
    story: {
      en: 'Late at night Alice opens Carol’s postmortem. She has no relationship to it, but Carol published it for everyone to read.',
      ja: '夜 23 時、Alice が Carol のポストモーテムを開く。Alice とこの文書には何の関係もないが、Carol は全員が読めるよう公開している。',
    },
    req: {
      subject: 'alice',
      action: 'view',
      resource: 'postmortem',
      context: { hour: 23, mfa: true },
    },
  },
  {
    id: 'delete',
    title: { en: 'Carol, 10:00', ja: 'Carol、10時' },
    story: {
      en: 'Carol tries to delete Alice’s design doc. No rule grants deleting anything, so every engine should fall back to its default.',
      ja: 'Carol が Alice の設計書を削除しようとする。削除を許すルールはどこにもないので、各エンジンは既定の答えに戻るはずである。',
    },
    req: {
      subject: 'carol',
      action: 'delete',
      resource: 'design-doc',
      context: { hour: 10, mfa: true },
    },
  },
];
