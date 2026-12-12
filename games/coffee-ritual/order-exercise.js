export const EXERCISE_SECONDS = 20;

const templates = [
  { multiple: false, correct: [0] },
  { multiple: true, correct: [0, 2] }
];

export function createOrderExercise(number) {
  const { multiple, correct } = templates[number % templates.length];
  return {
    multiple,
    options: Array.from({length: 3}, (_, index) =>
      `Вариант ${index + 1} · ${correct.includes(index) ? 'правильный' : 'неправильный'}`),
    correct,
    selected: [],
    remaining: EXERCISE_SECONDS,
    incorrect: false
  };
}

export function selectExerciseOption(exercise, index) {
  if (!Number.isInteger(index) || index < 0 || index >= exercise.options.length) return false;
  const selected = exercise.selected;
  if (!exercise.multiple) exercise.selected = [index];
  else if (selected.includes(index)) exercise.selected = selected.filter(value => value !== index);
  else exercise.selected = [...selected, index];
  exercise.incorrect = false;
  return true;
}

export function isExerciseCorrect(exercise) {
  return exercise.selected.length === exercise.correct.length &&
    exercise.correct.every(index => exercise.selected.includes(index));
}
