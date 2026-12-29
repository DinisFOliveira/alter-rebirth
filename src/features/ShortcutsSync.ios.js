import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { dayKey } from './dates';
import { showActions } from './components';
import { onAppFront } from './health';
import { goTo } from './links';
import { catInfo, eur, guessCat } from './money';
import { readAnswers, withAnswers } from './notifyAnswers';
import { useNow } from './now';
import { progression } from './progression';
import { screenOrders, withScreen } from './screenTime';
import { readSpends, withSpends } from './shortcutSpends';
import { readTicks, tickable, withTicks } from './shortcutTicks';
import { openSpendLink } from './spendLink';
import { useStore } from './store';
import { showToast } from './toast';
import { readNotes, transfersSaid, withTransfers } from './transferNotes';
import { nextUp, startedOnWatch } from './workoutStart';

// Only the installed iPhone app has the native part (modules/alter-shortcuts): not Expo Go.
const native = requireOptionalNativeModule('AlterShortcuts');
const ARRIVED_MS = 500; // iOS shows no question over an app still arriving
const SAVED_MS = 2000; // by then the state with them in it is on the disk

/** Takes over what automations in the Shortcuts app did while this app was closed, and tells the iPhone your limit. Draws nothing. */
export default function ShortcutsSync() {
  const { state, applyShortcuts, startWorkout, deleteWorkout } = useStore();
  const today = dayKey(useNow());
  const taken = useRef(new Set());
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });
  const ready = !!state && !state.demo;

  useEffect(() => {
    if (!native || !ready) return undefined;
    const take = () => {
      // The iPhone takes the question as "this app is on the screen now".
      if (AppState.currentState !== 'active') return;
      const report = JSON.parse(native.screen());
      const { ready: spends, odd, tried, ids } = readSpends(native.waitingSpends(), taken.current);
      const heard = readNotes(native.waitingNotes(), taken.current, latest.current.money);
      const waiting = native.waitingTicks();
      const { ticks, ids: tickIds } = readTicks(waiting, latest.current, taken.current);
      const { answers, ids: answerIds } = readAnswers(native.waitingAnswers(), taken.current);
      // Spends and transfers both end up in the money page, one after the other.
      const withMoney = (s) => {
        const paid = { ...s, ...withSpends(s, spends) };
        return { money: { ...paid, ...withTransfers(paid, heard.ready, heard.heard) }.money };
      };
      applyShortcuts((s) => ({ ...withScreen(s, report), ...withMoney(s), ...withTicks(s, ticks), ...withAnswers(s, answers) }));
      if (ids.length || heard.ids.length || tickIds.length || answerIds.length) {
        [...ids, ...heard.ids, ...tickIds, ...answerIds].forEach((id) => taken.current.add(id));
        setTimeout(() => {
          native.forgetSpends(ids);
          native.forgetNotes(heard.ids);
          native.forgetTicks(tickIds);
          native.forgetAnswers(answerIds);
        }, SAVED_MS);
      }
      if (heard.ready.length) showToast(transfersSaid(heard.ready));
      else if (spends.length) showToast(said(latest.current, spends));
      else if (ticks.length) showToast(ticks.length === 1 ? `✓ ${ticks[0].habit.name} at ${ticks[0].time}` : `✓ ${ticks.length} habits ticked for you`);
      if (tried && !spends.length) showToast('✓ The shortcut works. There was no payment in it this time.');
      if (heard.tried && !heard.ready.length) showToast('✓ The shortcut works. There was no transfer in it this time.');
      const at = native.takeWorkoutStart();
      const workout = at ? startedOnWatch(latest.current.training, at) : null;
      if (workout) {
        const { day, dayId, name, logKg } = workout;
        startWorkout(day, dayId, logKg, null, at);
        goTo('workout');
        showToast(`⌚ ${name}, started on your watch`, { label: 'Undo', onPress: () => deleteWorkout(day) });
      }
      if (heard.odd.length) {
        const [note] = heard.odd;
        native.forgetNotes([note.id]);
        const log = (way) => applyShortcuts((s) => withTransfers(s, [{ ...note, way, who: '' }], note.at));
        setTimeout(
          () =>
            showActions(note.text, [
              { label: `I sent ${eur(note.amount)}`, onPress: () => log('out') },
              { label: `I received ${eur(note.amount)}`, onPress: () => log('in') },
            ]),
          ARRIVED_MS
        );
      }
      // One at a time: it opens the sheet for you to finish it.
      else if (odd.length) {
        native.forgetSpends([odd[0].id]);
        openSpendLink(odd[0].link);
      }
    };
    const stop = onAppFront(take);
    // Paid, or started on the watch, with this app open.
    const sub = native.addListener('onNews', take);
    return () => {
      stop();
      sub.remove();
    };
    // The day is in here to settle yesterday when midnight comes with the app open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, today]);

  const orders = ready ? JSON.stringify(screenOrders(state, progression(state, today).level, today)) : null;
  useEffect(() => {
    if (native && orders) native.setOrders(orders);
  }, [orders]);
  const names = ready ? JSON.stringify(tickable(state)) : null;
  useEffect(() => {
    if (native && names) native.setHabits(JSON.parse(names));
  }, [names]);
  const next = ready ? JSON.stringify(nextUp(state.training, today)) : null;
  useEffect(() => {
    if (native && next) native.setNextWorkout(next);
  }, [next]);
  return null;
}

function said(state, spends) {
  const [{ amount, place }] = spends;
  if (spends.length === 1) return `${catInfo(guessCat(state, place)).emoji} ${eur(amount)}${place ? ` at ${place}` : ''}`;
  return `${spends.length} payments logged, ${eur(spends.reduce((n, x) => n + x.amount, 0))}`;
}
