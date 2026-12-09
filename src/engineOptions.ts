import type { EngineOptionOutput, UciOption } from './api'

/** Option name → value, for the options changed from their defaults. */
export type ChosenOptions = Record<string, string>

// The runner turns pondering off; a button does nothing before the game.
const HIDDEN = new Set(['ponder'])

export const editableOptions = (declared: EngineOptionOutput[]): EngineOptionOutput[] =>
  declared.filter((o) => o.type !== 'button' && !HIDDEN.has(o.name.toLowerCase()))

export const defaultValue = (o: EngineOptionOutput): string =>
  o.default ?? (o.type === 'check' ? 'false' : '')

/** `chosen` with `o` set to `value`, dropped when that is its default. */
export function choose(
  chosen: ChosenOptions,
  o: EngineOptionOutput,
  value: string,
): ChosenOptions {
  const rest = Object.fromEntries(Object.entries(chosen).filter(([name]) => name !== o.name))
  return value === defaultValue(o) ? rest : { ...rest, [o.name]: value }
}

export function optionError(o: EngineOptionOutput, value: string): string | null {
  if (/[\r\n]/.test(value)) return 'One line only'
  if (o.type !== 'spin') return null
  if (!/^-?\d+$/.test(value.trim())) return 'A whole number'
  const n = Number(value)
  if ((o.min != null && n < o.min) || (o.max != null && n > o.max)) {
    return `From ${o.min ?? '…'} to ${o.max ?? '…'}`
  }
  return null
}

export const optionErrors = (
  declared: EngineOptionOutput[],
  chosen: ChosenOptions,
): boolean =>
  declared.some((o) => {
    const value = chosen[o.name]
    return value !== undefined && optionError(o, value) !== null
  })

// Past this many steps a slider can't land on a value.
const SLIDER_MAX_STEPS = 4000

export const hasSlider = (o: EngineOptionOutput): boolean =>
  o.type === 'spin' && o.min != null && o.max != null && o.max - o.min <= SLIDER_MAX_STEPS

/** The request's options, in the engine's order. */
export const toRequest = (
  declared: EngineOptionOutput[],
  chosen: ChosenOptions,
): UciOption[] =>
  declared.flatMap((o) => {
    const value = chosen[o.name]
    return value === undefined ? [] : [{ name: o.name, value }]
  })

export const formatOptions = (options: UciOption[]): string =>
  options.map((o) => `${o.name}=${o.value}`).join(', ')
