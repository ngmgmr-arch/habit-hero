import { describe, it, expect, beforeEach } from 'vitest'
import { load, save, exportJson, importJson, KEY } from '../../src/core/storage'
import { defaultState } from '../../src/core/defaults'

class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null } setItem(k: string, v: string) { this.m.set(k, v) } removeItem(k: string) { this.m.delete(k) } key(i: number) { return [...this.m.keys()][i] ?? null } get length() { return this.m.size } clear() { this.m.clear() } }

describe('storage', () => {
  let ls: Mem
  beforeEach(() => { ls = new Mem() })
  const now = new Date(2026, 11, 1, 9)
  it('returns defaults when empty, round-trips a saved state', () => {
    const s = load(ls, now)
    expect(s.version).toBe(1)
    s.xp = 77; save(ls, s)
    expect(load(ls, now).xp).toBe(77)
  })
  it('corrupt data → defaults, raw copy kept', () => {
    ls.setItem(KEY, '{not json')
    const s = load(ls, now)
    expect(s.xp).toBe(0)
    const keys = [...ls.m.keys()].filter(k => k.startsWith('habit-hero:corrupt:'))
    expect(keys).toHaveLength(1); expect(ls.getItem(keys[0])).toBe('{not json')
  })
  it('fills missing fields from defaults (older/partial saves)', () => {
    const partial = { ...defaultState(now), xp: 30 } as Record<string, unknown>
    delete partial.wins; delete (partial.settings as Record<string, unknown>).triggers
    ls.setItem(KEY, JSON.stringify(partial))
    const s = load(ls, now)
    expect(s.xp).toBe(30); expect(s.wins).toEqual([]); expect(s.settings.triggers.length).toBeGreaterThan(0)
  })
  it('export/import round trip; invalid import throws', () => {
    const s = defaultState(now); s.xp = 5
    expect(importJson(exportJson(s)).xp).toBe(5)
    expect(() => importJson('hello')).toThrow()
    expect(() => importJson('{"version":9}')).toThrow()
  })
})
