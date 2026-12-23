export type Voice = 'zh' | 'en'
export type Pair = { v: number, zh: string, en: string }
export type Cue = { verse: number, start: number }
export function pair(zh: string[], en: string[], book: number, chapter: number): Pair[]
export function cues(rows: Pair[], language: Voice): Cue[]
export function at(starts: Cue[], seconds: number, duration: number): number
