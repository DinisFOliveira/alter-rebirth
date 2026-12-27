package expo.modules.alterhealth

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Percentage
import androidx.health.connect.client.units.Volume
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/** Only in the build for the emulator (see prepare.cjs): puts a morning of somebody's data in Health Connect, for the app to read. */
class SampleReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val done = goAsync()
    CoroutineScope(Dispatchers.IO).launch {
      try {
        val zone = ZoneId.systemDefault()
        val day = LocalDate.now(zone).atStartOfDay(zone)
        val at = { minutes: Long -> day.plusMinutes(minutes).toInstant() }
        val offset = day.offset
        val typed = Metadata.manualEntry()
        HealthConnectClient.getOrCreate(context).insertRecords(
          listOf(
            StepsRecord(startTime = at(8 * 60), startZoneOffset = offset, endTime = at(9 * 60), endZoneOffset = offset, count = 5000, metadata = typed),
            StepsRecord(startTime = at(10 * 60), startZoneOffset = offset, endTime = at(11 * 60), endZoneOffset = offset, count = 4321, metadata = typed),
            SleepSessionRecord(
              startTime = at(-20), startZoneOffset = offset, endTime = at(7 * 60 + 25), endZoneOffset = offset, metadata = typed,
              stages = listOf(
                SleepSessionRecord.Stage(at(-20), at(180), SleepSessionRecord.STAGE_TYPE_DEEP),
                SleepSessionRecord.Stage(at(180), at(190), SleepSessionRecord.STAGE_TYPE_AWAKE),
                SleepSessionRecord.Stage(at(190), at(7 * 60 + 25), SleepSessionRecord.STAGE_TYPE_LIGHT)
              )
            ),
            WeightRecord(time = at(7 * 60 + 30), zoneOffset = offset, weight = Mass.kilograms(72.4), metadata = typed),
            BodyFatRecord(time = at(7 * 60 + 30), zoneOffset = offset, percentage = Percentage(18.2), metadata = typed),
            HydrationRecord(startTime = at(9 * 60), startZoneOffset = offset, endTime = at(9 * 60 + 1), endZoneOffset = offset, volume = Volume.milliliters(500.0), metadata = typed),
            ExerciseSessionRecord(
              startTime = at(11 * 60), startZoneOffset = offset, endTime = at(11 * 60 + 40), endZoneOffset = offset, metadata = typed,
              exerciseType = ExerciseSessionRecord.EXERCISE_TYPE_RUNNING
            ),
            ActiveCaloriesBurnedRecord(startTime = at(11 * 60), startZoneOffset = offset, endTime = at(11 * 60 + 40), endZoneOffset = offset, energy = Energy.kilocalories(377.0), metadata = typed)
          )
        )
        Log.i("ReactNativeJS", "sample: written")
      } catch (e: Exception) {
        Log.e("ReactNativeJS", "sample: $e")
      } finally {
        done.finish()
      }
    }
  }
}
