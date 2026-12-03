import { Array, Match, pipe } from 'effect'

import type { Mood } from './mood'

export const SPRITE_SIZE = 16

export const PIXEL_KINDS = [
  'l',
  'L',
  'o',
  'b',
  'h',
  's',
  'e',
  'm',
  'c',
  'x',
  'a',
  'w',
] as const
export type PixelKind = (typeof PIXEL_KINDS)[number]

export const BASE: ReadonlyArray<string> = [
  '.....ll...ll....',
  '....lLLl.lLLl...',
  '.....lLllLl.....',
  '.......ll.......',
  '.......L........',
  '....oooooooo....',
  '...obbbbbbbbo...',
  '..obhhbbbbbbbo..',
  '..obhbbbbbbbbo..',
  '.obbbbbbbbbbbbo.',
  '.obbbbbbbbbbbbo.',
  '.obbbbbbbbbbbbo.',
  '.obbbbbbbbbbbso.',
  '..obbbbbbbbbso..',
  '...ossssssssoo..',
  '....oooooooo....',
]

export type Pixel = readonly [row: number, column: number, kind: PixelKind]

const paint =
  (kind: PixelKind) =>
  (points: ReadonlyArray<readonly [number, number]>): ReadonlyArray<Pixel> =>
    Array.map(points, ([row, column]): Pixel => [row, column, kind])

const eyesOpen = paint('e')([
  [9, 5],
  [10, 5],
  [9, 10],
  [10, 10],
])
const eyesAside = paint('e')([
  [9, 6],
  [10, 6],
  [9, 11],
  [10, 11],
])
const eyesClosed = paint('e')([
  [10, 4],
  [10, 5],
  [10, 10],
  [10, 11],
])
const eyesHappy = paint('e')([
  [10, 4],
  [9, 5],
  [10, 6],
  [10, 9],
  [9, 10],
  [10, 11],
])
const eyesCrossed = paint('x')([
  [9, 4],
  [9, 6],
  [10, 5],
  [11, 4],
  [11, 6],
  [9, 9],
  [9, 11],
  [10, 10],
  [11, 9],
  [11, 11],
])
const cheeks = paint('c')([
  [11, 3],
  [11, 12],
])
const mouthSmile = paint('m')([
  [11, 6],
  [12, 7],
  [12, 8],
  [11, 9],
])
const mouthFlat = paint('m')([
  [12, 7],
  [12, 8],
])
const mouthOpen = paint('m')([
  [11, 7],
  [11, 8],
  [12, 7],
  [12, 8],
])
const mouthSmall = paint('m')([[12, 8]])
const mouthWavy = paint('m')([
  [12, 6],
  [11, 7],
  [12, 8],
  [11, 9],
])
const questionMark = paint('a')([
  [0, 13],
  [0, 14],
  [1, 15],
  [2, 14],
  [4, 14],
])
const sleepZ = paint('a')([
  [0, 12],
  [0, 13],
  [0, 14],
  [1, 13],
  [2, 12],
  [2, 13],
  [2, 14],
])
const sweatDrop = paint('w')([
  [6, 13],
  [7, 14],
  [8, 14],
])
const sparkle = paint('a')([
  [1, 2],
  [2, 1],
  [2, 2],
  [2, 3],
  [3, 2],
])
const spanner = paint('a')([
  [2, 13],
  [3, 12],
  [3, 13],
  [3, 14],
  [4, 13],
])

export const overlayFor = (
  mood: Mood,
  speakingFrame: number,
): ReadonlyArray<Pixel> =>
  Match.value(mood).pipe(
    Match.withReturnType<ReadonlyArray<Pixel>>(),
    Match.when('idle', () => [...eyesOpen, ...mouthSmile]),
    Match.when('listening', () => [...eyesOpen, ...cheeks, ...mouthSmall]),
    Match.when('thinking', () => [...eyesAside, ...mouthFlat]),
    Match.when('pondering', () => [...eyesAside, ...mouthSmall, ...sweatDrop]),
    Match.when('speaking', () => [
      ...eyesOpen,
      ...(speakingFrame % 2 === 0 ? mouthOpen : mouthFlat),
    ]),
    Match.when('working', () => [...eyesAside, ...mouthFlat, ...spanner]),
    Match.when('asking', () => [...eyesOpen, ...mouthSmall, ...questionMark]),
    Match.when('oops', () => [...eyesCrossed, ...mouthWavy]),
    Match.when('resting', () => [...eyesClosed, ...mouthFlat, ...sleepZ]),
    Match.when('delighted', () => [
      ...eyesHappy,
      ...cheeks,
      ...mouthOpen,
      ...sparkle,
    ]),
    Match.exhaustive,
  )

export const compose = (
  base: ReadonlyArray<string>,
  overlay: ReadonlyArray<Pixel>,
): ReadonlyArray<string> =>
  Array.map(base, (line, row) =>
    pipe(
      Array.fromIterable(line),
      Array.map((character, column) =>
        pipe(
          overlay,
          Array.findLast(
            ([pixelRow, pixelColumn]) =>
              pixelRow === row && pixelColumn === column,
          ),
          found => (found._tag === 'Some' ? found.value[2] : character),
        ),
      ),
      Array.join(''),
    ),
  )

export type Run = Readonly<{
  row: number
  column: number
  length: number
  kind: PixelKind
}>

const isPixelKind = (character: string): character is PixelKind =>
  Array.contains(PIXEL_KINDS, character)

export const toRuns = (grid: ReadonlyArray<string>): ReadonlyArray<Run> =>
  Array.flatMap(grid, (line, row) =>
    pipe(
      Array.fromIterable(line),
      Array.reduce(
        Array.empty<Run>(),
        (runs: ReadonlyArray<Run>, character, column) => {
          if (!isPixelKind(character)) {
            return runs
          }
          return pipe(
            Array.last(runs),
            maybeLast =>
              maybeLast._tag === 'Some' &&
              maybeLast.value.row === row &&
              maybeLast.value.kind === character &&
              maybeLast.value.column + maybeLast.value.length === column
                ? Array.append(Array.dropRight(runs, 1), {
                    ...maybeLast.value,
                    length: maybeLast.value.length + 1,
                  })
                : Array.append(runs, {
                    row,
                    column,
                    length: 1,
                    kind: character,
                  }),
          )
        },
      ),
    ),
  )

export const spriteRuns = (
  mood: Mood,
  speakingFrame: number,
): ReadonlyArray<Run> => toRuns(compose(BASE, overlayFor(mood, speakingFrame)))
