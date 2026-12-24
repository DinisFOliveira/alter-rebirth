import { addDays, dayKey } from './dates';

/** Made-up readings for the Apple Health page, where there is no Health to read (only in development, see HealthSheet.js). */
export function healthSample(now) {
  const at = (days, h, m) => {
    const d = addDays(now, -days);
    d.setHours(h, m, 0, 0);
    // Never later than now: early in the morning, "today" is yesterday.
    return d > now ? d.getTime() - 24 * 60 * 60 * 1000 : d.getTime();
  };
  const saved = (days) => ({ [dayKey(addDays(now, -days))]: 'x' });
  return {
    on: true,
    lastSync: now.getTime() - 60 * 1000,
    error: null,
    last: {
      sleep: { at: at(0, 7, 24), text: '7h 12m' },
      steps: { at: at(0, 11, 40), text: '6,240' },
      workout: { at: at(1, 18, 52), text: '58 min · 324 kcal' },
      weight: { at: at(0, 7, 31), text: '77.3 kg' },
      water: { at: at(0, 11, 5), text: '1.25 L' },
      mindful: { at: at(1, 22, 10), text: '10 min' },
      daylight: { at: at(0, 11, 45), text: '34 min' },
    },
    denied: ['mood'],
    sent: { food: saved(0), water: saved(0), weight: saved(0), workout: saved(1), mood: {} },
  };
}
