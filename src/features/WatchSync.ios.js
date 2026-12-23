import { useEffect, useRef, useState } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { dayKey } from './dates';
import { useNow } from './now';
import { useStore } from './store';
import { actionId, watchSnapshot, withWatchActions } from './watchData';

// Only the installed iPhone app has the native part (modules/watch-link): not Expo Go.
const native = requireOptionalNativeModule('WatchLink');
const KEEP = 30; // confirmed actions the watch is told about; it forgets them once it has heard

/** Sends the day to the Apple Watch and does what was done there. Draws nothing. */
export default function WatchSync() {
  const { state, applyWatch } = useStore();
  const today = dayKey(useNow());
  const [done, setDone] = useState([]); // ids of the watch's actions that are already in the state
  const taken = useRef(new Set());
  const sent = useRef('');
  const ready = !!state;

  useEffect(() => {
    if (!native || !ready) return undefined;
    // The native side keeps an action until `send` says it is done, so nothing is lost if the app closes now.
    const take = () => {
      const more = native.takeActions().filter((json) => !taken.current.has(actionId(json)));
      if (!more.length) return;
      const ids = more.map(actionId);
      ids.forEach((id) => taken.current.add(id));
      applyWatch((s) => withWatchActions(s, more));
      setDone((before) => [...before, ...ids].slice(-KEEP));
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
      const json = JSON.stringify(watchSnapshot(state, today));
      const key = `${json}${done.join()}`;
      if (key === sent.current) return;
      sent.current = key;
      native.send(json, done);
    }, 400);
    return () => clearTimeout(id);
  }, [state, today, done]);
  return null;
}
