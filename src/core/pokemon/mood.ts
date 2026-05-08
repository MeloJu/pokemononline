export type MoodState = 'irritated' | 'sad' | 'neutral' | 'happy' | 'very_happy'

export interface MoodEffect {
  accuracyModifier: number
  evasionModifier: number
  critModifier: number
}

export function getMood(happiness: number): MoodState {
  if (happiness < 50) return 'irritated'
  if (happiness < 100) return 'sad'
  if (happiness < 160) return 'neutral'
  if (happiness < 220) return 'happy'
  return 'very_happy'
}

export function getMoodEffect(mood: MoodState): MoodEffect {
  switch (mood) {
    case 'irritated':
      return { accuracyModifier: 0.95, evasionModifier: 1, critModifier: 1 }
    case 'sad':
      return { accuracyModifier: 1, evasionModifier: 0.95, critModifier: 1 }
    case 'happy':
      return { accuracyModifier: 1, evasionModifier: 1.05, critModifier: 1 }
    case 'very_happy':
      return { accuracyModifier: 1, evasionModifier: 1, critModifier: 1.03 }
    default:
      return { accuracyModifier: 1, evasionModifier: 1, critModifier: 1 }
  }
}
