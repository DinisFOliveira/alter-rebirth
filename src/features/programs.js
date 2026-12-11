/**
 * Training programs you can pick in Train → Workout. Each one is a list of workouts done in a
 * rotation, with sessions a week, level and the equipment it needs. Picking one copies it into
 * your own programs (state.training.programs), where you can change anything.
 *
 * Every exercise is [name, sets] or [name, sets, low reps, high reps]; the reps default to the
 * exercise's own range (exercises.js).
 */

export const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
export const PLACES = { gym: 'Gym', dumbbells: 'Dumbbells', none: 'No equipment' };

const P = (key, name, perWeek, level, place, blurb, days) => ({ key, name, perWeek, level, place, blurb, days });
const D = (name, ex) => ({ name, ex });

export const PROGRAMS = [
  P('fb2', 'Full body · 2 days', 2, 'beginner', 'gym', 'Two full workouts a week. The least time for real progress: good for busy weeks or a first program.', [
    D('Full body A', [['Squat', 3], ['Bench press', 3], ['Lat pulldown', 3], ['Romanian deadlift', 3], ['Lateral raise', 3], ['Biceps curl', 2], ['Triceps pushdown', 2]]),
    D('Full body B', [['Leg press', 3], ['Overhead press', 3], ['Seated cable row', 3], ['Hip thrust', 3], ['Incline dumbbell press', 3], ['Leg curl', 2], ['Cable crunch', 2]]),
  ]),
  P('fb3', 'Full body · 3 days', 3, 'beginner', 'gym', 'Every muscle three times a week, with a day off between workouts. The classic way to start.', [
    D('Full body A', [['Squat', 3], ['Bench press', 3], ['Barbell row', 3], ['Leg curl', 3], ['Lateral raise', 3], ['Triceps pushdown', 2], ['Cable crunch', 2]]),
    D('Full body B', [['Romanian deadlift', 3], ['Overhead press', 3], ['Lat pulldown', 3], ['Leg press', 3], ['Chest fly', 2], ['Biceps curl', 3], ['Calf raise', 3]]),
    D('Full body C', [['Bulgarian split squat', 3], ['Incline dumbbell press', 3], ['Seated cable row', 3], ['Hip thrust', 3], ['Lateral raise', 3], ['Hammer curl', 2], ['Hanging leg raise', 2]]),
  ]),
  P('ul4', 'Upper / lower · 4 days', 4, 'intermediate', 'gym', 'Upper body, lower body, rest, repeat. Each muscle twice a week with room to recover.', [
    D('Upper A', [['Bench press', 4], ['Barbell row', 4], ['Overhead press', 3], ['Lat pulldown', 3], ['Lateral raise', 3], ['Biceps curl', 3], ['Triceps pushdown', 3]]),
    D('Lower A', [['Squat', 4], ['Romanian deadlift', 4], ['Leg press', 3], ['Leg curl', 3], ['Calf raise', 4], ['Cable crunch', 3]]),
    D('Upper B', [['Incline dumbbell press', 3], ['Pull-up', 3], ['Seated cable row', 3], ['Dumbbell shoulder press', 3], ['Chest fly', 3], ['Lateral raise', 3], ['Hammer curl', 3], ['Overhead triceps extension', 3]]),
    D('Lower B', [['Leg press', 3], ['Hip thrust', 3], ['Bulgarian split squat', 3], ['Leg extension', 3], ['Leg curl', 3], ['Calf raise', 4], ['Hanging leg raise', 3]]),
  ]),
  P('ppl3', 'Push / pull / legs · 3 days', 3, 'beginner', 'gym', 'Pushing muscles, pulling muscles, then legs: each once a week, in longer workouts.', [
    D('Push', [['Bench press', 4], ['Overhead press', 3], ['Incline dumbbell press', 3], ['Lateral raise', 4], ['Triceps pushdown', 3], ['Overhead triceps extension', 2]]),
    D('Pull', [['Lat pulldown', 4], ['Barbell row', 3], ['Seated cable row', 3], ['Face pull', 3], ['Biceps curl', 3], ['Hammer curl', 2]]),
    D('Legs', [['Squat', 4], ['Romanian deadlift', 3], ['Leg press', 3], ['Leg curl', 3], ['Calf raise', 4], ['Hanging leg raise', 3]]),
  ]),
  P('ulppl5', 'Upper / lower + PPL · 5 days', 5, 'intermediate', 'gym', 'Upper and lower early in the week, push, pull and legs after. Each muscle twice a week in five workouts.', [
    D('Upper', [['Bench press', 3, 5, 8], ['Barbell row', 3, 6, 10], ['Overhead press', 3], ['Pull-up', 3], ['Biceps curl', 2], ['Triceps pushdown', 2]]),
    D('Lower', [['Squat', 3], ['Romanian deadlift', 3], ['Leg press', 3], ['Leg curl', 3], ['Calf raise', 3]]),
    D('Push', [['Incline dumbbell press', 3], ['Machine chest press', 3], ['Dumbbell shoulder press', 3], ['Lateral raise', 4], ['Overhead triceps extension', 3]]),
    D('Pull', [['Lat pulldown', 3], ['Chest-supported row', 3], ['Seated cable row', 3], ['Rear delt fly', 3], ['Incline dumbbell curl', 3], ['Hammer curl', 2]]),
    D('Legs', [['Hack squat', 3], ['Hip thrust', 3], ['Bulgarian split squat', 3], ['Seated leg curl', 3], ['Leg extension', 3], ['Seated calf raise', 3], ['Cable crunch', 3]]),
  ]),
  P('ppl6', 'Push / pull / legs · 6 days', 6, 'advanced', 'gym', 'Push, pull, legs twice a week. A lot of training: for people who love the gym and recover well.', [
    D('Push A', [['Bench press', 4], ['Overhead press', 3], ['Incline dumbbell press', 3], ['Lateral raise', 4], ['Triceps pushdown', 3], ['Overhead triceps extension', 3]]),
    D('Pull A', [['Barbell row', 4], ['Pull-up', 3], ['Lat pulldown', 3], ['Face pull', 3], ['Biceps curl', 3], ['Hammer curl', 3]]),
    D('Legs A', [['Squat', 4], ['Romanian deadlift', 3], ['Leg press', 3], ['Leg curl', 3], ['Calf raise', 4], ['Hanging leg raise', 3]]),
    D('Push B', [['Incline bench press', 4], ['Dumbbell shoulder press', 3], ['Pec deck', 3], ['Cable lateral raise', 4], ['Skull crusher', 3], ['Dips', 2]]),
    D('Pull B', [['Chin-up', 4], ['Chest-supported row', 3], ['Seated cable row', 3], ['Reverse pec deck', 3], ['Incline dumbbell curl', 3], ['Cable curl', 2]]),
    D('Legs B', [['Deadlift', 3], ['Hack squat', 3], ['Bulgarian split squat', 3], ['Seated leg curl', 3], ['Seated calf raise', 4], ['Cable crunch', 3]]),
  ]),
  P('cba6', 'Chest & back / shoulders & arms / legs · 6 days', 6, 'advanced', 'gym', 'Chest with back, shoulders with arms, then legs, twice a week. Big pumps, a lot of volume.', [
    D('Chest & back A', [['Bench press', 4], ['Pull-up', 4], ['Incline dumbbell press', 3], ['Barbell row', 3], ['Chest fly', 3], ['Straight-arm pulldown', 2]]),
    D('Shoulders & arms A', [['Overhead press', 4], ['Lateral raise', 4], ['Barbell curl', 3], ['Skull crusher', 3], ['Hammer curl', 3], ['Triceps pushdown', 3]]),
    D('Legs A', [['Squat', 4], ['Romanian deadlift', 3], ['Leg press', 3], ['Leg curl', 3], ['Calf raise', 4], ['Hanging leg raise', 3]]),
    D('Chest & back B', [['Incline bench press', 4], ['Chest-supported row', 4], ['Machine chest press', 3], ['Lat pulldown', 3], ['Pec deck', 3], ['Seated cable row', 2]]),
    D('Shoulders & arms B', [['Arnold press', 3], ['Cable lateral raise', 4], ['Rear delt fly', 3], ['Incline dumbbell curl', 3], ['Overhead triceps extension', 3], ['Cable curl', 2]]),
    D('Legs B', [['Deadlift', 3], ['Hack squat', 3], ['Walking lunge', 3], ['Seated leg curl', 3], ['Seated calf raise', 4], ['Cable crunch', 3]]),
  ]),
  P('bro5', 'Body-part split · 5 days', 5, 'intermediate', 'gym', 'One muscle group a day, worked hard: chest, back, legs, shoulders, arms.', [
    D('Chest', [['Bench press', 4], ['Incline dumbbell press', 4], ['Machine chest press', 3], ['Chest fly', 3], ['Dips', 3]]),
    D('Back', [['Deadlift', 3], ['Pull-up', 4], ['Barbell row', 3], ['Seated cable row', 3], ['Straight-arm pulldown', 3]]),
    D('Legs', [['Squat', 4], ['Leg press', 3], ['Romanian deadlift', 3], ['Leg extension', 3], ['Leg curl', 3], ['Calf raise', 4]]),
    D('Shoulders', [['Overhead press', 4], ['Lateral raise', 4], ['Cable lateral raise', 3], ['Rear delt fly', 3], ['Shrug', 3], ['Hanging leg raise', 3]]),
    D('Arms', [['Barbell curl', 3], ['Close-grip bench press', 3], ['Incline dumbbell curl', 3], ['Overhead triceps extension', 3], ['Hammer curl', 3], ['Triceps pushdown', 3]]),
  ]),
  P('str3', 'Strength 5×5 · 3 days', 3, 'beginner', 'gym', 'A few big barbell lifts, 5 sets of 5, a little heavier each time. Two workouts, A and B, in turn.', [
    D('Strength A', [['Squat', 5, 5, 5], ['Bench press', 5, 5, 5], ['Barbell row', 5, 5, 5], ['Plank', 2]]),
    D('Strength B', [['Squat', 5, 5, 5], ['Overhead press', 5, 5, 5], ['Deadlift', 1, 5, 5], ['Chin-up', 3]]),
  ]),
  P('pb4', 'Powerbuilding · 4 days', 4, 'intermediate', 'gym', 'Heavy squat, bench and deadlift for strength, then muscle-building work after each.', [
    D('Squat day', [['Squat', 4, 3, 5], ['Romanian deadlift', 3], ['Leg press', 3], ['Leg curl', 3], ['Calf raise', 3]]),
    D('Bench day', [['Bench press', 4, 3, 5], ['Barbell row', 3], ['Incline dumbbell press', 3], ['Lat pulldown', 3], ['Triceps pushdown', 3]]),
    D('Deadlift day', [['Deadlift', 3, 2, 4], ['Front squat', 3], ['Hip thrust', 3], ['Seated leg curl', 3], ['Hanging leg raise', 3]]),
    D('Upper volume', [['Overhead press', 4], ['Pull-up', 4], ['Dumbbell bench press', 3], ['Lateral raise', 4], ['Biceps curl', 3], ['Overhead triceps extension', 3]]),
  ]),
  P('lower4', 'Lower-body focus · 4 days', 4, 'intermediate', 'gym', 'Two leg and glute days and two lighter upper-body days: for building glutes and legs first.', [
    D('Glutes & hamstrings', [['Hip thrust', 4], ['Romanian deadlift', 3], ['Bulgarian split squat', 3], ['Seated leg curl', 3], ['Hip abduction', 3], ['Cable kickback', 2]]),
    D('Upper', [['Lat pulldown', 3], ['Dumbbell shoulder press', 3], ['Seated cable row', 3], ['Incline dumbbell press', 3], ['Lateral raise', 3], ['Triceps pushdown', 2]]),
    D('Quads & glutes', [['Squat', 4], ['Leg press', 3], ['Walking lunge', 3], ['Leg extension', 3], ['Glute bridge', 3], ['Calf raise', 3]]),
    D('Upper & core', [['Chest-supported row', 3], ['Machine chest press', 3], ['Face pull', 3], ['Biceps curl', 3], ['Cable crunch', 3], ['Pallof press', 2]]),
  ]),
  P('db3', 'Dumbbells at home · 3 days', 3, 'beginner', 'dumbbells', 'Only a pair of dumbbells (and a bench or a sturdy chair). Full body three times a week.', [
    D('Dumbbells A', [['Goblet squat', 3], ['Dumbbell bench press', 3], ['Dumbbell row', 3], ['Dumbbell Romanian deadlift', 3], ['Lateral raise', 3], ['Biceps curl', 2]]),
    D('Dumbbells B', [['Bulgarian split squat', 3], ['Dumbbell shoulder press', 3], ['Dumbbell row', 3], ['Glute bridge', 3], ['Dumbbell fly', 2], ['Overhead triceps extension', 2]]),
    D('Dumbbells C', [['Walking lunge', 3], ['Incline dumbbell press', 3], ['Single-leg Romanian deadlift', 3], ['Rear delt fly', 3], ['Hammer curl', 2], ['Dead bug', 2]]),
  ]),
  P('bw3', 'No equipment · 3 days', 3, 'beginner', 'none', 'Bodyweight only, anywhere. A table or a door frame bar for rows and pull-ups helps.', [
    D('Bodyweight A', [['Push-up', 3], ['Inverted row', 3], ['Bodyweight squat', 3], ['Glute bridge', 3], ['Pike push-up', 3], ['Plank', 3]]),
    D('Bodyweight B', [['Diamond push-up', 3], ['Pull-up', 3], ['Lunge', 3], ['Single-leg calf raise', 3], ['Bench dip', 3], ['Dead bug', 3]]),
    D('Bodyweight C', [['Push-up', 3], ['Inverted row', 3], ['Bulgarian split squat', 3, 10, 20], ['Nordic curl', 2], ['Pike push-up', 3], ['Side plank', 2]]),
  ]),
];

export const libraryProgram = (key) => PROGRAMS.find((p) => p.key === key);

/** The library program for an imported plan's split and days a week. */
export function programForSplit(split, daysPerWeek) {
  const d = daysPerWeek ?? null;
  if (split === 'ppl') return d != null && d <= 3 ? 'ppl3' : d === 5 ? 'ulppl5' : 'ppl6';
  if (split === 'full-body') return d != null && d <= 2 ? 'fb2' : 'fb3';
  if (split === 'upper-lower') return d === 5 ? 'ulppl5' : 'ul4';
  if (d == null) return 'ul4';
  return d <= 2 ? 'fb2' : d === 3 ? 'fb3' : d === 4 ? 'ul4' : d === 5 ? 'ulppl5' : 'ppl6';
}
