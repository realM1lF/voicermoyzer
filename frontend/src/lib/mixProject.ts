import { speakerUrl, stemUrl, takeUrl } from '../api'
import type { Project } from '../types'
import type { SpeakerRef, TakeRef } from './mixer'

export function mixerSpeakers(project: Project): SpeakerRef[] {
  const ids = project.speakers?.length ? project.speakers.map((item) => item.id) : ['all']
  return ids.map((id) => ({
    id,
    url: speakerUrl(project.id, id),
  }))
}

export function mixerTakes(project: Project): TakeRef[] {
  return project.segments
    .filter((line) => line.hasTake)
    .map((line) => ({
      id: line.id,
      start: line.start,
      end: line.end,
      url: takeUrl(project.id, line.id, Date.now()),
      gain: line.takeGain ?? 1,
      speakerId: line.speakerId ?? 'all',
      bands: line.takeBands,
    }))
}

export function mixerBeds(project: Project): string {
  return `${stemUrl(project.id, 'beds')}?t=${Date.now()}`
}

export function speakerIndex(project: Project, speakerId?: string): number {
  const ids = project.speakers?.map((item) => item.id) ?? ['all']
  const at = ids.indexOf(speakerId ?? 'all')
  return at >= 0 ? at : 0
}
