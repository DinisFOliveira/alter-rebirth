import HealthKit

// Apple's number for each activity, the way src/features/healthExercise.js names them.
let known: [(UInt, HKWorkoutActivityType)] = [
  (1, .americanFootball), (2, .archery), (3, .australianFootball), (4, .badminton),
  (5, .baseball), (6, .basketball), (7, .bowling), (8, .boxing),
  (9, .climbing), (10, .cricket), (11, .crossTraining), (12, .curling),
  (13, .cycling), (14, .dance), (16, .elliptical), (17, .equestrianSports),
  (18, .fencing), (19, .fishing), (20, .functionalStrengthTraining), (21, .golf),
  (22, .gymnastics), (23, .handball), (24, .hiking), (25, .hockey),
  (26, .hunting), (27, .lacrosse), (28, .martialArts), (31, .paddleSports),
  (34, .racquetball), (35, .rowing), (36, .rugby), (37, .running),
  (38, .sailing), (39, .skatingSports), (40, .snowSports), (41, .soccer),
  (42, .softball), (43, .squash), (44, .stairClimbing), (45, .surfingSports),
  (46, .swimming), (47, .tableTennis), (48, .tennis), (49, .trackAndField),
  (50, .traditionalStrengthTraining), (51, .volleyball), (52, .walking), (53, .waterFitness),
  (54, .waterPolo), (55, .waterSports), (56, .wrestling), (57, .yoga),
  (58, .barre), (59, .coreTraining), (60, .crossCountrySkiing), (61, .downhillSkiing),
  (62, .flexibility), (63, .highIntensityIntervalTraining), (64, .jumpRope), (65, .kickboxing),
  (66, .pilates), (67, .snowboarding), (68, .stairs), (69, .stepTraining),
  (72, .taiChi), (73, .mixedCardio), (74, .handCycling), (75, .discSports),
  (76, .fitnessGaming), (77, .cardioDance), (78, .socialDance), (79, .pickleball),
  (80, .cooldown),
]
let wrong = known.filter { $0.1.rawValue != $0.0 }
for (number, type) in wrong { print("FAIL \(number) is really \(type.rawValue)") }
print(wrong.isEmpty ? "activity numbers: all \(known.count) good" : "activity numbers: \(wrong.count) wrong")
exit(wrong.isEmpty ? 0 : 1)
