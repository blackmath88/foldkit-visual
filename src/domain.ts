import { Array, Option, pipe } from 'effect'

import { Chat, type Model, type Turn } from './model'

export const NO_TURN = -1

export const runningTurnId = (chat: Chat): number =>
  Chat.match(chat, {
    Idle: () => NO_TURN,
    Waiting: ({ turnId }) => turnId,
    Streaming: ({ turnId }) => turnId,
    ToolRunning: ({ turnId }) => turnId,
    NeedsYou: ({ turnId }) => turnId,
    Failed: () => NO_TURN,
  })

export const streamingTurnId = (chat: Chat): number =>
  Chat.match(chat, {
    Idle: () => NO_TURN,
    Waiting: ({ turnId }) => turnId,
    Streaming: ({ turnId }) => turnId,
    ToolRunning: ({ turnId }) => turnId,
    NeedsYou: () => NO_TURN,
    Failed: () => NO_TURN,
  })

export const waitingTurnId = (chat: Chat): number =>
  Chat.match(chat, {
    Idle: () => NO_TURN,
    Waiting: ({ turnId }) => turnId,
    Streaming: () => NO_TURN,
    ToolRunning: () => NO_TURN,
    NeedsYou: () => NO_TURN,
    Failed: () => NO_TURN,
  })

export const findTurn = (model: Model, turnId: number): Option.Option<Turn> =>
  pipe(
    model.turns,
    Array.findFirst(turn => turn.id === turnId),
  )

export const median = (values: ReadonlyArray<number>): Option.Option<number> =>
  pipe(
    Array.sort(values, (left: number, right: number) =>
      left < right ? -1 : left > right ? 1 : 0,
    ),
    sorted => Array.get(sorted, Math.floor(Array.length(sorted) / 2)),
  )
