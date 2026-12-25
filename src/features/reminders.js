/**
 * Local reminders (they work in Expo Go: no push server needed).
 * Each reminder is scheduled for each of the next AWAY_AFTER days, so today's can be dropped as soon
 * as you've done it; what comes less often, up to DAYS_AHEAD (see remindersConfig.js). Every sync cancels everything and schedules again.
 */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import * as Notifications from 'expo-notifications';
import { addDays, dayKey, shiftDay } from './dates';
import { BUTTONS } from './notifyAnswers';
import { nextInbody } from './plan';
import { runningTimer } from './habitTimers';
import { breakMinutes, haircutStatus, nextQuitMilestone } from './life';
import { goTo } from './links';
import { chargesOn, eur } from './money';
import { AWAY_AFTER, AWAY_TIME, DAYS_AHEAD, awakeAt, awayReminder, daysNudges, daysReminders, isQuiet, laterNudges, promiseReminder, quietNow, thenLine } from './remindersConfig';
import { roughReminder } from './quitRules';
import { isVacation } from './wellbeing';

export { REMINDERS, timeOf } from './remindersConfig';
export { shiftTime } from './clock';

const INBODY_HOUR = 9;
/** Days before a haircut is due to say it. */
const HAIRCUT_SOON = 3;

export const supported = Platform.OS === 'ios' || Platform.OS === 'android';

if (supported) {
  // Show reminders even while the app is open.
  Notifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      // The end of a rest already buzzes and turns green in the open app.
      const show = !request.content.data?.rest;
      return { shouldPlaySound: show, shouldSetBadge: false, shouldShowBanner: show, shouldShowList: show };
    },
  });
  // Buttons only where something writes the answer down with the app closed: the installed iPhone app, not Expo Go.
  if (requireOptionalNativeModule('AlterShortcuts')) {
    // One at a time: asked for all together, Expo only keeps the last group.
    (async () => {
      for (const [category, buttons] of Object.entries(BUTTONS)) {
        await Notifications.setNotificationCategoryAsync(category, buttons.map(({ id, title }) => ({ identifier: id, buttonTitle: title, options: { opensAppToForeground: false } })));
      }
    })().catch(() => {});
  }
  // Tapping one goes to what it is about, also when that tap is what opened the app.
  let last = null;
  const tapped = (response) => {
    // A button on it isn't opening it: see notifyAnswers.js.
    if (response && response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { request, date } = response?.notification ?? {};
    const id = request && `${request.identifier} ${date}`;
    if (!id || id === last) return;
    last = id;
    goTo(request.content.data?.open, request.content.data?.day);
    Notifications.clearLastNotificationResponse();
  };
  Notifications.addNotificationResponseReceivedListener(tapped);
  tapped(Notifications.getLastNotificationResponse());
}

/** Asks for permission if needed. Returns true when reminders can be shown. */
export async function ensurePermission() {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

// The one part that plans notifications by itself: that a friend passed you, held for the morning (modules/alter-race).
const race = requireOptionalNativeModule('AlterRace');

const at = (day, hhmm) => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
};

// The rest between sets rings too, so the phone can stay in your pocket. It isn't in the state: it lives
// here, so scheduling everything again (which cancels it) can put it back.
const REST_ID = 'rest';
let rest = null; // { endsAt, next: { name, set, of } }

async function scheduleRest() {
  if (!rest || rest.endsAt <= Date.now()) return;
  const { name, set, of } = rest.next;
  await Notifications.scheduleNotificationAsync({
    identifier: REST_ID,
    content: { title: '💪 Rest over', body: `Next: ${name}, set ${set} of ${of}.`, data: { rest: true, open: 'workout' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(rest.endsAt) },
  });
}

// The last block that kept the daily reminders quiet (see quietNow), kept here for the same reason. Left before its end,
// it said nothing about them: `rings` is when they come after all.
const SOON = 60 * 1000;
let block = null; // { from, to, rings? }

async function schedule(state) {
  const settings = state.reminders || {};
  await Notifications.cancelAllScheduledNotificationsAsync();
  race?.hold();
  if (!settings.off?.timer) await scheduleRest();
  const now = new Date();
  const later = (date) => date > now;
  const today = dayKey(now);
  // Phone face down, one task only: what would ring in the middle of a block is said with its end.
  const quiet = quietNow(state);
  if (quiet) block = quiet;
  else if (block && !block.rings && now.getTime() < block.to) block = { from: block.from, to: now.getTime(), rings: now.getTime() + SOON };
  const then = thenLine(state, quiet, today);
  // The focus timer always rings when it ends (you started it), even with daily reminders off.
  if (state.timer && later(new Date(state.timer.endsAt)) && !settings.off?.timer) {
    const focus = state.timer.mode === 'focus';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: focus ? '⏱️ Focus block done' : '☕ Break over',
        body: focus ? `Nice work. Take ${breakMinutes((state.timer.endsAt - state.timer.startedAt) / 60000)} minutes away from the screen.${then}` : 'Ready for another block? The timer is a tap away.',
        data: { open: 'focus' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(state.timer.endsAt) },
    });
  }
  // And the ten minutes of a hard moment. It never says what they were about.
  const waveEnds = state.prefs?.wave?.endsAt;
  if (waveEnds && later(new Date(waveEnds)) && !settings.off?.timer) {
    await Notifications.scheduleNotificationAsync({
      content: { title: '🌊 Ten minutes are over', body: 'That was the hard part.', data: { open: 'today' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(waveEnds) },
    });
  }
  // So does a habit's countdown.
  const run = runningTimer(state);
  const timed = run && state.habits.find((h) => h.id === run.id);
  if (timed && later(new Date(run.endsAt)) && !settings.off?.timer) {
    await Notifications.scheduleNotificationAsync({
      content: { title: `${timed.emoji} ${timed.name} done`, body: `Time's up. It's ticked for you.${state.timer?.mode === 'focus' ? '' : then}`, data: { open: 'habits' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(run.endsAt) },
    });
  }
  // `habits`, `left` and `at` are for the buttons: the iPhone reads them with the app closed (modules/alter-shortcuts).
  const send = async ({ title, body, open, category, habits, left }, date, day) => {
    if (!later(date)) return;
    await Notifications.scheduleNotificationAsync({ content: { title, body, data: { open, day, ...(habits ? { habits } : {}), ...(left ? { left, at: date.getTime() } : {}) }, ...(category ? { categoryIdentifier: category } : {}) }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date } });
  };
  // What you asked for yourself comes with the daily reminders off too: the time you gave your coach, and a habit's own reminder.
  const word = promiseReminder(state, now.getTime());
  if (word) await send(word, new Date(word.at), state.prefs.promise.day); // one made just before midnight is still about the day before
  for (let i = 0; i < AWAY_AFTER; i += 1) {
    const day = dayKey(addDays(now, i));
    for (const n of daysNudges(state, day, today)) {
      const date = at(day, n.at);
      // The time you picked is yours; an automatic one can wait for the end of a block.
      await send(n, !n.picked && isQuiet(quiet, date.getTime()) ? new Date(quiet.to + SOON) : date, day);
    }
  }
  for (const n of laterNudges(state, now.getTime())) await send(n, new Date(n.at), n.day);
  if (!settings.on) return;
  for (let i = 0; i < DAYS_AHEAD; i += 1) {
    const day = dayKey(addDays(now, i));
    if (i >= AWAY_AFTER) {
      const hello = settings.off?.away || isVacation(state, day) ? null : awayReminder(state, i);
      if (hello) await Notifications.scheduleNotificationAsync({ content: { ...hello, data: { open: 'habits' } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at(day, AWAY_TIME) } });
      continue;
    }
    for (const r of daysReminders(state, day, today)) {
      const date = at(day, r.at);
      if (!isQuiet(quiet, date.getTime())) await send(r, block?.rings && isQuiet(block, date.getTime()) ? new Date(block.rings) : date, day);
    }
    const rough = settings.off?.quit ? null : roughReminder(state, day);
    if (rough) await send(rough, at(day, rough.at), day);
  }
  // The next milestone of every quit timer.
  if (!settings.off?.quit) {
    for (const q of state.quits || []) {
      const m = nextQuitMilestone(q, now.getTime());
      if (m && m.at - now.getTime() < DAYS_AHEAD * 24 * 60 * 60 * 1000) {
        await Notifications.scheduleNotificationAsync({
          // Anyone can read a lock screen, so it doesn't say free of what.
          content: { title: `🏅 ${m.label} free!`, body: 'There is something new at your lighthouse.', data: { open: 'today' } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(awakeAt(m.at, settings.schedule?.wake)) },
        });
      }
    }
  }
  // Subscriptions: a heads-up the evening before each charge. Whether you still use one is only asked of those that don't come every week or two.
  if (!settings.off?.bills) {
    for (let i = 0; i < DAYS_AHEAD; i += 1) {
      const charges = chargesOn(state, dayKey(addDays(now, i + 1)));
      const date = at(dayKey(addDays(now, i)), '19:00');
      if (!charges.length || !later(date)) continue;
      const total = charges.reduce((n, c) => n + c.amount, 0);
      const asked = charges.filter((c) => !c.weeks).length;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `🔁 ${eur(total)} charged tomorrow`,
          body: `${charges.map((c) => `${c.name} ${eur(c.amount)}`).join(', ')}.${asked === charges.length ? ` Still using ${asked === 1 ? 'it' : 'them'}?` : ''}`,
          data: { open: 'money' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  }
  // A haircut every 4 weeks: said a few days before, while there is still time to book it. Late, every morning you open the app.
  const hair = haircutStatus(state, today);
  if (hair && !settings.off?.haircut) {
    const book = at(shiftDay(hair.dueOn, -HAIRCUT_SOON), '10:00');
    const date = !hair.due && later(book) ? book : at(hair.due ? dayKey(addDays(now, 1)) : hair.dueOn, '10:00');
    const soon = date === book;
    if (later(date)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: soon ? `💇 Haircut due in ${HAIRCUT_SOON} days` : '💇 Haircut time', body: soon ? 'A good moment to book it.' : '4 weeks since the last one. After it, hold this and tap Done, or log “Haircut” in Money.', data: { open: 'today' }, categoryIdentifier: 'haircut' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  }
  // The next InBody scan, on its due morning (for those who have done one).
  const scan = nextInbody(state, today);
  if (scan.last && !settings.off?.inbody) {
    const date = at(scan.due, `${INBODY_HOUR}:00`);
    if (date > now) {
      await Notifications.scheduleNotificationAsync({
        content: { title: '📏 InBody day', body: 'Scan in the morning, fasted, then add the result in your plan.', data: { open: 'diary' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  }
}

// Syncs run one after another, so two quick changes can't interleave their cancel/schedule steps.
let queue = Promise.resolve();

/** Rings when the rest between sets ends; null when there's no rest to wait for. */
export function remindRest(next, settings) {
  rest = next;
  if (!supported) return;
  queue = queue
    .then(() => Notifications.cancelScheduledNotificationAsync(REST_ID))
    .then(() => (settings?.off?.timer ? null : scheduleRest()))
    .catch(() => {});
}

/** Replaces every scheduled reminder with the ones `state` calls for. */
export function syncReminders(state) {
  if (!supported) return Promise.resolve();
  queue = queue.then(() => schedule(state)).catch(() => {});
  return queue;
}
