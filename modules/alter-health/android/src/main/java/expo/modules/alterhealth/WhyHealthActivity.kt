package expo.modules.alterhealth

import android.app.Activity
import android.app.AlertDialog
import android.os.Bundle

/** What the app does with your health data, in the window Health Connect opens to ask. */
class WhyHealthActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    AlertDialog.Builder(this)
      .setTitle("Your health data")
      .setMessage(
        "Alter Rebirth reads your steps, sleep, weight, body fat, water and workouts to tick your habits and fill in your days. " +
          "It only reads them, and they never leave this phone."
      )
      .setPositiveButton("OK") { _, _ -> finish() }
      .setOnCancelListener { finish() }
      .show()
  }
}
