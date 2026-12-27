/**
 * The rest of the habits widget on Android, after expo-widgets made its files (so it goes before it in app.json's plugins:
 * the last one there runs first). See src/widgets/HabitsWidget.android.tsx, which draws it.
 *  - Its pictures: Android's widgets can't draw a ring or, before Android 12, a circle.
 *  - Its provider also says how big it is and draws it again when the day changes (modules/habits-widget).
 *  - What the phone's list of widgets shows of it, and how small it can be made.
 */
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

const RES = 'http://schemas.android.com/apk/res/android';
const XML = '<?xml version="1.0" encoding="utf-8"?>\n';
/** How many steps a ring has from empty to full. */
const STEPS = 20;
const CARD = '#1C1C1E';

const vector = (width, height, paths) =>
  `${XML}<vector xmlns:android="${RES}" android:width="${width}dp" android:height="${height}dp" android:viewportWidth="${width}" android:viewportHeight="${height}">\n${paths.join('\n')}\n</vector>\n`;
/** A circle from the top, the way a clock goes. */
const around = (x, y, r) => `M${x},${y - r} A${r},${r} 0 1 1 ${x},${y + r} A${r},${r} 0 1 1 ${x},${y - r}`;
const disc = (x, y, r) => `  <path android:pathData="${around(x, y, r)}Z" android:fillColor="#FFFFFFFF" />`;
const ring = (x, y, r, line, colour, part = 1) =>
  `  <path android:pathData="${around(x, y, r)}" android:strokeColor="${colour}" android:strokeWidth="${line}"${part < 1 ? ` android:trimPathEnd="${part}" android:strokeLineCap="round"` : ''} />`;

/** In the list of widgets: eight circles, five of them ticked. */
const preview = () => {
  const card = `  <path android:fillColor="${CARD}" android:pathData="M24,0 H256 A24,24 0 0 1 280,24 V116 A24,24 0 0 1 256,140 H24 A24,24 0 0 1 0,116 V24 A24,24 0 0 1 24,0 Z" />`;
  const spots = Array.from({ length: 8 }, (_, i) => [43 + (i % 4) * 65, i < 4 ? 40 : 100]);
  return vector(280, 140, [card, ...spots.flatMap(([x, y], i) => (i < 5 ? [disc(x, y, 23)] : [ring(x, y, 21, 4, '#4DFFFFFF'), ...(i === 5 ? [ring(x, y, 21, 4, '#FFFFFFFF', 0.6)] : [])]))]);
};

const pictures = () => ({
  habit_card: `${XML}<shape xmlns:android="${RES}" android:shape="rectangle">\n  <solid android:color="${CARD}" />\n  <corners android:radius="24dp" />\n</shape>\n`,
  habit_done: vector(100, 100, [disc(50, 50, 50)]),
  habit_preview: preview(),
  ...Object.fromEntries(
    Array.from({ length: STEPS + 1 }, (_, i) => [`habit_part_${i}`, vector(100, 100, [ring(50, 50, 46, 8, '#4DFFFFFF'), ...(i ? [ring(50, 50, 46, 8, '#FFFFFFFF', i / STEPS)] : [])])])
  ),
});

const provider = (name) => `package ${name}

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.habitswidget.HabitsWidgetHome
import expo.modules.widgets.ExpoWidgetsAppWidgetProvider

// From plugins/android-widget.js.
class HabitsWidgetProvider : ExpoWidgetsAppWidgetProvider("HabitsWidget") {
  override fun onReceive(context: Context, intent: Intent) {
    val newDay = intent.action == HabitsWidgetHome.NEW_DAY
    if (newDay) HabitsWidgetHome.drawAtMidnight(context)
    super.onReceive(context, if (newDay) HabitsWidgetHome.touchNothing() else intent)
  }

  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    appWidgetIds.lastOrNull()?.let { HabitsWidgetHome.saveSize(context, appWidgetManager.getAppWidgetOptions(it)) }
    HabitsWidgetHome.drawAtMidnight(context)
    super.onUpdate(context, appWidgetManager, appWidgetIds)
  }

  override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
    HabitsWidgetHome.saveSize(context, newOptions)
    super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
  }
}
`;

/** Changes a file expo-widgets just made; it stops when that isn't there or isn't as it was. */
function change(file, expected, make) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (!text.includes(expected)) throw new Error(`android-widget: ${path.basename(file)} is not as expected. Is this plugin before expo-widgets in app.json?`);
  fs.writeFileSync(file, make(text));
}

const INFO = 'android:widgetCategory="home_screen"';

module.exports = (config) =>
  withDangerousMod(config, [
    'android',
    (project) => {
      const main = path.join(project.modRequest.platformProjectRoot, 'app', 'src', 'main');
      const drawables = path.join(main, 'res', 'drawable');
      fs.mkdirSync(drawables, { recursive: true });
      for (const [name, xml] of Object.entries(pictures())) fs.writeFileSync(path.join(drawables, `${name}.xml`), xml);
      const app = project.android.package;
      change(path.join(main, 'java', ...app.split('.'), 'HabitsWidgetProvider.kt'), 'ExpoWidgetsAppWidgetProvider("HabitsWidget")', () => provider(app));
      change(path.join(main, 'res', 'xml', 'habits_widget_info.xml'), INFO, (xml) =>
        xml.replace(INFO, `android:previewImage="@drawable/habit_preview"\n  android:minResizeWidth="110dp"\n  android:minResizeHeight="56dp"\n  ${INFO}`)
      );
      return project;
    },
  ]);

module.exports.pictures = pictures;
module.exports.STEPS = STEPS;
