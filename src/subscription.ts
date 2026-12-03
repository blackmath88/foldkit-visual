import {
  Array,
  Clock,
  Duration,
  Effect,
  Function,
  Option,
  Queue,
  Schema,
  Stream,
  pipe,
} from 'effect'
import { Render, Subscription } from 'foldkit'

import { CHAPTER_IDS } from './chapters'
import { Message } from './message'
import { NO_TURN, streamingTurnId, waitingTurnId } from './domain'
import { ChapterId, type Model, Network, Script } from './model'
import { Step, stepsFor } from './script'

export const PATIENCE_MS = 2500
export const TIMEOUT_MS = 9000
export const CALM_DOWN_MS = 1400

export const replyDependencies = (
  model: Model,
): Readonly<{ turnId: number; script: Script; network: Network }> =>
  pipe(
    model.turns,
    Array.findFirst(turn => turn.id === streamingTurnId(model.chat)),
    Option.match({
      onNone: () => ({
        turnId: NO_TURN,
        script: 'Greeting' as const,
        network: 'Fast' as const,
      }),
      onSome: turn => ({
        turnId: turn.id,
        script: turn.script,
        network: turn.network,
      }),
    }),
  )

const stepToMessage = (turnId: number, step: Step, elapsedMs: number) =>
  Step.match(step, {
    Token: ({ text }) => Message.ReceivedToken({ turnId, text, elapsedMs }),
    Tool: ({ name }) => Message.StartedTool({ turnId, tool: name }),
    Ask: ({ question, options }) =>
      Message.AskedUser({ turnId, question, options }),
    Fail: ({ reason }) => Message.FailedReply({ turnId, reason }),
    Done: () => Message.CompletedReply({ turnId, elapsedMs }),
  })

export const replyStream = (
  turnId: number,
  script: Script,
  network: Network,
): Stream.Stream<Message> =>
  Stream.fromEffect(Clock.currentTimeMillis).pipe(
    Stream.flatMap(startedAt =>
      Stream.fromIterable(stepsFor(script, network)).pipe(
        Stream.mapEffect(step =>
          Effect.gen(function* () {
            yield* Effect.sleep(Duration.millis(step.delayMs))
            const now = yield* Clock.currentTimeMillis
            return stepToMessage(turnId, step, now - startedAt)
          }),
        ),
      ),
    ),
  )

const patienceStream = (turnId: number): Stream.Stream<Message> =>
  Stream.concat(
    Stream.fromEffect(
      Effect.sleep(Duration.millis(PATIENCE_MS)).pipe(
        Effect.as<Message>(Message.ElapsedPatience({ turnId })),
      ),
    ),
    Stream.fromEffect(
      Effect.sleep(Duration.millis(TIMEOUT_MS - PATIENCE_MS)).pipe(
        Effect.as<Message>(Message.TimedOutWaiting({ turnId })),
      ),
    ),
  )

const chapterStream = (
  chapterIds: ReadonlyArray<string>,
): Stream.Stream<Message> =>
  Stream.callback<Message>(queue =>
    Effect.gen(function* () {
      yield* Render.afterCommit
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const observer = new IntersectionObserver(
            entries => {
              Array.forEach(entries, ({ isIntersecting, target: { id } }) => {
                if (!isIntersecting) {
                  return
                }
                Option.match(Schema.decodeUnknownOption(ChapterId)(id), {
                  onNone: Function.constVoid,
                  onSome: chapter => {
                    Queue.offerUnsafe(queue, Message.EnteredChapter({ chapter }))
                  },
                })
              })
            },
            { rootMargin: '-45% 0px -50% 0px' },
          )
          Array.forEach(chapterIds, chapterId => {
            const element = document.getElementById(chapterId)
            if (element) {
              observer.observe(element)
            }
          })
          return observer
        }),
        observer => Effect.sync(() => observer.disconnect()),
      )
      return yield* Effect.never
    }),
  )

export const subscriptions = Subscription.make<Model, Message>()(entry => ({
  reply: entry(
    { turnId: Schema.Number, script: Script, network: Network },
    {
      modelToDependencies: replyDependencies,
      dependenciesToStream: ({ turnId, script, network }) =>
        turnId === NO_TURN ? Stream.empty : replyStream(turnId, script, network),
    },
  ),
  patience: entry(
    { turnId: Schema.Number },
    {
      modelToDependencies: model => ({ turnId: waitingTurnId(model.chat) }),
      dependenciesToStream: ({ turnId }) =>
        turnId === NO_TURN ? Stream.empty : patienceStream(turnId),
    },
  ),
  petting: entry(
    { isPetted: Schema.Boolean },
    {
      modelToDependencies: model => ({ isPetted: model.petting === 'Petted' }),
      dependenciesToStream: ({ isPetted }) =>
        isPetted
          ? Stream.fromEffect(
              Effect.sleep(Duration.millis(CALM_DOWN_MS)).pipe(
                Effect.as(Message.CalmedDown()),
              ),
            )
          : Stream.empty,
    },
  ),
  chapters: entry(
    { chapterIds: Schema.Array(Schema.String) },
    {
      modelToDependencies: () => ({ chapterIds: CHAPTER_IDS }),
      dependenciesToStream: ({ chapterIds }) => chapterStream(chapterIds),
    },
  ),
}))
