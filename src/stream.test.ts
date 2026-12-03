import { Array, Effect, Fiber, Option, Stream } from 'effect'
import { TestClock } from 'effect/testing'
import { describe, expect, test } from 'vitest'

import { replyStream } from './subscription'

const collectWithVirtualTime = (stream: ReturnType<typeof replyStream>, advanceMs: number) =>
  Effect.gen(function* () {
    const fiber = yield* Effect.forkChild(Stream.runCollect(stream))
    yield* TestClock.adjust(advanceMs)
    return yield* Fiber.join(fiber)
  }).pipe(Effect.provide(TestClock.layer()), Effect.runPromise)

describe('reply stream under virtual time', () => {
  test('slow network: first token arrives at 4.2 s of virtual time', async () => {
    const messages = await collectWithVirtualTime(replyStream(1, 'Greeting', 'Slow'), 60_000)
    const first = Array.head(messages)
    expect(Option.map(first, message => message._tag)).toEqual(Option.some('ReceivedToken'))
    expect(
      Option.flatMap(first, message =>
        message._tag === 'ReceivedToken' ? Option.some(message.elapsedMs) : Option.none(),
      ),
    ).toEqual(Option.some(4200))
    expect(Option.map(Array.last(messages), message => message._tag)).toEqual(
      Option.some('CompletedReply'),
    )
  })

  test('flaky network: four tokens, then a failure, never a completion', async () => {
    const messages = await collectWithVirtualTime(replyStream(1, 'Essay', 'Flaky'), 60_000)
    const tags = Array.map(messages, message => message._tag)
    expect(tags).toEqual([
      'ReceivedToken',
      'ReceivedToken',
      'ReceivedToken',
      'ReceivedToken',
      'FailedReply',
    ])
  })

  test('weather: the tool runs, then the buddy asks instead of answering', async () => {
    const messages = await collectWithVirtualTime(replyStream(1, 'Weather', 'Fast'), 60_000)
    expect(Array.map(messages, message => message._tag)).toEqual(['StartedTool', 'AskedUser'])
  })
})
