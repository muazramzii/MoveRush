const ms = {
  /** Read out for the row of steps. */
  label: 'Langkah penyediaan',
  steps: ['Sediakan ruang', 'Semak posisi', 'Uji gerakan'],
  distance: '2 hingga 3 meter',
  space: [
    'Kosongkan satu meter di kiri dan kanan anda.',
    'Letakkan kamera dekat skrin, setinggi pinggang.',
    'Pastikan cahaya datang dari hadapan anda.'
  ],
  care: 'Pakai kasut yang tidak licin. Berhenti jika anda rasa sakit atau pening.',
  open: 'Buka kamera',
  practise: 'Uji gerakan',
  /** Read out after the name of a movement. */
  done: 'selesai',
  test: 'Uji gerakan dengan kamera'
};

export type SetupStrings = typeof ms;

const en: SetupStrings = {
  label: 'Steps of the setup',
  steps: ['Clear a space', 'Check your position', 'Try the movements'],
  distance: '2 to 3 metres',
  space: [
    'Clear one metre to your left and right.',
    'Put the camera by the screen, at hip height.',
    'Have the light in front of you.'
  ],
  care: 'Wear shoes that do not slip. Stop if you feel pain or dizziness.',
  open: 'Open the camera',
  practise: 'Try the movements',
  done: 'done',
  test: 'Try the movements with the camera'
};

export const setupStrings = { ms, en };
