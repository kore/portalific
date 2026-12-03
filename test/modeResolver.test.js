/* eslint-env jest */

import { describe, it, expect } from 'vitest'
import { matchesPrecondition, resolveActiveMode, resolveAutoMode } from '../utils/modeResolver'

const at = (iso) => new Date(iso)

describe('matchesPrecondition – time', () => {
  it('matches inside the window on an allowed day', () => {
    const pre = { type: 'time', days: [1, 2, 3, 4, 5], from: '09:00', to: '17:00' }
    // 2026-03-02 is a Monday (day 1); 10:00 is inside 09:00–17:00
    expect(matchesPrecondition(pre, { now: at('2026-03-02T10:00:00') })).toBe(true)
  })

  it('does not match outside the window', () => {
    const pre = { type: 'time', days: [1, 2, 3, 4, 5], from: '09:00', to: '17:00' }
    expect(matchesPrecondition(pre, { now: at('2026-03-02T18:00:00') })).toBe(false)
  })

  it('does not match on an excluded weekday', () => {
    const pre = { type: 'time', days: [1, 2, 3, 4, 5], from: '09:00', to: '17:00' }
    // 2026-03-07 is a Saturday (day 6)
    expect(matchesPrecondition(pre, { now: at('2026-03-07T10:00:00') })).toBe(false)
  })

  it('handles windows that wrap past midnight', () => {
    const pre = { type: 'time', from: '22:00', to: '06:00' }
    expect(matchesPrecondition(pre, { now: at('2026-03-02T23:30:00') })).toBe(true)
    expect(matchesPrecondition(pre, { now: at('2026-03-02T03:00:00') })).toBe(true)
    expect(matchesPrecondition(pre, { now: at('2026-03-02T12:00:00') })).toBe(false)
  })
})

describe('matchesPrecondition – ip', () => {
  it('matches an IP inside a CIDR', () => {
    const pre = { type: 'ip', cidrs: ['10.0.0.0/8'] }
    expect(matchesPrecondition(pre, { ip: '10.4.5.6' })).toBe(true)
  })

  it('does not match an IP outside any CIDR', () => {
    const pre = { type: 'ip', cidrs: ['10.0.0.0/8', '192.168.1.0/24'] }
    expect(matchesPrecondition(pre, { ip: '8.8.8.8' })).toBe(false)
  })

  it('matches against a tight /24', () => {
    const pre = { type: 'ip', cidrs: ['192.168.1.0/24'] }
    expect(matchesPrecondition(pre, { ip: '192.168.1.42' })).toBe(true)
    expect(matchesPrecondition(pre, { ip: '192.168.2.42' })).toBe(false)
  })

  it('returns false when no IP is available', () => {
    const pre = { type: 'ip', cidrs: ['10.0.0.0/8'] }
    expect(matchesPrecondition(pre, { ip: null })).toBe(false)
  })

  it('tolerates malformed CIDRs without crashing', () => {
    const pre = { type: 'ip', cidrs: ['not-a-cidr', '10.0.0.0/8'] }
    expect(matchesPrecondition(pre, { ip: '10.1.1.1' })).toBe(true)
  })
})

describe('resolveAutoMode', () => {
  it('picks the first mode whose precondition matches', () => {
    const modes = [
      { id: 'work', precondition: { type: 'ip', cidrs: ['10.0.0.0/8'] } },
      { id: 'home', precondition: { type: 'ip', cidrs: ['192.168.1.0/24'] } },
      { id: 'default' }
    ]
    expect(resolveAutoMode(modes, { ip: '192.168.1.5' })).toBe('home')
  })

  it('falls back to the first precondition-less mode when nothing matches', () => {
    const modes = [
      { id: 'work', precondition: { type: 'ip', cidrs: ['10.0.0.0/8'] } },
      { id: 'default' }
    ]
    expect(resolveAutoMode(modes, { ip: '8.8.8.8' })).toBe('default')
  })

  it('falls back to the first mode when every mode has a precondition and none match', () => {
    const modes = [
      { id: 'work', precondition: { type: 'ip', cidrs: ['10.0.0.0/8'] } },
      { id: 'home', precondition: { type: 'ip', cidrs: ['192.168.1.0/24'] } }
    ]
    expect(resolveAutoMode(modes, { ip: '8.8.8.8' })).toBe('work')
  })

  it('returns null for an empty mode list', () => {
    expect(resolveAutoMode([], {})).toBeNull()
  })
})

describe('resolveActiveMode', () => {
  const modes = [
    { id: 'work', precondition: { type: 'ip', cidrs: ['10.0.0.0/8'] } },
    { id: 'default' }
  ]

  it('honours an explicit mode selection', () => {
    expect(resolveActiveMode(modes, 'work', { ip: '8.8.8.8' })).toBe('work')
  })

  it('falls back to auto-resolution when selection is "auto"', () => {
    expect(resolveActiveMode(modes, 'auto', { ip: '10.0.0.1' })).toBe('work')
    expect(resolveActiveMode(modes, 'auto', { ip: '8.8.8.8' })).toBe('default')
  })

  it('falls back to auto-resolution when the explicit selection no longer exists', () => {
    expect(resolveActiveMode(modes, 'ghost', { ip: '10.0.0.1' })).toBe('work')
  })
})
