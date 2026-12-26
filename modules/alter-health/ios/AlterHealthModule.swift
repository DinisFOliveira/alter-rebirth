import ExpoModulesCore
import HealthKit

private let bodyMass = HKQuantityType(.bodyMass)
private let bodyFat = HKQuantityType(.bodyFatPercentage)
private let stepCount = HKQuantityType(.stepCount)
private let dietaryWater = HKQuantityType(.dietaryWater)
private let sleepAnalysis = HKCategoryType(.sleepAnalysis)
private let dietaryEnergy = HKQuantityType(.dietaryEnergyConsumed)
private let dietaryProtein = HKQuantityType(.dietaryProtein)
private let dietaryCarbs = HKQuantityType(.dietaryCarbohydrates)
private let dietaryFat = HKQuantityType(.dietaryFatTotal)
private let mindfulSession = HKCategoryType(.mindfulSession)
private let activeEnergy = HKQuantityType(.activeEnergyBurned)
private let heartRate = HKQuantityType(.heartRate)

private let strengthTraining: Set<HKWorkoutActivityType> = [.traditionalStrengthTraining, .functionalStrengthTraining, .coreTraining]
private let cardioTraining: Set<HKWorkoutActivityType> = [
  .running, .cycling, .swimming, .rowing, .elliptical, .stairClimbing, .stairs, .hiking, .jumpRope,
  .highIntensityIntervalTraining, .mixedCardio, .soccer, .basketball, .tennis, .boxing, .kickboxing,
  .volleyball, .handball, .squash, .badminton, .racquetball, .martialArts, .cardioDance, .crossTraining,
]
private let stretchTraining: Set<HKWorkoutActivityType> = [.flexibility, .yoga, .pilates, .cooldown]

/// How far back the newest steps and daylight are looked for, in milliseconds.
private let twoWeeks = 14.0 * 24 * 60 * 60 * 1000

private var readTypes: Set<HKObjectType> {
  // Active calories and heart rate are only read inside a workout.
  var types: Set<HKObjectType> = [
    bodyMass, bodyFat, stepCount, dietaryWater, sleepAnalysis, mindfulSession, activeEnergy, heartRate, HKObjectType.workoutType(),
  ]
  if #available(iOS 17.0, *) { types.insert(HKQuantityType(.timeInDaylight)) }
  return types
}

private var writeTypes: Set<HKSampleType> {
  var types: Set<HKSampleType> = [dietaryEnergy, dietaryProtein, dietaryCarbs, dietaryFat, dietaryWater, bodyMass, HKObjectType.workoutType()]
  if #available(iOS 18.0, *) { types.insert(HKSampleType.stateOfMindType()) }
  return types
}

/// Times cross to JavaScript as milliseconds since 1970, like Date.now().
private func date(_ milliseconds: Double) -> Date {
  Date(timeIntervalSince1970: milliseconds / 1000)
}

private func milliseconds(_ date: Date) -> Double {
  (date.timeIntervalSince1970 * 1000).rounded()
}

/// What the app saves carries an identifier of its own (one per day and kind), so saving again
/// replaces the earlier version instead of adding to it.
private func metadata(_ id: String) -> [String: Any] {
  [
    HKMetadataKeySyncIdentifier: id,
    HKMetadataKeySyncVersion: Int(Date().timeIntervalSince1970 * 1000),
  ]
}

public class AlterHealthModule: Module {
  private let store = HKHealthStore()
  private var watching: HKObserverQuery?

  public func definition() -> ModuleDefinition {
    Name("AlterHealth")

    Events("onWorkout")

    // Says when a workout comes into Health while the app is open: one you just ended on the watch.
    OnStartObserving {
      self.watchWorkouts()
    }

    OnStopObserving {
      if let query = self.watching { self.store.stop(query) }
      self.watching = nil
    }

    Function("isAvailable") { () -> Bool in
      HKHealthStore.isHealthDataAvailable()
    }

    // Health never says whether reading was allowed, only that the question was answered.
    AsyncFunction("requestAuthorization") { () async throws -> Bool in
      try await self.store.requestAuthorization(toShare: writeTypes, read: readTypes)
      return true
    }

    // True when an update of the app reads or saves something it has never asked about.
    AsyncFunction("needsAsking") { () async throws -> Bool in
      try await withCheckedThrowingContinuation { (done: CheckedContinuation<Bool, Error>) in
        self.store.getRequestStatusForAuthorization(toShare: writeTypes, read: readTypes) { status, error in
          if let error { done.resume(throwing: error) } else { done.resume(returning: status == .shouldRequest) }
        }
      }
    }

    // What you don't let the app save. About saving Health does say it.
    Function("savesDenied") { () -> [String] in
      var kinds: [(String, HKSampleType)] = [
        ("food", dietaryEnergy), ("water", dietaryWater), ("weight", bodyMass), ("workout", HKObjectType.workoutType()),
      ]
      if #available(iOS 18.0, *) { kinds.append(("mood", HKSampleType.stateOfMindType())) }
      return kinds.filter { self.store.authorizationStatus(for: $0.1) == .sharingDenied }.map { $0.0 }
    }

    // Weigh-ins from other apps and scales, oldest first.
    AsyncFunction("readWeights") { (from: Double, to: Double) async throws -> [[String: Double]] in
      let samples = try await HKSampleQueryDescriptor(
        predicates: [.quantitySample(type: bodyMass, predicate: self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      return samples.filter { !self.isOurs($0) }.map { sample in
        [
          "at": milliseconds(sample.startDate),
          "kg": sample.quantity.doubleValue(for: .gramUnit(with: .kilo)),
        ]
      }
    }

    // Body fat from a scan or a scale, in percent, oldest first.
    AsyncFunction("readBodyFat") { (from: Double, to: Double) async throws -> [[String: Double]] in
      let samples = try await HKSampleQueryDescriptor(
        predicates: [.quantitySample(type: bodyFat, predicate: self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      return samples.map { sample in
        [
          "at": milliseconds(sample.startDate),
          "pct": sample.quantity.doubleValue(for: .percent()) * 100,
        ]
      }
    }

    // Every stretch asleep or in bed; the app works out the nights. "zone" is where it was slept, in minutes from UTC.
    AsyncFunction("readSleep") { (from: Double, to: Double) async throws -> [[String: Double]] in
      let samples = try await HKSampleQueryDescriptor(
        predicates: [.categorySample(type: sleepAnalysis, predicate: self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      let asleep = Set(HKCategoryValueSleepAnalysis.allAsleepValues.map { $0.rawValue })
      let inBed = HKCategoryValueSleepAnalysis.inBed.rawValue
      return samples.filter { asleep.contains($0.value) || $0.value == inBed }.map { sample -> [String: Double] in
        var stretch: [String: Double] = [
          "start": milliseconds(sample.startDate),
          "end": milliseconds(sample.endDate),
          "asleep": asleep.contains(sample.value) ? 1 : 0,
        ]
        if let name = sample.metadata?[HKMetadataKeyTimeZone] as? String, let zone = TimeZone(identifier: name) {
          stretch["zone"] = Double(zone.secondsFromGMT(for: sample.endDate)) / 60
        }
        return stretch
      }
    }

    // Health adds up the iPhone and the watch without counting a step twice. "at" is when the newest ones came in.
    AsyncFunction("readSteps") { (from: Double, to: Double) async throws -> [String: Double] in
      let total = try await self.total(stepCount, .count(), from, to)
      let at = try await self.newest(stepCount, from - twoWeeks, to)
      return ["total": total, "at": at]
    }

    // Water logged anywhere but in this app, in millilitres, oldest first.
    AsyncFunction("readWater") { (from: Double, to: Double) async throws -> [[String: Double]] in
      let samples = try await HKSampleQueryDescriptor(
        predicates: [.quantitySample(type: dietaryWater, predicate: self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      return samples.filter { !self.isOurs($0) }.map { sample -> [String: Double] in
        [
          "at": milliseconds(sample.startDate),
          "ml": sample.quantity.doubleValue(for: .literUnit(with: .milli)),
        ]
      }
    }

    // Workouts from the watch and other apps, oldest first; this app's own don't count. "minutes" leaves out the pauses,
    // "type" is Apple's number for the activity (named in healthExercise.js), and "kcal" and "bpm" are 0 when they
    // weren't measured or may not be read. The workout's own total is older than statistics, and comes with it even when
    // Active Energy isn't allowed.
    AsyncFunction("readWorkouts") { (from: Double, to: Double) async throws -> [[String: Double]] in
      let workouts = try await HKSampleQueryDescriptor(
        predicates: [.workout(self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      return workouts.filter { !self.isOurs($0) }.map { workout -> [String: Double] in
        let type = workout.workoutActivityType
        return [
          "start": milliseconds(workout.startDate),
          "end": milliseconds(workout.endDate),
          "minutes": workout.duration / 60,
          "type": Double(type.rawValue),
          "strength": strengthTraining.contains(type) ? 1 : 0,
          "cardio": cardioTraining.contains(type) ? 1 : 0,
          "stretch": stretchTraining.contains(type) ? 1 : 0,
          "kcal": (workout.statistics(for: activeEnergy)?.sumQuantity() ?? workout.totalEnergyBurned)?.doubleValue(for: .kilocalorie()) ?? 0,
          "bpm": workout.statistics(for: heartRate)?.averageQuantity()?.doubleValue(for: .count().unitDivided(by: .minute())) ?? 0,
        ]
      }
    }

    // Meditation and breathing.
    AsyncFunction("readMindful") { (from: Double, to: Double) async throws -> [[String: Double]] in
      let samples = try await HKSampleQueryDescriptor(
        predicates: [.categorySample(type: mindfulSession, predicate: self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      return samples.map { sample -> [String: Double] in
        ["start": milliseconds(sample.startDate), "end": milliseconds(sample.endDate)]
      }
    }

    // Minutes in daylight, which only an Apple Watch measures.
    AsyncFunction("readDaylight") { (from: Double, to: Double) async throws -> [String: Double] in
      guard #available(iOS 17.0, *) else { return ["total": 0, "at": 0] }
      let daylight = HKQuantityType(.timeInDaylight)
      let total = try await self.total(daylight, .minute(), from, to)
      let at = try await self.newest(daylight, from - twoWeeks, to)
      return ["total": total, "at": at]
    }

    // A day's food as one total per nutrient; a zero takes away what was saved before.
    // Like the others below, false means you haven't allowed it in Health.
    AsyncFunction("saveFood") {
      (day: String, from: Double, to: Double, kcal: Double, protein: Double, carbs: Double, fat: Double) async throws -> Bool in
      let nutrients: [(String, HKQuantityType, HKUnit, Double)] = [
        ("kcal", dietaryEnergy, .kilocalorie(), kcal),
        ("protein", dietaryProtein, .gram(), protein),
        ("carbs", dietaryCarbs, .gram(), carbs),
        ("fat", dietaryFat, .gram(), fat),
      ]
      let allowed = nutrients.filter { self.canSave($0.1) }
      if allowed.isEmpty { return false }
      var samples: [HKObject] = []
      for (name, type, unit, value) in allowed {
        let id = "alter.food.\(day).\(name)"
        if value > 0 {
          samples.append(
            HKQuantitySample(
              type: type, quantity: HKQuantity(unit: unit, doubleValue: value),
              start: date(from), end: date(to), metadata: metadata(id)))
        } else {
          try await self.remove(type, id)
        }
      }
      if !samples.isEmpty { try await self.store.save(samples) }
      return true
    }

    // The water logged in the app on a day, as one sample; 0 ml takes it away.
    AsyncFunction("saveWater") { (day: String, at: Double, ml: Double) async throws -> Bool in
      if !self.canSave(dietaryWater) { return false }
      let id = "alter.water.\(day)"
      if ml <= 0 {
        try await self.remove(dietaryWater, id)
        return true
      }
      let sample = HKQuantitySample(
        type: dietaryWater, quantity: HKQuantity(unit: .literUnit(with: .milli), doubleValue: ml),
        start: date(at), end: date(at), metadata: metadata(id))
      try await self.store.save(sample)
      return true
    }

    // A weigh-in typed in the app; 0 kg takes it away.
    AsyncFunction("saveWeight") { (day: String, at: Double, kg: Double) async throws -> Bool in
      if !self.canSave(bodyMass) { return false }
      let id = "alter.weight.\(day)"
      if kg <= 0 {
        try await self.remove(bodyMass, id)
        return true
      }
      let sample = HKQuantitySample(
        type: bodyMass, quantity: HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: kg),
        start: date(at), end: date(at), metadata: metadata(id))
      try await self.store.save(sample)
      return true
    }

    // A finished workout. Left out when the watch or another app recorded most of that time already.
    AsyncFunction("saveWorkout") { (day: String, from: Double, to: Double, name: String) async throws -> Bool in
      let type = HKObjectType.workoutType()
      if !self.canSave(type) { return false }
      let id = "alter.workout.\(day)"
      try await self.remove(type, id)
      let others = try await HKSampleQueryDescriptor(
        predicates: [.workout(HKQuery.predicateForSamples(withStart: date(from), end: date(to)))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      let recorded = others.contains { other -> Bool in
        let shared = min(milliseconds(other.endDate), to) - max(milliseconds(other.startDate), from)
        return !self.isOurs(other) && shared > (to - from) / 2
      }
      if recorded { return true }

      let configuration = HKWorkoutConfiguration()
      configuration.activityType = .traditionalStrengthTraining
      configuration.locationType = .indoor
      let builder = HKWorkoutBuilder(healthStore: self.store, configuration: configuration, device: HKDevice.local())
      var details = metadata(id)
      details[HKMetadataKeyWorkoutBrandName] = name
      try await builder.beginCollection(at: date(from))
      try await builder.addMetadata(details)
      try await builder.endCollection(at: date(to))
      _ = try await builder.finishWorkout()
      return true
    }

    AsyncFunction("deleteWorkout") { (day: String) async throws -> Bool in
      let type = HKObjectType.workoutType()
      if !self.canSave(type) { return false }
      try await self.remove(type, "alter.workout.\(day)")
      return true
    }

    // The day's mood from the review, from -1 (very low) to 1 (great). Health has moods since iOS 18.
    AsyncFunction("saveMood") { (day: String, at: Double, valence: Double) async throws -> Bool in
      guard #available(iOS 18.0, *), self.canSave(HKSampleType.stateOfMindType()) else { return false }
      let sample = HKStateOfMind(
        date: date(at), kind: .dailyMood, valence: valence, labels: [], associations: [],
        metadata: metadata("alter.mood.\(day)"))
      try await self.store.save(sample)
      return true
    }

    AsyncFunction("deleteMood") { (day: String) async throws -> Bool in
      guard #available(iOS 18.0, *), self.canSave(HKSampleType.stateOfMindType()) else { return false }
      try await self.remove(HKSampleType.stateOfMindType(), "alter.mood.\(day)")
      return true
    }
  }

  private func watchWorkouts() {
    guard watching == nil, HKHealthStore.isHealthDataAvailable() else { return }
    // It also calls once at the start, which only means reading again.
    let query = HKObserverQuery(sampleType: HKObjectType.workoutType(), predicate: nil) { [weak self] _, done, error in
      if error == nil { self?.sendEvent("onWorkout") }
      done()
    }
    watching = query
    store.execute(query)
  }

  private func between(_ from: Double, _ to: Double) -> NSPredicate {
    HKQuery.predicateForSamples(withStart: date(from), end: date(to))
  }

  private func total(_ type: HKQuantityType, _ unit: HKUnit, _ from: Double, _ to: Double) async throws -> Double {
    do {
      let result = try await HKStatisticsQueryDescriptor(
        predicate: .quantitySample(type: type, predicate: between(from, to)),
        options: .cumulativeSum
      ).result(for: store)
      return result?.sumQuantity()?.doubleValue(for: unit) ?? 0
    } catch let error as HKError where error.code == .errorNoData {
      return 0
    }
  }

  /// When the newest sample of a kind ended, or 0 without any.
  private func newest(_ type: HKQuantityType, _ from: Double, _ to: Double) async throws -> Double {
    let samples = try await HKSampleQueryDescriptor(
      predicates: [.quantitySample(type: type, predicate: between(from, to))],
      sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)],
      limit: 1
    ).result(for: store)
    return samples.first.map { milliseconds($0.endDate) } ?? 0
  }

  private func canSave(_ type: HKSampleType) -> Bool {
    store.authorizationStatus(for: type) == .sharingAuthorized
  }

  private func isOurs(_ sample: HKSample) -> Bool {
    sample.sourceRevision.source.bundleIdentifier == HKSource.default().bundleIdentifier
  }

  /// Only ever takes away what this app saved: Health doesn't let it touch anything else.
  private func remove(_ type: HKSampleType, _ id: String) async throws {
    let mine = NSCompoundPredicate(andPredicateWithSubpredicates: [
      HKQuery.predicateForObjects(from: HKSource.default()),
      HKQuery.predicateForObjects(withMetadataKey: HKMetadataKeySyncIdentifier, allowedValues: [id]),
    ])
    let found = try await withCheckedThrowingContinuation { (done: CheckedContinuation<[HKSample], Error>) in
      let query = HKSampleQuery(sampleType: type, predicate: mine, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, error in
        if let error { done.resume(throwing: error) } else { done.resume(returning: samples ?? []) }
      }
      store.execute(query)
    }
    if !found.isEmpty { try await store.delete(found) }
  }
}
