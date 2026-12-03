import { Array, String } from 'effect'
import { describe, expect, test } from 'vitest'

import { Mood } from './mood'
import { BASE, PIXEL_KINDS, SPRITE_SIZE, compose, overlayFor, spriteRuns, toRuns } from './sprite'

const MOODS = Mood.literals

describe('sprite', () => {
  test('base grid is 16 × 16', () => {
    expect(Array.length(BASE)).toBe(SPRITE_SIZE)
    Array.forEach(BASE, line => expect(String.length(line)).toBe(SPRITE_SIZE))
  })

  test('every mood keeps the grid 16 × 16 and only uses known pixel kinds', () => {
    Array.forEach(MOODS, mood => {
      const grid = compose(BASE, overlayFor(mood, 0))
      Array.forEach(grid, line => {
        expect(String.length(line)).toBe(SPRITE_SIZE)
        Array.forEach(Array.fromIterable(line), character =>
          expect(character === '.' || Array.contains(PIXEL_KINDS, character)).toBe(true),
        )
      })
    })
  })

  test('every mood is visually distinct', () => {
    const renders = Array.map(MOODS, mood => JSON.stringify(spriteRuns(mood, 0)))
    expect(Array.length(Array.dedupe(renders))).toBe(Array.length(MOODS))
  })

  test('speaking animates with the token count, not a timer', () => {
    expect(spriteRuns('speaking', 0)).not.toEqual(spriteRuns('speaking', 1))
    expect(spriteRuns('speaking', 0)).toEqual(spriteRuns('speaking', 2))
  })

  test('runs merge horizontal pixels: far fewer rects than pixels', () => {
    const pixels = Array.reduce(BASE, 0, (count, line) =>
      count + Array.length(Array.filter(Array.fromIterable(line), character => character !== '.')),
    )
    expect(Array.length(toRuns(BASE))).toBeLessThan(pixels / 2)
  })
})
