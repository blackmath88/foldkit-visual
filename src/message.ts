import { Schema } from 'effect'
import { defineMessageUnion } from 'foldkit/message'

import { ChapterId, Network } from './model'

export const Message = defineMessageUnion({
  UpdatedInput: { value: Schema.String },
  SubmittedPrompt: {},
  ClickedSuggestion: { prompt: Schema.String },
  ClickedCancel: {},
  ClickedRetry: {},
  ClickedAnswer: { answer: Schema.String },
  SelectedNetwork: { network: Network },
  ClickedBuddy: {},
  ClickedTryScenario: { chapter: ChapterId },
  ClickedClearTrace: {},
  EnteredChapter: { chapter: ChapterId },
  ReceivedToken: {
    turnId: Schema.Number,
    text: Schema.String,
    elapsedMs: Schema.Number,
  },
  StartedTool: { turnId: Schema.Number, tool: Schema.String },
  AskedUser: {
    turnId: Schema.Number,
    question: Schema.String,
    options: Schema.Array(Schema.String),
  },
  CompletedReply: { turnId: Schema.Number, elapsedMs: Schema.Number },
  FailedReply: { turnId: Schema.Number, reason: Schema.String },
  ElapsedPatience: { turnId: Schema.Number },
  TimedOutWaiting: { turnId: Schema.Number },
  CalmedDown: {},
  CompletedWaitBeforeSecondPrompt: { prompt: Schema.String },
})
export type Message = typeof Message.Type
