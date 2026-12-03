import { Schema, String } from 'effect'

import { Chat, type Model } from '../model'

export const Mood = Schema.Literals([
  'idle',
  'listening',
  'thinking',
  'pondering',
  'speaking',
  'working',
  'asking',
  'oops',
  'resting',
  'delighted',
])
export type Mood = typeof Mood.Type

export const moodOf = (
  model: Pick<Model, 'chat' | 'network' | 'input' | 'petting'>,
): Mood =>
  Chat.match(model.chat, {
    Idle: (): Mood => {
      if (model.network === 'Offline') {
        return 'resting'
      }
      if (model.petting === 'Petted') {
        return 'delighted'
      }
      return String.isNonEmpty(String.trim(model.input)) ? 'listening' : 'idle'
    },
    Waiting: ({ patience }): Mood => (patience === 'Long' ? 'pondering' : 'thinking'),
    Streaming: (): Mood => 'speaking',
    ToolRunning: (): Mood => 'working',
    NeedsYou: (): Mood => 'asking',
    Failed: (): Mood => 'oops',
  })

export const moodLabel = (mood: Mood): string =>
  ({
    idle: 'Buddy is idle',
    listening: 'Buddy is listening while you type',
    thinking: 'Buddy is thinking',
    pondering: 'Buddy is taking longer than usual',
    speaking: 'Buddy is answering',
    working: 'Buddy is running a tool',
    asking: 'Buddy needs your answer',
    oops: 'Something went wrong',
    resting: 'You are offline, Buddy is resting',
    delighted: 'Buddy is delighted',
  })[mood]
