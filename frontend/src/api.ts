import type { Project, SepEngine } from './types'

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text()
  if (!res.ok) {
    try {
      const body = JSON.parse(text) as { detail?: unknown }
      if (typeof body.detail === 'string') throw new Error(body.detail)
    } catch (error) {
      if (error instanceof Error && error.message !== text) throw error
    }
    throw new Error(text.slice(0, 180) || res.statusText)
  }
  return JSON.parse(text) as T
}

export function videoUrl(id: string, kind: 'source' | 'trimmed' | 'auto' = 'auto'): string {
  return `/api/projects/${id}/video?kind=${kind}`
}

export function takeUrl(id: string, segmentId: string, bust = 0): string {
  const base = `/api/projects/${id}/takes/${segmentId}`
  return bust ? `${base}?t=${bust}` : base
}

export function audioUrl(id: string): string {
  return `/api/projects/${id}/audio`
}

export function stemUrl(id: string, kind: 'beds' | 'vocals'): string {
  return `/api/projects/${id}/stems/${kind}`
}

export function speakerUrl(id: string, speakerId: string): string {
  if (speakerId === 'all') return stemUrl(id, 'vocals')
  return `/api/projects/${id}/stems/speaker/${speakerId}`
}

export function createProject(file: File, sep: SepEngine = 'cfs'): Promise<Project> {
  const body = new FormData()
  body.append('file', file)
  body.append('sep', sep)
  return fetch('/api/projects', { method: 'POST', body }).then((r) => parse<Project>(r))
}

export function getProject(id: string): Promise<Project> {
  return fetch(`/api/projects/${id}`).then((r) => parse<Project>(r))
}

export function trimProject(id: string, inSec: number, outSec: number): Promise<Project> {
  return fetch(`/api/projects/${id}/trim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inSec, outSec }),
  }).then((r) => parse<Project>(r))
}

export function startAnalyze(id: string, sep: SepEngine = 'cfs'): Promise<Project> {
  return fetch(`/api/projects/${id}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sep }),
  }).then((r) => parse<Project>(r))
}

export function uploadTake(id: string, segmentId: string, blob: Blob): Promise<Project> {
  const body = new FormData()
  body.append('file', blob, `${segmentId}.wav`)
  return fetch(`/api/projects/${id}/segments/${segmentId}/take`, {
    method: 'POST',
    body,
  }).then((r) => parse<Project>(r))
}

export function exportUrl(id: string): string {
  return `/api/projects/${id}/export`
}

export async function downloadExport(
  id: string,
  name: string,
  mix?: { bedGain?: number; voiceGain?: number },
): Promise<void> {
  const query = new URLSearchParams()
  if (mix?.bedGain != null) query.set('bedGain', String(mix.bedGain))
  if (mix?.voiceGain != null) query.set('voiceGain', String(mix.voiceGain))
  const suffix = query.toString() ? `?${query}` : ''
  const res = await fetch(`${exportUrl(id)}${suffix}`)
  if (!res.ok) {
    const text = await res.text()
    let msg = text.slice(0, 180) || res.statusText
    try {
      const body = JSON.parse(text) as { detail?: unknown }
      if (typeof body.detail === 'string') msg = body.detail
    } catch {
      /* Rohtext */
    }
    throw new Error(msg)
  }
  const blob = await res.blob()
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = `${name || 'clip'}-sync.mp4`
  link.click()
  URL.revokeObjectURL(href)
}

export function skipSegment(id: string, segmentId: string, skipped = true): Promise<Project> {
  return fetch(`/api/projects/${id}/segments/${segmentId}/skip`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ skipped }),
  }).then((r) => parse<Project>(r))
}
