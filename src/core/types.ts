export type StatId = 'faith' | 'fitness' | 'knowledge' | 'language' | 'focus'
export type HabitKind = 'build' | 'quit'
export interface Habit {
  id: string; name: string; icon: string; stat: StatId; kind: HabitKind
  weeklyTarget: number; minimumLabel: string; reminderTime?: string; archived?: boolean
}
export type LogValue = 'full' | 'min' | 'held' | 'slip' | 'unknown'
export type ChallengeKind = 'days' | 'count' | 'return'
export interface Challenge {
  id: string; stat: StatId; title: string; kind: ChallengeKind; target: number; progress: number
  status: 'open' | 'frozen' | 'passed' | 'failed'; openedDay: string; deadlineDay: string; tier: number
}
export interface Badge { id: string; stat: StatId; title: string; day: string }
export interface Scar { id: string; stat: StatId; day: string; healed: boolean }
/** Thobe with shemagh, thobe alone, or the outfit of the hero's stage. */
export type Attire = 'thobe' | 'bare' | 'game'
export interface Settings {
  dayStartHour: number; lastChanceTime: string; reason: string; triggers: string[]
  emergencyActions: string[]; appearance: { skin: string; preset: string; hero?: 'anime' | 'painted'; attire?: Attire; glasses?: boolean }; onboarded: boolean
  notifications: boolean
}
export type GearSlot = 'weapon' | 'outfit' | 'head' | 'cape' | 'companion'
export interface GameState {
  version: 1; createdAt: string; habits: Habit[]
  logs: Record<string, Record<string, LogValue>>
  xp: number
  stats: Record<StatId, { value: number; peak: number }>
  challenges: Challenge[]; badges: Badge[]; scars: Scar[]
  wins: { day: string }[]
  slips: { day: string; trigger?: string; nextStep?: string }[]
  /** High-water mark per habit so edits/slips never shrink a record */
  bestStreaks?: Record<string, number>
  lastSeenDay?: string; lastDecayDay?: string; welcomePending?: boolean
  settings: Settings
  /** Days that counted as a step, and the chests already opened */
  journey: { days: string[]; opened: string[] }
  gear: { owned: string[]; equipped: Partial<Record<GearSlot, string>>; spent: number; bonus: number }
}
