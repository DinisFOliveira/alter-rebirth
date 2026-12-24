import { useEffect } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { useLiveRest } from './liveRest';
import { useStore } from './store';
import { LIVE_LINGER_MS, liveTimer } from './widgetData';

// Only the installed iPhone app has it: Expo Go doesn't.
const HAS_WIDGETS = !!requireOptionalNativeModule('ExpoWidgets');

async function show(props) {
  // Loaded here, never at the top: importing it without the native module crashes the app.
  const TimerActivity = require('../widgets/TimerActivity').default;
  const [current, ...extra] = TimerActivity.getInstances();
  for (const a of extra) await a.end('immediate');
  if (!props) {
    await current?.end('immediate');
    return;
  }
  const until = new Date(props.to);
  if (current) await current.update(props, until);
  else TimerActivity.start(props, undefined, until);
}

// One change after another, so an ending countdown can't take the next one with it.
let queue = Promise.resolve();
const sync = (props) => {
  // Live Activities can be off in the iPhone's Settings: then nothing shows, and that's fine.
  queue = queue.then(() => show(props)).catch(() => {});
};

/** Keeps the countdown on the Lock Screen and in the Dynamic Island. Draws nothing in the app. */
export default function LiveTimer() {
  const { state } = useStore();
  const rest = useLiveRest();
  const key = state ? JSON.stringify(liveTimer(state, rest)) : '';
  useEffect(() => {
    if (!HAS_WIDGETS || !key) return undefined;
    const props = JSON.parse(key);
    const goneIn = props ? props.to + LIVE_LINGER_MS - Date.now() : 0;
    sync(goneIn > 0 ? props : null);
    if (goneIn <= 0) return undefined;
    // A workout left open doesn't keep "Rest over" on the Lock Screen.
    const id = setTimeout(() => sync(null), goneIn);
    return () => clearTimeout(id);
  }, [key]);
  return null;
}
