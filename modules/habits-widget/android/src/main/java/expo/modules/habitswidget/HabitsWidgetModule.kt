package expo.modules.habitswidget

import android.appwidget.AppWidgetManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class HabitsWidgetModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("HabitsWidget")

    /** What the widget shows, as text, with what was touched on it. */
    Function("props") { HabitsWidgetHome.props(context) }

    /** How many of them are on the Home Screen. */
    Function("placed") { HabitsWidgetHome.placed(context).size }

    Function("canAdd") { AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported }

    /** Android asks where to put it. */
    Function("add") { AppWidgetManager.getInstance(context).requestPinAppWidget(HabitsWidgetHome.provider(context), null, null) }
  }
}
