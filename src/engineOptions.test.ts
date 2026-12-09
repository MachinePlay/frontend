import { describe, expect, it } from 'vitest'
import type { EngineOptionOutput } from './api'
import { choose, editableOptions, hasSlider, optionError, toRequest } from './engineOptions'

const spin = (name: string, min: number, max: number, dflt: string): EngineOptionOutput => ({
  name,
  type: 'spin',
  default: dflt,
  min,
  max,
  vars: [],
})
const hash = spin('Hash', 1, 33554432, '16')
const skill = spin('Skill Level', 0, 20, '20')
const ponder: EngineOptionOutput = {
  name: 'Ponder',
  type: 'check',
  default: 'false',
  min: null,
  max: null,
  vars: [],
}

describe('engine options', () => {
  it('keeps only what differs from the default', () => {
    const chosen = choose({}, skill, '3')
    expect(chosen).toEqual({ 'Skill Level': '3' })
    expect(choose(chosen, skill, '20')).toEqual({})
  })

  it('checks spin values against their range', () => {
    expect(optionError(skill, '7')).toBeNull()
    expect(optionError(skill, '21')).toBe('From 0 to 20')
    expect(optionError(skill, 'x')).toBe('A whole number')
  })

  it('sends options in the engine’s order', () => {
    const chosen = { 'Skill Level': '3', Hash: '64' }
    expect(toRequest([hash, skill], chosen)).toEqual([
      { name: 'Hash', value: '64' },
      { name: 'Skill Level', value: '3' },
    ])
  })

  it('hides pondering and gives sliders only to short ranges', () => {
    expect(editableOptions([hash, ponder])).toEqual([hash])
    expect(hasSlider(skill)).toBe(true)
    expect(hasSlider(hash)).toBe(false)
  })
})
