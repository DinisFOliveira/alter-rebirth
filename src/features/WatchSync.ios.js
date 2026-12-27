import { useEffect, useRef, useState } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { Asset } from 'expo-asset';
import { ALTER_IMAGES, VERSION } from './alterImages';
import { dayKey } from './dates';
import { useHealth } from './health';
import { useLiveRest } from './liveRest';
import { useNow } from './now';
import { useStore } from './store';
import { workoutDay } from './training';
import { actionId, watchSnapshot, withWatchActions } from './watchData';

// Only the installed iPhone app has the native part (modules/watch-link): not Expo Go.
const native = requireOptionalNativeModule('WatchLink');
const KEEP = 100; // confirmed actions the watch is told about; it forgets them once it has heard

/** The alter's picture goes by itself, when it changes. The native side keeps it until the watch has it. */
function sendPicture(name) {
  const picture = ALTER_IMAGES[name];
  if (!picture) return;
  Asset.fromModule(picture)
    .downloadAsync()
    .then((asset) => native.sendPicture(`${name}-v${VERSION}`, asset.localUri || asset.uri))
    .catch(() => {});
}

/** Sends the day to the Apple Watch and does what was done there. Draws nothing. */
export default function WatchSync() {
  const { state, applyWatch, finishTimer } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const gym = state ? workoutDay(state.training, now.getTime()) : today;
  const rest = useLiveRest();
  const { counts, last } = useHealth();
  const drankAt = last?.water?.at;
  const [done, setDone] = useState([]); // ids of the watch's actions that are already in the state
  const taken = useRef(new Set());
  const sent = useRef('');
  const pictured = useRef('');
  const ready = !!state;

  // A focus started on the wrist counts as soon as it ends, without opening the Focus page.
  const over = state?.timer?.by === 'watch' && state.timer.endsAt <= now.getTime();
  useEffect(() => {
    if (over) finishTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  useEffect(() => {
    if (!native || !ready) return undefined;
    // The native side keeps an action until `send` says it is done, so nothing is lost if the app closes now.
    const take = () => {
      const more = native.takeActions().filter((json) => !taken.current.has(actionId(json)));
      if (!more.length) return;
      const ids = more.map(actionId);
      ids.forEach((id) => taken.current.add(id));
      applyWatch((s) => withWatchActions(s, more));
      // All of these, however many: one that isn't confirmed is done again when the app next opens.
      setDone((before) => [...before, ...ids].slice(-Math.max(KEEP, ids.length)));
    };
    take(); // what came in before the app was ready
    const sub = native.addListener('onAction', take);
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (!native || !state) return undefined;
    // A little after the last change, and only when the watch would show something different.
    const id = setTimeout(() => {
      // The clock as it is now: `today` can be a minute behind, and the watch forgets a tick that yesterday's snapshot says it has.
      const snapshot = watchSnapshot(state, dayKey(), { gym, rest, counts, drankAt });
      if (snapshot.alter.picture !== pictured.current) sendPicture((pictured.current = snapshot.alter.picture));
      const json = JSON.stringify(snapshot);
      const key = `${json}${done.join()}`;
      if (key === sent.current) return;
      sent.current = key;
      native.send(json, done);
    }, 400);
    return () => clearTimeout(id);
  }, [state, today, gym, rest, counts, drankAt, done]);
  return null;
}
