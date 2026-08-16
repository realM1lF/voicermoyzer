const LAST = 'voicermoyzer.lastProject'

export type LastProject = {
  id: string
  name: string
}

export function readLast(): LastProject | null {
  try {
    const raw = localStorage.getItem(LAST)
    if (!raw) return null
    const parsed = JSON.parse(raw) as LastProject
    if (!parsed.id) return null
    return parsed
  } catch {
    return null
  }
}

export function writeLast(id: string, name: string) {
  localStorage.setItem(LAST, JSON.stringify({ id, name }))
}

export function clearLast() {
  localStorage.removeItem(LAST)
}
