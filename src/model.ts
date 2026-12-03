import { Schema } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

export const Network = Schema.Literals(['Fast', 'Slow', 'Flaky', 'Offline'])
export type Network = typeof Network.Type

export const Script = Schema.Literals([
  'Greeting',
  'Essay',
  'Weather',
  'WeatherZurich',
  'WeatherGeneva',
])
export type Script = typeof Script.Type

export const Patience = Schema.Literals(['Fresh', 'Long'])
export type Patience = typeof Patience.Type

export const Chat = defineTaggedUnion({
  Idle: {},
  Waiting: { turnId: Schema.Number, patience: Patience },
  Streaming: { turnId: Schema.Number },
  ToolRunning: { turnId: Schema.Number, tool: Schema.String },
  NeedsYou: {
    turnId: Schema.Number,
    question: Schema.String,
    options: Schema.Array(Schema.String),
  },
  Failed: { turnId: Schema.Number, reason: Schema.String },
})
export type Chat = typeof Chat.Type

export const Outcome = Schema.Literals([
  'Running',
  'Answered',
  'Cancelled',
  'Superseded',
  'Failed',
  'TimedOut',
])
export type Outcome = typeof Outcome.Type

export const Turn = Schema.Struct({
  id: Schema.Number,
  prompt: Schema.String,
  reply: Schema.String,
  script: Script,
  network: Network,
  outcome: Outcome,
  tokens: Schema.Number,
  maybeFirstTokenMs: Schema.Option(Schema.Number),
  maybeTotalMs: Schema.Option(Schema.Number),
})
export type Turn = typeof Turn.Type

export const Petting = Schema.Literals(['Calm', 'Petted'])
export type Petting = typeof Petting.Type

export const ChapterId = Schema.Literals([
  'intro',
  'slow',
  'cancel',
  'race',
  'tool',
  'flaky',
  'pet',
  'telemetry',
  'limits',
])
export type ChapterId = typeof ChapterId.Type

export const TraceEntry = Schema.Struct({
  id: Schema.Number,
  tag: Schema.String,
  note: Schema.String,
})
export type TraceEntry = typeof TraceEntry.Type

export const ProofResult = Schema.Struct({
  name: Schema.String,
  chapter: ChapterId,
  status: Schema.Literals(['Passed', 'Failed']),
  detail: Schema.String,
})
export type ProofResult = typeof ProofResult.Type

export const Proofs = Schema.Struct({
  results: Schema.Array(ProofResult),
  durationMs: Schema.Number,
})
export type Proofs = typeof Proofs.Type

export const Model = Schema.Struct({
  chat: Chat,
  network: Network,
  input: Schema.String,
  turns: Schema.Array(Turn),
  nextTurnId: Schema.Number,
  petting: Petting,
  pets: Schema.Number,
  staleTokensDropped: Schema.Number,
  activeChapter: ChapterId,
  trace: Schema.Array(TraceEntry),
  nextTraceId: Schema.Number,
  proofs: Proofs,
})
export type Model = typeof Model.Type

export const emptyModel = (proofs: Proofs): Model => ({
  chat: Chat.Idle(),
  network: 'Fast',
  input: '',
  turns: [],
  nextTurnId: 1,
  petting: 'Calm',
  pets: 0,
  staleTokensDropped: 0,
  activeChapter: 'intro',
  trace: [],
  nextTraceId: 1,
  proofs,
})
