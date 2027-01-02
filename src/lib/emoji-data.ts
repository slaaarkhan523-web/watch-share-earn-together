import data from 'emojibase-data/en/data.json';
/** Fixed Unicode data bundled with Android, loaded only when the emoji panel opens. */
export const emojiData = data.flatMap(e => [e, ...(e.skins ?? []).map(s => ({ ...s, group: e.group }))]);
