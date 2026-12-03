import { Array, Match, Schema, String, pipe } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

import type { Network, Script } from './model'

export const Step = defineTaggedUnion({
  Token: { text: Schema.String, delayMs: Schema.Number },
  Tool: { name: Schema.String, delayMs: Schema.Number },
  Ask: {
    question: Schema.String,
    options: Schema.Array(Schema.String),
    delayMs: Schema.Number,
  },
  Fail: { reason: Schema.String, delayMs: Schema.Number },
  Done: { delayMs: Schema.Number },
})
export type Step = typeof Step.Type

const REPLIES: Record<
  Exclude<Script, 'Weather'>,
  string
> = {
  Greeting:
    "Hi, I'm Sprig. My face is a pure function of this chat, so it can only show what is actually happening. Try the scenarios on the left.",
  Essay:
    'Here is the long answer. Every token you see arrives as a Message. The stream that produces them belongs to a Subscription, and the Subscription exists only while the Model says a reply is running. Cancel, send again, or go offline: the Model changes, the old stream is interrupted by the runtime, and no stale token can reach the screen. You do not write that cleanup. You describe which stream should exist, and Foldkit keeps reality in line with the description.',
  WeatherZurich:
    'Lake Zurich tomorrow (demo data): light rain until noon, 11 °C, clearing in the afternoon. A short swim after lunch looks fine.',
  WeatherGeneva:
    'Lake Geneva tomorrow (demo data): dry, 13 °C, light bise. A good morning for a swim.',
}

export const scriptFor = (prompt: string): Script => {
  const lower = String.toLowerCase(prompt)
  if (String.includes('rain')(lower) || String.includes('weather')(lower)) {
    return 'Weather'
  }
  if (
    String.includes('long')(lower) ||
    String.includes('explain')(lower) ||
    String.length(lower) > 60
  ) {
    return 'Essay'
  }
  return 'Greeting'
}

export const tokenize = (text: string): ReadonlyArray<string> =>
  pipe(
    String.split(text, ' '),
    Array.map((word, index) => (index === 0 ? word : ` ${word}`)),
  )

type Timing = Readonly<{ firstMs: number; perTokenMs: number }>

const timingFor = (network: Network): Timing =>
  Match.value(network).pipe(
    Match.withReturnType<Timing>(),
    Match.when('Fast', () => ({ firstMs: 350, perTokenMs: 55 })),
    Match.when('Slow', () => ({ firstMs: 4200, perTokenMs: 90 })),
    Match.when('Flaky', () => ({ firstMs: 400, perTokenMs: 70 })),
    Match.when('Offline', () => ({ firstMs: 0, perTokenMs: 0 })),
    Match.exhaustive,
  )

const FLAKY_TOKENS_BEFORE_FAILURE = 4

const tokenSteps = (
  text: string,
  timing: Timing,
  network: Network,
): ReadonlyArray<Step> => {
  const tokens = Array.map(tokenize(text), (token, index) =>
    Step.Token({
      text: token,
      delayMs: index === 0 ? timing.firstMs : timing.perTokenMs,
    }),
  )
  return network === 'Flaky'
    ? Array.append(
        Array.take(tokens, FLAKY_TOKENS_BEFORE_FAILURE),
        Step.Fail({
          reason: 'Connection dropped mid-reply',
          delayMs: timing.perTokenMs,
        }),
      )
    : Array.append(tokens, Step.Done({ delayMs: timing.perTokenMs }))
}

export const stepsFor = (
  script: Script,
  network: Network,
): ReadonlyArray<Step> => {
  const timing = timingFor(network)
  if (network === 'Offline') {
    return [Step.Fail({ reason: 'You are offline', delayMs: 0 })]
  }
  return script === 'Weather'
    ? [
        Step.Tool({ name: 'weather.lookup', delayMs: timing.firstMs }),
        Step.Ask({
          question: 'Which lake do you mean?',
          options: ['Lake Zurich', 'Lake Geneva'],
          delayMs: 1400,
        }),
      ]
    : tokenSteps(REPLIES[script], timing, network)
}

export const followUpScript = (answer: string): Script =>
  String.includes('Geneva')(answer) ? 'WeatherGeneva' : 'WeatherZurich'
