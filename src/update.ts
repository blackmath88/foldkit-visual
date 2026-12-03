import { Array, Duration, Effect, Match, Number, Option, Schema, String, pipe } from 'effect'
import { Command, type Update } from 'foldkit'
import { modifyFields } from 'foldkit/struct'

import { NO_TURN, runningTurnId, waitingTurnId } from './domain'
import { Message } from './message'
import { ChapterId, Chat, type Model, Network, type Outcome, type Turn } from './model'
import { followUpScript, scriptFor } from './script'

export const TRACE_LIMIT = 14
export const SECOND_PROMPT_DELAY_MS = 700

// COMMAND

export const WaitBeforeSecondPrompt = Command.define('WaitBeforeSecondPrompt', {
  args: { prompt: Schema.String },
  messages: [Message.CompletedWaitBeforeSecondPrompt],
  execute: ({ prompt }) =>
    Effect.sleep(Duration.millis(SECOND_PROMPT_DELAY_MS)).pipe(
      Effect.as(Message.CompletedWaitBeforeSecondPrompt({ prompt })),
    ),
})

// SCENARIOS

type Scenario = Readonly<{
  network: Network
  prompt: string
  maybeSecondPrompt: Option.Option<string>
}>

export const LONG_PROMPT = 'Explain how you stream your answers, the long version.'

const scenarioFor = (chapter: ChapterId): Option.Option<Scenario> =>
  Match.value(chapter).pipe(
    Match.withReturnType<Option.Option<Scenario>>(),
    Match.when('intro', () =>
      Option.some({ network: 'Fast', prompt: 'Hi Sprig!', maybeSecondPrompt: Option.none() }),
    ),
    Match.when('slow', () =>
      Option.some({ network: 'Slow', prompt: 'Hi Sprig, are you there?', maybeSecondPrompt: Option.none() }),
    ),
    Match.when('cancel', () =>
      Option.some({ network: 'Fast', prompt: LONG_PROMPT, maybeSecondPrompt: Option.none() }),
    ),
    Match.when('race', () =>
      Option.some({
        network: 'Fast',
        prompt: LONG_PROMPT,
        maybeSecondPrompt: Option.some('Actually, just say hi.'),
      }),
    ),
    Match.when('tool', () =>
      Option.some({ network: 'Fast', prompt: 'Will it rain at the lake tomorrow?', maybeSecondPrompt: Option.none() }),
    ),
    Match.when('flaky', () =>
      Option.some({ network: 'Flaky', prompt: LONG_PROMPT, maybeSecondPrompt: Option.none() }),
    ),
    Match.when('telemetry', () =>
      Option.some({ network: 'Fast', prompt: 'Hi again!', maybeSecondPrompt: Option.none() }),
    ),
    Match.orElse(() => Option.none()),
  )

// HELPERS

type UpdateReturn = Update.Return<Model, Message>

const modifyTurn =
  (turnId: number, f: (turn: Turn) => Turn) =>
  (turns: ReadonlyArray<Turn>): ReadonlyArray<Turn> =>
    Array.map(turns, turn => (turn.id === turnId ? f(turn) : turn))

const endTurn = (outcome: Outcome) => (turn: Turn) =>
  modifyFields(turn, { outcome: () => outcome })

const endRunningTurn = (model: Model, outcome: Outcome): Model => {
  const turnId = runningTurnId(model.chat)
  return turnId === NO_TURN
    ? model
    : modifyFields(model, { turns: modifyTurn(turnId, endTurn(outcome)) })
}

export const startTurn = (model: Model, prompt: string): Model => {
  if (model.network === 'Offline' || String.isEmpty(String.trim(prompt))) {
    return model
  }
  const superseded = endRunningTurn(model, 'Superseded')
  const turn: Turn = {
    id: model.nextTurnId,
    prompt: String.trim(prompt),
    reply: '',
    script: scriptFor(prompt),
    network: model.network,
    outcome: 'Running',
    tokens: 0,
    maybeFirstTokenMs: Option.none(),
    maybeTotalMs: Option.none(),
  }
  return modifyFields(superseded, {
    chat: () => Chat.Waiting({ turnId: turn.id, patience: 'Fresh' }),
    turns: Array.append(turn),
    nextTurnId: Number.increment,
    input: () => '',
  })
}

const isCurrent = (model: Model, turnId: number): boolean =>
  runningTurnId(model.chat) === turnId

const lastPrompt = (model: Model): Option.Option<string> =>
  pipe(
    Array.last(model.turns),
    Option.map(turn => turn.prompt),
  )

// UPDATE

export const updateChat = (model: Model, message: Message): UpdateReturn =>
  Message.match<UpdateReturn>(message, {
    UpdatedInput: ({ value }) => ({
      model: modifyFields(model, { input: () => value }),
    }),
    SubmittedPrompt: () => ({ model: startTurn(model, model.input) }),
    ClickedSuggestion: ({ prompt }) => ({ model: startTurn(model, prompt) }),
    ClickedCancel: () => ({
      model: modifyFields(endRunningTurn(model, 'Cancelled'), {
        chat: () => Chat.Idle(),
      }),
    }),
    ClickedRetry: () =>
      Option.match(lastPrompt(model), {
        onNone: () => ({ model }),
        onSome: prompt => ({ model: startTurn(model, prompt) }),
      }),
    ClickedAnswer: ({ answer }) =>
      Chat.match(model.chat, {
        NeedsYou: ({ turnId }) => ({
          model: modifyFields(model, {
            chat: () => Chat.Waiting({ turnId, patience: 'Fresh' }),
            turns: modifyTurn(turnId, turn =>
              modifyFields(turn, {
                prompt: prompt => `${prompt} → ${answer}`,
                script: () => followUpScript(answer),
              }),
            ),
          }),
        }),
        Idle: () => ({ model }),
        Waiting: () => ({ model }),
        Streaming: () => ({ model }),
        ToolRunning: () => ({ model }),
        Failed: () => ({ model }),
      }),
    SelectedNetwork: ({ network }) => {
      const switched = modifyFields(model, { network: () => network })
      return network === 'Offline' && runningTurnId(model.chat) !== NO_TURN
        ? {
            model: modifyFields(endRunningTurn(switched, 'Failed'), {
              chat: () =>
                Chat.Failed({ turnId: runningTurnId(model.chat), reason: 'You went offline' }),
            }),
          }
        : { model: switched }
    },
    ClickedBuddy: () => ({
      model: modifyFields(model, {
        petting: () => 'Petted' as const,
        pets: Number.increment,
      }),
    }),
    CalmedDown: () => ({
      model: modifyFields(model, { petting: () => 'Calm' as const }),
    }),
    ClickedTryScenario: ({ chapter }) =>
      Option.match(scenarioFor(chapter), {
        onNone: () =>
          chapter === 'pet'
            ? {
                model: modifyFields(model, {
                  petting: () => 'Petted' as const,
                  pets: Number.increment,
                }),
              }
            : { model },
        onSome: scenario => {
          const prepared = modifyFields(model, { network: () => scenario.network })
          return {
            model: startTurn(prepared, scenario.prompt),
            commands: Array.fromOption(
              Option.map(scenario.maybeSecondPrompt, prompt =>
                WaitBeforeSecondPrompt({ prompt }),
              ),
            ),
          }
        },
      }),
    CompletedWaitBeforeSecondPrompt: ({ prompt }) => ({
      model: startTurn(model, prompt),
    }),
    ClickedClearTrace: () => ({
      model: modifyFields(model, { trace: () => [] }),
    }),
    EnteredChapter: ({ chapter }) => ({
      model: modifyFields(model, { activeChapter: () => chapter }),
    }),
    ReceivedToken: ({ turnId, text, elapsedMs }) =>
      isCurrent(model, turnId)
        ? {
            model: modifyFields(model, {
              chat: () => Chat.Streaming({ turnId }),
              turns: modifyTurn(turnId, turn =>
                modifyFields(turn, {
                  reply: reply => `${reply}${text}`,
                  tokens: Number.increment,
                  maybeFirstTokenMs: maybeFirst =>
                    Option.orElse(maybeFirst, () => Option.some(elapsedMs)),
                }),
              ),
            }),
          }
        : {
            model: modifyFields(model, { staleTokensDropped: Number.increment }),
          },
    StartedTool: ({ turnId, tool }) => ({
      model: isCurrent(model, turnId)
        ? modifyFields(model, { chat: () => Chat.ToolRunning({ turnId, tool }) })
        : model,
    }),
    AskedUser: ({ turnId, question, options }) => ({
      model: isCurrent(model, turnId)
        ? modifyFields(model, {
            chat: () => Chat.NeedsYou({ turnId, question, options }),
          })
        : model,
    }),
    CompletedReply: ({ turnId, elapsedMs }) => ({
      model: isCurrent(model, turnId)
        ? modifyFields(model, {
            chat: () => Chat.Idle(),
            turns: modifyTurn(turnId, turn =>
              modifyFields(turn, {
                outcome: () => 'Answered' as const,
                maybeTotalMs: () => Option.some(elapsedMs),
              }),
            ),
          })
        : model,
    }),
    FailedReply: ({ turnId, reason }) => ({
      model: isCurrent(model, turnId)
        ? modifyFields(endRunningTurn(model, 'Failed'), {
            chat: () => Chat.Failed({ turnId, reason }),
          })
        : model,
    }),
    ElapsedPatience: ({ turnId }) => ({
      model:
        waitingTurnId(model.chat) === turnId
          ? modifyFields(model, {
              chat: () => Chat.Waiting({ turnId, patience: 'Long' }),
            })
          : model,
    }),
    TimedOutWaiting: ({ turnId }) => ({
      model:
        waitingTurnId(model.chat) === turnId
          ? modifyFields(endRunningTurn(model, 'TimedOut'), {
              chat: () => Chat.Failed({ turnId, reason: 'No first token after 9 s' }),
            })
          : model,
    }),
  })

// TRACE

const QUIET_TAGS: ReadonlyArray<Message['_tag']> = ['UpdatedInput', 'EnteredChapter']

export const traceNote = (before: Model, message: Message): string =>
  Match.value(message).pipe(
    Match.withReturnType<string>(),
    Match.tag('ReceivedToken', ({ turnId, text, elapsedMs }) =>
      isCurrent(before, turnId)
        ? `#${turnId} "${String.trim(text)}" +${elapsedMs} ms`
        : `#${turnId} dropped: turn is no longer running`,
    ),
    Match.tag('StartedTool', ({ turnId, tool }) => `#${turnId} ${tool}`),
    Match.tag('AskedUser', ({ turnId, question }) => `#${turnId} ${question}`),
    Match.tag('CompletedReply', ({ turnId, elapsedMs }) => `#${turnId} done in ${elapsedMs} ms`),
    Match.tag('FailedReply', ({ turnId, reason }) => `#${turnId} ${reason}`),
    Match.tag('ElapsedPatience', ({ turnId }) => `#${turnId} no token yet after 2.5 s`),
    Match.tag('TimedOutWaiting', ({ turnId }) => `#${turnId} gave up after 9 s`),
    Match.tag('ClickedAnswer', ({ answer }) => answer),
    Match.tag('ClickedSuggestion', ({ prompt }) => prompt),
    Match.tag('CompletedWaitBeforeSecondPrompt', ({ prompt }) => prompt),
    Match.tag('SelectedNetwork', ({ network }) => network),
    Match.tag('ClickedTryScenario', ({ chapter }) => chapter),
    Match.orElse(() => ''),
  )

export const update = (model: Model, message: Message): UpdateReturn => {
  const result = updateChat(model, message)
  if (Array.contains(QUIET_TAGS, message._tag)) {
    return result
  }
  const traced = modifyFields(result.model, {
    trace: trace =>
      pipe(
        trace,
        Array.prepend({ id: model.nextTraceId, tag: message._tag, note: traceNote(model, message) }),
        Array.take(TRACE_LIMIT),
      ),
    nextTraceId: Number.increment,
  })
  return result.commands === undefined
    ? { model: traced }
    : { model: traced, commands: result.commands }
}
