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

private let strengthTraining: Set<HKWorkoutActivityType> = [.traditionalStrengthTraining, .functionalStrengthTraining, .coreTraining]
private let cardioTraining: Set<HKWorkoutActivityType> = [
  .running, .cycling, .swimming, .rowing, .elliptical, .stairClimbing, .stairs, .hiking, .jumpRope,
  .highIntensityIntervalTraining, .mixedCardio, .soccer, .basketball, .tennis, .boxing, .kickboxing,
]

private var readTypes: Set<HKObjectType> {
  var types: Set<HKObjectType> = [bodyMass, bodyFat, stepCount, dietaryWater, sleepAnalysis, mindfulSession, HKObjectType.workoutType()]
  if #available(iOS 17.0, *) { types.insert(HKQuantityType(.timeInDaylight)) }
  return types
}

private var writeTypes: Set<HKSampleType> {
  var types: Set<HKSampleType> = [dietaryEnergy, dietaryProtein, dietaryCarbs, dietaryFat, bodyMass, HKObjectType.workoutType()]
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

  public func definition() -> ModuleDefinition {
    Name("AlterHealth")

    Function("isAvailable") { () -> Bool in
      HKHealthStore.isHealthDataAvailable()
    }

    // Health never says whether reading was allowed, only that the question was answered.
    AsyncFunction("requestAuthorization") { () async throws -> Bool in
      try await self.store.requestAuthorization(toShare: writeTypes, read: readTypes)
      return true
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

    // Every stretch asleep or in bed; the app works out the nights.
    AsyncFunction("readSleep") { (from: Double, to: Double) async throws -> [[String: Double]] in
      let samples = try await HKSampleQueryDescriptor(
        predicates: [.categorySample(type: sleepAnalysis, predicate: self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      let asleep = Set(HKCategoryValueSleepAnalysis.allAsleepValues.map { $0.rawValue })
      let inBed = HKCategoryValueSleepAnalysis.inBed.rawValue
      return samples.filter { asleep.contains($0.value) || $0.value == inBed }.map { sample in
        [
          "start": milliseconds(sample.startDate),
          "end": milliseconds(sample.endDate),
          "asleep": asleep.contains(sample.value) ? 1 : 0,
        ]
      }
    }

    // Health adds up the iPhone and the watch without counting a step twice.
    AsyncFunction("readSteps") { (from: Double, to: Double) async throws -> Double in
      try await self.total(stepCount, .count(), from, to)
    }

    // Water drunk, in millilitres.
    AsyncFunction("readWater") { (from: Double, to: Double) async throws -> Double in
      try await self.total(dietaryWater, .literUnit(with: .milli), from, to)
    }

    // Minutes trained according to the watch or other apps; this app's own workouts don't count.
    AsyncFunction("readWorkouts") { (from: Double, to: Double) async throws -> [String: Double] in
      let workouts = try await HKSampleQueryDescriptor(
        predicates: [.workout(self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      var strength = 0.0
      var cardio = 0.0
      for workout in workouts where !self.isOurs(workout) {
        if strengthTraining.contains(workout.workoutActivityType) { strength += workout.duration / 60 }
        if cardioTraining.contains(workout.workoutActivityType) { cardio += workout.duration / 60 }
      }
      return ["strength": strength, "cardio": cardio]
    }

    // Minutes of meditation and breathing.
    AsyncFunction("readMindful") { (from: Double, to: Double) async throws -> Double in
      let samples = try await HKSampleQueryDescriptor(
        predicates: [.categorySample(type: mindfulSession, predicate: self.between(from, to))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      return samples.reduce(0) { $0 + $1.endDate.timeIntervalSince($1.startDate) } / 60
    }

    // Minutes in daylight, which only an Apple Watch measures.
    AsyncFunction("readDaylight") { (from: Double, to: Double) async throws -> Double in
      guard #available(iOS 17.0, *) else { return 0 }
      return try await self.total(HKQuantityType(.timeInDaylight), .minute(), from, to)
    }

    // A day's food as one total per nutrient; a zero takes away what was saved before.
    // Like the other two below, false means you haven't allowed it in Health.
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

    // A finished workout. Left out when another app (or the watch) recorded one at the same time.
    AsyncFunction("saveWorkout") { (day: String, from: Double, to: Double, name: String) async throws -> Bool in
      let type = HKObjectType.workoutType()
      if !self.canSave(type) { return false }
      let id = "alter.workout.\(day)"
      try await self.remove(type, id)
      let others = try await HKSampleQueryDescriptor(
        predicates: [.workout(HKQuery.predicateForSamples(withStart: date(from), end: date(to)))],
        sortDescriptors: [SortDescriptor(\.startDate, order: .forward)]
      ).result(for: self.store)
      if others.contains(where: { !self.isOurs($0) }) { return true }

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
