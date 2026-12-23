import { useEffect } from 'react';
import { celebrate, usePartyOn } from './Party';
import { useStore } from './store';

/**
 * The party for a round number of hours of focus. finishTimer leaves it in prefs.focusParty, and it waits there until the
 * app itself is in view (`on`) and no other party is: under the Focus sheet nobody would see it.
 */
export default function FocusCheer({ on }) {
  const { state, setPref } = useStore();
  const busy = usePartyOn();
  const hours = on && !busy ? state.prefs?.focusParty : null;
  useEffect(() => {
    if (!hours) return;
    celebrate({ key: `focus-hours-${hours}`, emoji: '🌕', title: `${hours} hours of focus`, sub: 'One more full moon in your sky.' });
    setPref('focusParty', null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hours]);
  return null;
}
