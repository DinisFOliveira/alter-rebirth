import React from 'react';
import { showActions } from './components';
import { Chip } from './moneyUi';
import { accountOf, payable } from './payFrom';
import { useStore } from './store';

/** The account money leaves, or gets to (`into`): tap it to pick another. Not there without an account to pick. */
export default function FromChip({ acc, onPick, into = false }) {
  const { money } = useStore().state;
  const list = payable(money);
  if (!list.length) return null;
  const name = accountOf(money, acc)?.name;
  const word = into ? 'To' : 'From';
  const ask = () =>
    showActions(into ? 'Which account did it get to?' : 'Which account did it leave?', [
      ...list.map((a) => ({ label: `${a.id === acc ? '✓ ' : ''}${a.name}`, onPress: () => onPick(a.id) })),
      ...(acc ? [{ label: 'No account', onPress: () => onPick(null) }] : []),
    ]);
  return <Chip on={!!name} label={`${name ? `${word} ${name}` : `${word}…`} ▾`} a11y={name ? `${word} ${name}. Change it` : `${word} which account?`} onPress={ask} />;
}
