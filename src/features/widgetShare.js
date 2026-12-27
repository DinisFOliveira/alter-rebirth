/** What the Home Screen widgets of both phones need from the app (WidgetSync.ios.js and WidgetSync.android.js). */
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { celebrate } from './Party';
import { progression } from './progression';
import { showToast } from './toast';

/** Ticks from the widget get the same cheer as the ones in the app, once you are back. */
export function cheer(was, next, today) {
  const [a, b] = [progression(was, today), progression(next, today)];
  const gain = (b.earned[today] ?? 0) - (a.earned[today] ?? 0);
  if (b.todayPerfect && !a.todayPerfect) celebrate({ key: `perfect-${today}`, text: `${gain > 0 ? `+${gain} XP  ·  ` : ''}Perfect day` });
  else if (gain > 0) showToast(`+${gain} XP  ·  from the widget`);
}

/** Puts a picture in the folder the widgets can read (once) and gives its address; '' if it can't. */
export async function sharedPicture(folder, name, picture) {
  if (!folder || !picture) return '';
  try {
    const file = new File(folder, name);
    if (!file.exists) {
      const asset = await Asset.fromModule(picture).downloadAsync();
      await new File(asset.localUri || asset.uri).copy(file);
    }
    return file.uri;
  } catch {
    return '';
  }
}
