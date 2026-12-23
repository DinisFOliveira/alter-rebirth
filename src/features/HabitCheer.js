import { useEffect } from 'react';
import { dayKey } from './dates';
import { milestoneParty, milestonesToCheer } from './habitStats';
import { useNow } from './now';
import { celebrate, usePartyOn } from './Party';
import { useStore } from './store';

/**
 * The party for a habit done 7, 21, 50... times, whatever ticked it. It waits while another one is on (a perfect
 * day comes first), and the ones that got there meanwhile share it. `on` while the app itself is in view.
 */
export default function HabitCheer({ on }) {
  const { state, updateHabit } = useStore();
  const today = dayKey(useNow());
  const busy = usePartyOn();
  const list = on && !busy ? milestonesToCheer(state, today) : [];
  const key = list.map((x) => `${x.habit.id}${x.times}`).join();
  useEffect(() => {
    if (!key) return;
    celebrate(milestoneParty(state, list, today));
    // Remembered on the habit, so it never comes twice.
    list.forEach(({ habit, times }) => updateHabit(habit.id, { cheered: times }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
