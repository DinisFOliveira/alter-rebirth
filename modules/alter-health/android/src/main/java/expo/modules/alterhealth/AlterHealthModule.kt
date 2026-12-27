package expo.modules.alterhealth

import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.ExerciseSegment
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import expo.modules.interfaces.permissions.PermissionsResponseListener
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.Serializable
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset
import kotlin.coroutines.resume
import kotlin.coroutines.suspendCoroutine
import kotlin.reflect.KClass

/** What only gives a workout its calories and pulse. Without them it still comes in. */
private val EXTRAS = setOf(
  HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
  HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class),
  HealthPermission.getReadPermission(HeartRateRecord::class)
)
private val KINDS = setOf(
  HealthPermission.getReadPermission(StepsRecord::class),
  HealthPermission.getReadPermission(SleepSessionRecord::class),
  HealthPermission.getReadPermission(WeightRecord::class),
  HealthPermission.getReadPermission(BodyFatRecord::class),
  HealthPermission.getReadPermission(HydrationRecord::class),
  HealthPermission.getReadPermission(ExerciseSessionRecord::class)
)

/** How far off a workout's own times what was measured in it may start and end. */
private val EDGE: Duration = Duration.ofMinutes(1)

/** What a body burns in a minute at rest, more or less. It is in a workout's total, and the day's goal already counts it. */
private const val RESTING = 1.15

/** How far back the newest steps are looked for. */
private val TWO_WEEKS: Duration = Duration.ofDays(14)

private val ASLEEP = setOf(
  SleepSessionRecord.STAGE_TYPE_SLEEPING,
  SleepSessionRecord.STAGE_TYPE_LIGHT,
  SleepSessionRecord.STAGE_TYPE_DEEP,
  SleepSessionRecord.STAGE_TYPE_REM
)

/** The kinds of exercise by Apple's number for the same thing, which the app knows them by (healthExercise.js). */
private val APPLE = mapOf(
  ExerciseSessionRecord.EXERCISE_TYPE_FOOTBALL_AMERICAN to 1,
  ExerciseSessionRecord.EXERCISE_TYPE_FOOTBALL_AUSTRALIAN to 3,
  ExerciseSessionRecord.EXERCISE_TYPE_BADMINTON to 4,
  ExerciseSessionRecord.EXERCISE_TYPE_BASEBALL to 5,
  ExerciseSessionRecord.EXERCISE_TYPE_BASKETBALL to 6,
  ExerciseSessionRecord.EXERCISE_TYPE_BOXING to 8,
  ExerciseSessionRecord.EXERCISE_TYPE_ROCK_CLIMBING to 9,
  ExerciseSessionRecord.EXERCISE_TYPE_CRICKET to 10,
  ExerciseSessionRecord.EXERCISE_TYPE_BOOT_CAMP to 11,
  ExerciseSessionRecord.EXERCISE_TYPE_EXERCISE_CLASS to 11,
  ExerciseSessionRecord.EXERCISE_TYPE_BIKING to 13,
  ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY to 13,
  ExerciseSessionRecord.EXERCISE_TYPE_ELLIPTICAL to 16,
  ExerciseSessionRecord.EXERCISE_TYPE_FENCING to 18,
  ExerciseSessionRecord.EXERCISE_TYPE_CALISTHENICS to 20,
  ExerciseSessionRecord.EXERCISE_TYPE_GOLF to 21,
  ExerciseSessionRecord.EXERCISE_TYPE_GYMNASTICS to 22,
  ExerciseSessionRecord.EXERCISE_TYPE_HANDBALL to 23,
  ExerciseSessionRecord.EXERCISE_TYPE_HIKING to 24,
  ExerciseSessionRecord.EXERCISE_TYPE_SNOWSHOEING to 24,
  ExerciseSessionRecord.EXERCISE_TYPE_ICE_HOCKEY to 25,
  ExerciseSessionRecord.EXERCISE_TYPE_ROLLER_HOCKEY to 25,
  ExerciseSessionRecord.EXERCISE_TYPE_MARTIAL_ARTS to 28,
  ExerciseSessionRecord.EXERCISE_TYPE_PADDLING to 31,
  ExerciseSessionRecord.EXERCISE_TYPE_RACQUETBALL to 34,
  ExerciseSessionRecord.EXERCISE_TYPE_ROWING to 35,
  ExerciseSessionRecord.EXERCISE_TYPE_ROWING_MACHINE to 35,
  ExerciseSessionRecord.EXERCISE_TYPE_RUGBY to 36,
  ExerciseSessionRecord.EXERCISE_TYPE_RUNNING to 37,
  ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL to 37,
  ExerciseSessionRecord.EXERCISE_TYPE_SAILING to 38,
  ExerciseSessionRecord.EXERCISE_TYPE_ICE_SKATING to 39,
  ExerciseSessionRecord.EXERCISE_TYPE_SKATING to 39,
  ExerciseSessionRecord.EXERCISE_TYPE_SOCCER to 41,
  ExerciseSessionRecord.EXERCISE_TYPE_SOFTBALL to 42,
  ExerciseSessionRecord.EXERCISE_TYPE_SQUASH to 43,
  ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING_MACHINE to 44,
  ExerciseSessionRecord.EXERCISE_TYPE_SURFING to 45,
  ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER to 46,
  ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL to 46,
  ExerciseSessionRecord.EXERCISE_TYPE_TABLE_TENNIS to 47,
  ExerciseSessionRecord.EXERCISE_TYPE_TENNIS to 48,
  ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING to 50,
  ExerciseSessionRecord.EXERCISE_TYPE_WEIGHTLIFTING to 50,
  ExerciseSessionRecord.EXERCISE_TYPE_VOLLEYBALL to 51,
  ExerciseSessionRecord.EXERCISE_TYPE_WALKING to 52,
  ExerciseSessionRecord.EXERCISE_TYPE_WATER_POLO to 54,
  ExerciseSessionRecord.EXERCISE_TYPE_YOGA to 57,
  ExerciseSessionRecord.EXERCISE_TYPE_SKIING to 61,
  ExerciseSessionRecord.EXERCISE_TYPE_STRETCHING to 62,
  ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING to 63,
  ExerciseSessionRecord.EXERCISE_TYPE_PILATES to 66,
  ExerciseSessionRecord.EXERCISE_TYPE_SNOWBOARDING to 67,
  ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING to 68,
  ExerciseSessionRecord.EXERCISE_TYPE_FRISBEE_DISC to 75,
  ExerciseSessionRecord.EXERCISE_TYPE_DANCING to 77
)
private val STRENGTH = setOf(20, 50, 59)
private val CARDIO = setOf(4, 6, 8, 11, 13, 16, 23, 24, 28, 34, 35, 37, 41, 43, 44, 46, 48, 51, 63, 64, 65, 68, 73, 77)
private val STRETCH = setOf(57, 62, 66, 80)

private class NoHealth : CodedException("Health Connect is not on this phone")

/** The app's kinds of data as Health Connect asks for them while it is an app of its own (before Android 14). */
private class AskForHealth : AppContextActivityResultContract<HashSet<String>, HashSet<String>> {
  private val real = PermissionController.createRequestPermissionResultContract()

  override fun createIntent(context: Context, input: HashSet<String>): Intent = real.createIntent(context, input)

  override fun parseResult(input: HashSet<String>, resultCode: Int, intent: Intent?): HashSet<String> = HashSet(real.parseResult(resultCode, intent))
}

/**
 * Health Connect, with the same functions as the Apple Health of the iPhone app (ios/AlterHealthModule.swift), so health.js
 * is the same for both. This one only reads. Times cross to JavaScript as milliseconds since 1970, like Date.now().
 */
class AlterHealthModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw NoHealth()

  private val client: HealthConnectClient
    get() = HealthConnectClient.getOrCreate(context)

  private val mine: String
    get() = context.packageName

  override fun definition() = ModuleDefinition {
    Name("AlterHealth")

    Events("onWorkout")

    Function("isAvailable") {
      HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE
    }

    lateinit var asker: AppContextActivityResultLauncher<HashSet<String>, HashSet<String>>

    RegisterActivityContracts {
      asker = registerForActivityResult(AskForHealth())
    }

    AsyncFunction("requestAuthorization") Coroutine { ->
      val granted = client.permissionController.getGrantedPermissions()
      if (!granted.containsAll(KINDS + EXTRAS)) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) ask(KINDS + EXTRAS) else asker.launch(HashSet(KINDS + EXTRAS))
      }
      // Nothing at all allowed is a "no": the app stays disconnected and says so.
      if (client.permissionController.getGrantedPermissions().none { it in KINDS }) throw CodedException("Nothing was allowed in Health Connect")
      true
    }

    // Android asks twice at most and then stays quiet, so an update never asks by itself: Settings has the button.
    AsyncFunction("needsAsking") Coroutine { -> false }

    Function("savesDenied") { emptyList<String>() }

    AsyncFunction("readWeights") Coroutine { from: Double, until: Double ->
      all(WeightRecord::class, from, until).filter { !isOurs(it) }.map { mapOf("at" to it.time.toEpochMilli().toDouble(), "kg" to it.weight.inKilograms) }
    }

    AsyncFunction("readBodyFat") Coroutine { from: Double, until: Double ->
      all(BodyFatRecord::class, from, until).map { mapOf("at" to it.time.toEpochMilli().toDouble(), "pct" to it.percentage.value) }
    }

    // Every stretch asleep; the app works out the nights. A night without stages is one stretch.
    AsyncFunction("readSleep") Coroutine { from: Double, until: Double ->
      all(SleepSessionRecord::class, from, until).flatMap { night ->
        val asleep = night.stages.filter { it.stage in ASLEEP }
        if (asleep.isEmpty()) listOf(stretch(night.startTime, night.endTime, night.endZoneOffset))
        else asleep.map { stretch(it.startTime, it.endTime, night.endZoneOffset) }
      }
    }

    // Health Connect adds up the phone and the watch without counting a step twice, but only the apps on its own list of
    // sources: with none of them there, it is what the one with most steps says.
    AsyncFunction("readSteps") Coroutine { from: Double, until: Double ->
      var total = if (allowed(StepsRecord::class)) (sum(StepsRecord.COUNT_TOTAL, at(from), at(until)) ?: 0L).toDouble() else 0.0
      if (total <= 0) total = most(StepsRecord::class, at(from), at(until)) { it.count.toDouble() }
      mapOf("total" to total, "at" to newestSteps(at(from).minus(TWO_WEEKS), at(until)))
    }

    AsyncFunction("readWater") Coroutine { from: Double, until: Double ->
      all(HydrationRecord::class, from, until).filter { !isOurs(it) }.map { mapOf("at" to it.startTime.toEpochMilli().toDouble(), "ml" to it.volume.inMilliliters) }
    }

    AsyncFunction("readWorkouts") Coroutine { from: Double, until: Double ->
      val extras = client.permissionController.getGrantedPermissions()
      val can = { kind: KClass<out Record> -> HealthPermission.getReadPermission(kind) in extras }
      all(ExerciseSessionRecord::class, from, until).filter { !isOurs(it) && it.exerciseType != ExerciseSessionRecord.EXERCISE_TYPE_GUIDED_BREATHING }.map { workout ->
        val type = APPLE[workout.exerciseType] ?: 0
        // The sum of all energy is no use here: where nobody measured any, Health Connect answers with a body at rest.
        val during = { start: Instant, end: Instant -> start >= workout.startTime.minus(EDGE) && end <= workout.endTime.plus(EDGE) }
        var kcal = if (can(ActiveCaloriesBurnedRecord::class)) sum(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL, workout.startTime, workout.endTime)?.inKilocalories ?: 0.0 else 0.0
        if (kcal <= 0) kcal = most(ActiveCaloriesBurnedRecord::class, workout.startTime.minus(EDGE), workout.endTime) { if (during(it.startTime, it.endTime)) it.energy.inKilocalories else 0.0 }
        if (kcal <= 0) kcal = most(TotalCaloriesBurnedRecord::class, workout.startTime.minus(EDGE), workout.endTime) { if (during(it.startTime, it.endTime)) it.energy.inKilocalories else 0.0 } - RESTING * minutesOf(workout)
        val pulse = if (can(HeartRateRecord::class)) sum(HeartRateRecord.BPM_AVG, workout.startTime, workout.endTime) else null
        mapOf(
          "start" to workout.startTime.toEpochMilli().toDouble(),
          "end" to workout.endTime.toEpochMilli().toDouble(),
          "minutes" to minutesOf(workout),
          "type" to type.toDouble(),
          "strength" to one(type in STRENGTH),
          "cardio" to one(type in CARDIO),
          "stretch" to one(type in STRETCH),
          "kcal" to kcal.coerceAtLeast(0.0),
          "bpm" to (pulse?.toDouble() ?: 0.0)
        )
      }
    }

    // Meditation has no place of its own here yet; breathing exercises do.
    AsyncFunction("readMindful") Coroutine { from: Double, until: Double ->
      all(ExerciseSessionRecord::class, from, until).filter { it.exerciseType == ExerciseSessionRecord.EXERCISE_TYPE_GUIDED_BREATHING }.map {
        mapOf("start" to it.startTime.toEpochMilli().toDouble(), "end" to it.endTime.toEpochMilli().toDouble())
      }
    }

    // Only an Apple Watch measures it.
    AsyncFunction("readDaylight") Coroutine { _: Double, _: Double -> mapOf("total" to 0.0, "at" to 0.0) }

    // Nothing is saved from here: false is how the app is told so.
    AsyncFunction("saveFood") Coroutine { _: String, _: Double, _: Double, _: Double, _: Double, _: Double, _: Double -> false }
    AsyncFunction("saveWater") Coroutine { _: String, _: Double, _: Double -> false }
    AsyncFunction("saveWeight") Coroutine { _: String, _: Double, _: Double -> false }
    AsyncFunction("saveWorkout") Coroutine { _: String, _: Double, _: Double, _: String -> false }
    AsyncFunction("deleteWorkout") Coroutine { _: String -> false }
    AsyncFunction("saveMood") Coroutine { _: String, _: Double, _: Double -> false }
    AsyncFunction("deleteMood") Coroutine { _: String -> false }
  }

  /** Since Android 14 these are permissions like any other, and the launcher above never hears the answer to those. */
  private suspend fun ask(kinds: Set<String>) {
    val permissions = appContext.permissions ?: throw NoHealth()
    suspendCoroutine<Unit> { answered -> permissions.askForPermissions(PermissionsResponseListener { answered.resume(Unit) }, *kinds.toTypedArray()) }
  }

  private fun at(milliseconds: Double): Instant = Instant.ofEpochMilli(milliseconds.toLong())

  private fun one(yes: Boolean) = if (yes) 1.0 else 0.0

  private fun isOurs(record: Record) = record.metadata.dataOrigin.packageName == mine

  private fun stretch(start: Instant, end: Instant, zone: ZoneOffset?): Map<String, Double> {
    val times = mapOf("start" to start.toEpochMilli().toDouble(), "end" to end.toEpochMilli().toDouble(), "asleep" to 1.0)
    return if (zone == null) times else times + ("zone" to zone.totalSeconds / 60.0)
  }

  private fun minutesOf(workout: ExerciseSessionRecord): Double {
    val paused = workout.segments.filter { it.segmentType == ExerciseSegment.EXERCISE_SEGMENT_TYPE_PAUSE }.sumOf { Duration.between(it.startTime, it.endTime).toMillis() }
    return (Duration.between(workout.startTime, workout.endTime).toMillis() - paused) / 60000.0
  }

  private suspend fun allowed(kind: KClass<out Record>) = HealthPermission.getReadPermission(kind) in client.permissionController.getGrantedPermissions()

  /** Every record of a kind in a stretch of time, oldest first. None of one you didn't allow: Settings says what never came. */
  private suspend fun <T : Record> all(kind: KClass<T>, from: Double, until: Double): List<T> {
    if (!allowed(kind)) return emptyList()
    val found = mutableListOf<T>()
    var page: String? = null
    do {
      val part = client.readRecords(ReadRecordsRequest(recordType = kind, timeRangeFilter = TimeRangeFilter.between(at(from), at(until)), pageToken = page))
      found += part.records
      page = part.pageToken
    } while (page != null)
    return found
  }

  private suspend fun <T : Any> sum(metric: AggregateMetric<T>, from: Instant, to: Instant): T? =
    client.aggregate(AggregateRequest(metrics = setOf(metric), timeRangeFilter = TimeRangeFilter.between(from, to)))[metric]

  /** Added up app by app, and the most that any of them has: two that saw the same walk don't make it twice as long. */
  private suspend fun <T : Record> most(kind: KClass<T>, from: Instant, to: Instant, value: (T) -> Double): Double =
    all(kind, from.toEpochMilli().toDouble(), to.toEpochMilli().toDouble()).groupBy { it.metadata.dataOrigin.packageName }.values.maxOfOrNull { list -> list.sumOf { value(it) } } ?: 0.0

  private suspend fun newestSteps(from: Instant, to: Instant): Double {
    if (!allowed(StepsRecord::class)) return 0.0
    val last = client.readRecords(ReadRecordsRequest(recordType = StepsRecord::class, timeRangeFilter = TimeRangeFilter.between(from, to), ascendingOrder = false, pageSize = 1))
    return last.records.firstOrNull()?.endTime?.toEpochMilli()?.toDouble() ?: 0.0
  }
}
