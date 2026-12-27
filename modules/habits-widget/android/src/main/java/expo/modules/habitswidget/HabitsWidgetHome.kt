package expo.modules.habitswidget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId

/**
 * What expo-widgets doesn't do for the habits widget on Android: tell the drawing how big it is, begin the new day at
 * midnight, and give the app what was touched. Its provider (written by plugins/android-widget.js) calls the first two.
 */
object HabitsWidgetHome {
  private const val NAME = "HabitsWidget"
  /** Where expo-widgets keeps what each widget shows (WidgetsStorage.kt). */
  private const val STORE = "expo.modules.widgets"
  private const val PROPS = "__expo_widgets_${NAME}_props"

  private fun store(context: Context) = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)

  fun provider(context: Context) = ComponentName(context.packageName, "${context.packageName}.${NAME}Provider")

  fun placed(context: Context): IntArray = AppWidgetManager.getInstance(context).getAppWidgetIds(provider(context))

  fun props(context: Context): String? = store(context).getString(PROPS, null)

  /** Its size in dp with the phone upright, next to the rest of what it shows. */
  fun saveSize(context: Context, options: Bundle?) {
    val width = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) ?: 0
    val height = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) ?: 0
    if (width <= 0 || height <= 0) return
    val shown = runCatching { JSONObject(props(context) ?: "{}") }.getOrElse { JSONObject() }
    shown.put("size", JSONObject().put("width", width).put("height", height))
    store(context).edit().putString(PROPS, shown.toString()).commit()
  }

  /** The shortest wait Android keeps to for an alarm that needs no permission. With plain set() it can be an hour. */
  private const val LATEST = 10 * 60 * 1000L
  const val NEW_DAY = "expo.modules.habitswidget.NEW_DAY"

  /** Asks to be drawn again when the day changes. It doesn't wake the phone: it happens as soon as somebody does. */
  fun drawAtMidnight(context: Context) {
    if (placed(context).isEmpty()) return
    val again = Intent(NEW_DAY).setComponent(provider(context))
    val midnight = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
    context.getSystemService(AlarmManager::class.java)?.setWindow(
      AlarmManager.RTC,
      midnight + 1000,
      LATEST,
      PendingIntent.getBroadcast(context, 0, again, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    )
  }

  /**
   * What expo-widgets gets when a circle is touched (WidgetInteractionAction.kt), with a circle that doesn't exist: nothing
   * changes and it is drawn again. ACTION_APPWIDGET_UPDATE is not enough: Android ignores it for almost a minute after a touch.
   */
  fun touchNothing(): Intent = Intent("expo.modules.widgets.ACTION_WIDGET_INTERACTION")
    .putExtra("expo.modules.widgets.extra.SOURCE", NAME)
    .putExtra("expo.modules.widgets.extra.TARGET", "new-day")
}
