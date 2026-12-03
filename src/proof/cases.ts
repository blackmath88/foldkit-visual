import { Array, Option, pipe } from 'effect'
import { Command, given, message, model, story } from 'foldkit/story'

import { moodOf } from '../buddy/mood'
import { Message } from '../message'
import { type ChapterId, type Model, type Proofs, emptyModel } from '../model'
import { replyDependencies } from '../subscription'
import { LONG_PROMPT, WaitBeforeSecondPrompt, update } from '../update'

export type ProofCase = Readonly<{
  name: string
  chapter: ChapterId
  run: () => void
}>

const check = (condition: boolean, description: string): void => {
  if (!condition) {
    throw new Error(description)
  }
}

const turnOutcome = (current: Model, turnId: number): string =>
  pipe(
    current.turns,
    Array.findFirst(turn => turn.id === turnId),
    Option.match({ onNone: () => 'missing', onSome: turn => turn.outcome }),
  )

const replyOf = (current: Model, turnId: number): string =>
  pipe(
    current.turns,
    Array.findFirst(turn => turn.id === turnId),
    Option.match({ onNone: () => '', onSome: turn => turn.reply }),
  )

const NO_PROOFS: Proofs = { results: [], durationMs: 0 }
const start = emptyModel(NO_PROOFS)

export const cases: ReadonlyArray<ProofCase> = [
  {
    name: 'slow first token: thinking becomes pondering, then speaking',
    chapter: 'slow',
    run: () =>
      story(
        update,
        given(start),
        message(Message.ClickedTryScenario({ chapter: 'slow' })),
        model(current => check(moodOf(current) === 'thinking', 'starts thinking')),
        message(Message.ElapsedPatience({ turnId: 1 })),
        model(current => check(moodOf(current) === 'pondering', 'admits it takes long')),
        message(Message.ReceivedToken({ turnId: 1, text: 'Hi', elapsedMs: 4200 })),
        model(current => {
          check(moodOf(current) === 'speaking', 'speaks on first token')
          check(
            Option.getOrElse(current.turns[0]?.maybeFirstTokenMs ?? Option.none(), () => 0) === 4200,
            'records time to first token',
          )
        }),
      ),
  },
  {
    name: 'no first token after 9 s: the buddy says so instead of thinking forever',
    chapter: 'slow',
    run: () =>
      story(
        update,
        given(start),
        message(Message.ClickedTryScenario({ chapter: 'slow' })),
        message(Message.ElapsedPatience({ turnId: 1 })),
        message(Message.TimedOutWaiting({ turnId: 1 })),
        model(current => {
          check(moodOf(current) === 'oops', 'shows oops')
          check(turnOutcome(current, 1) === 'TimedOut', 'turn is marked TimedOut')
          check(replyDependencies(current).turnId === -1, 'no reply stream is running')
        }),
      ),
  },
  {
    name: 'cancel mid-reply: the stream is gone and late tokens are dropped',
    chapter: 'cancel',
    run: () =>
      story(
        update,
        given(start),
        message(Message.ClickedTryScenario({ chapter: 'cancel' })),
        message(Message.ReceivedToken({ turnId: 1, text: 'Here', elapsedMs: 350 })),
        message(Message.ClickedCancel()),
        model(current => {
          check(moodOf(current) === 'idle', 'back to idle')
          check(turnOutcome(current, 1) === 'Cancelled', 'turn is Cancelled')
          check(replyDependencies(current).turnId === -1, 'subscription asks for no stream')
        }),
        message(Message.ReceivedToken({ turnId: 1, text: ' is', elapsedMs: 405 })),
        model(current => {
          check(replyOf(current, 1) === 'Here', 'late token never reaches the reply')
          check(current.staleTokensDropped === 1, 'late token is counted as dropped')
        }),
      ),
  },
  {
    name: 'two prompts in a row: only the newer answer is shown',
    chapter: 'race',
    run: () =>
      story(
        update,
        given(start),
        message(Message.ClickedTryScenario({ chapter: 'race' })),
        Command.expectExact(WaitBeforeSecondPrompt({ prompt: 'Actually, just say hi.' })),
        Command.resolve(
          WaitBeforeSecondPrompt({ prompt: 'Actually, just say hi.' }),
          Message.CompletedWaitBeforeSecondPrompt({ prompt: 'Actually, just say hi.' }),
        ),
        model(current => {
          check(turnOutcome(current, 1) === 'Superseded', 'first turn is Superseded')
          check(replyDependencies(current).turnId === 2, 'the stream now belongs to turn 2')
        }),
        message(Message.ReceivedToken({ turnId: 1, text: ' is', elapsedMs: 405 })),
        message(Message.ReceivedToken({ turnId: 2, text: 'Hi', elapsedMs: 350 })),
        model(current => {
          check(replyOf(current, 1) === '', 'the late token of turn 1 never lands')
          check(current.staleTokensDropped === 1, 'it is counted as dropped')
          check(replyOf(current, 2) === 'Hi', 'turn 2 gets its own tokens')
        }),
      ),
  },
  {
    name: 'tool step and question: the buddy shows work, then asks you',
    chapter: 'tool',
    run: () =>
      story(
        update,
        given(start),
        message(Message.ClickedTryScenario({ chapter: 'tool' })),
        message(Message.StartedTool({ turnId: 1, tool: 'weather.lookup' })),
        model(current => check(moodOf(current) === 'working', 'shows it is working')),
        message(
          Message.AskedUser({
            turnId: 1,
            question: 'Which lake do you mean?',
            options: ['Lake Zurich', 'Lake Geneva'],
          }),
        ),
        model(current => {
          check(moodOf(current) === 'asking', 'asks you')
          check(replyDependencies(current).turnId === -1, 'no stream while it waits for you')
        }),
        message(Message.ClickedAnswer({ answer: 'Lake Geneva' })),
        model(current => {
          check(moodOf(current) === 'thinking', 'thinks again after your answer')
          check(replyDependencies(current).script === 'WeatherGeneva', 'follow-up stream is for Geneva')
        }),
      ),
  },
  {
    name: 'connection drops mid-reply: oops, and retry starts a fresh turn',
    chapter: 'flaky',
    run: () =>
      story(
        update,
        given(start),
        message(Message.ClickedTryScenario({ chapter: 'flaky' })),
        message(Message.ReceivedToken({ turnId: 1, text: 'Here', elapsedMs: 400 })),
        message(Message.FailedReply({ turnId: 1, reason: 'Connection dropped mid-reply' })),
        model(current => check(moodOf(current) === 'oops', 'shows oops')),
        message(Message.SelectedNetwork({ network: 'Fast' })),
        message(Message.ClickedRetry()),
        model(current => {
          check(moodOf(current) === 'thinking', 'thinks again')
          check(replyDependencies(current).turnId === 2, 'retry is a new turn')
          check(current.turns[1]?.prompt === LONG_PROMPT, 'with the same prompt')
        }),
      ),
  },
  {
    name: 'offline: the buddy rests and a prompt is not pretended to be sent',
    chapter: 'flaky',
    run: () =>
      story(
        update,
        given(start),
        message(Message.SelectedNetwork({ network: 'Offline' })),
        message(Message.UpdatedInput({ value: 'Hello?' })),
        message(Message.SubmittedPrompt()),
        model(current => {
          check(moodOf(current) === 'resting', 'rests while offline')
          check(Array.isReadonlyArrayEmpty(current.turns), 'no turn was created')
        }),
      ),
  },
  {
    name: 'petting: a click makes the buddy happy, then it calms down',
    chapter: 'pet',
    run: () =>
      story(
        update,
        given(start),
        message(Message.ClickedBuddy()),
        model(current => check(moodOf(current) === 'delighted', 'is delighted')),
        message(Message.CalmedDown()),
        model(current => check(moodOf(current) === 'idle', 'calms down')),
      ),
  },
]
