export type TimeOfDay = 'day' | 'night'

export interface GameClockConfig {
  minutesPerDay: number
}

const defaultConfig: GameClockConfig = {
  minutesPerDay: 60
}

export function getTimeOfDay(date: Date = new Date(), config: GameClockConfig = defaultConfig): TimeOfDay {
  const minutes = date.getHours() * 60 + date.getMinutes()
  const ratio = minutes / (24 * 60)
  const gameMinutes = ratio * config.minutesPerDay
  const dayBoundary = config.minutesPerDay * 0.5

  return gameMinutes < dayBoundary ? 'day' : 'night'
}
