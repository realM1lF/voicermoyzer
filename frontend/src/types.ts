export type ProjectStatus = 'uploaded' | 'trimmed' | 'analyzing' | 'ready' | 'error'
export type AnalyzePhase = 'transcribing' | 'separating' | 'speakers' | null
export type SepEngine = 'cfs' | 'bandit' | 'bandit2'

export type Bands = {
  low: number
  mid: number
  high: number
}

export type Segment = {
  id: string
  start: number
  end: number
  text: string
  hasTake: boolean
  skipped: boolean
  speakerId?: string
  vocalRms?: number
  vocalBands?: Bands
  takeGain?: number
  takeBands?: Bands
}

export type Speaker = {
  id: string
}

export type Project = {
  id: string
  name: string
  sourceName: string
  duration: number
  inSec: number
  outSec: number
  status: ProjectStatus
  phase?: AnalyzePhase
  stems?: boolean
  speakers?: Speaker[]
  error: string | null
  segments: Segment[]
  sep?: SepEngine
}
