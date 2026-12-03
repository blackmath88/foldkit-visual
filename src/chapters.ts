import { Array } from 'effect'

import type { ChapterId } from './model'

export type Chapter = Readonly<{
  id: ChapterId
  number: string
  title: string
  paragraphs: ReadonlyArray<string>
  tryLabel: string
  watch: string
}>

export const CHAPTERS: ReadonlyArray<Chapter> = [
  {
    id: 'intro',
    number: '01',
    title: 'A face that is computed, not managed',
    paragraphs: [
      'Sprig is a 16 × 16 pixel character in front of a chat. It looks like decoration. It is actually a status display, and a status display that is wrong is worse than none.',
      'So Sprig has no state of its own. Its face is the result of one pure function, moodOf(chat), over the chat state in the Model. Nothing else can make it frown or smile, so it cannot drift away from what the chat is really doing.',
    ],
    tryLabel: 'Say hi',
    watch: 'Watch the face go thinking → speaking → idle, and every step appear in the message trace.',
  },
  {
    id: 'slow',
    number: '02',
    title: 'When the answer is slow',
    paragraphs: [
      'The network is set to slow: the first token takes 4.2 seconds. After 2.5 seconds without a token, Sprig starts to sweat. After 9 seconds it would give up and say so, instead of thinking forever.',
      'Time is not a setTimeout hidden in a component. It is two Messages, ElapsedPatience and TimedOutWaiting, emitted by a Subscription that exists only while a turn is waiting. In the tests below, nine seconds pass in a few microseconds.',
    ],
    tryLabel: 'Ask on a slow network',
    watch: 'thinking → pondering (sweat drop) → speaking. The trace shows the first token at +4200 ms.',
  },
  {
    id: 'cancel',
    number: '03',
    title: 'When you change your mind',
    paragraphs: [
      'Ask for the long answer, then press Stop while Sprig is talking.',
      'The reply stream belongs to a Subscription whose dependencies are read from the Model: which turn is running, with which script. Stop changes the Model, the dependencies become “no turn”, and the runtime interrupts the stream. There is no AbortController to remember and no cleanup function to forget.',
    ],
    tryLabel: 'Ask for the long answer',
    watch: 'Press Stop mid-sentence. The reply freezes, the face returns to idle, and no further token arrives.',
  },
  {
    id: 'race',
    number: '04',
    title: 'Two messages in a row',
    paragraphs: [
      'This scenario sends the long question and, 0.7 seconds later, a second one: “Actually, just say hi.” In many chat UIs, the first stream keeps writing into the screen, or its last token overwrites the second answer.',
      'Here the second prompt supersedes the first turn in update. The stream for turn 1 is interrupted because the Model no longer asks for it, and a fresh stream starts for turn 2. A guard counts any late token that still arrives. It stays at zero.',
    ],
    tryLabel: 'Send two prompts',
    watch: 'Turn 1 is marked Superseded, turn 2 answers, and “late tokens dropped” stays at 0.',
  },
  {
    id: 'tool',
    number: '05',
    title: 'Working, then asking',
    paragraphs: [
      'A weather question makes the assistant run a tool and then ask which lake you mean. Sprig shows a spanner while the tool runs and a question mark when it needs you.',
      'While Sprig waits for your answer, no stream runs at all, because the Model is in NeedsYou. Your answer changes the turn’s script, and that change is what starts the follow-up stream.',
    ],
    tryLabel: 'Ask about the weather',
    watch: 'working (spanner) → asking (question mark). Pick a lake to continue.',
  },
  {
    id: 'flaky',
    number: '06',
    title: 'When the network drops',
    paragraphs: [
      'On the flaky setting, the connection drops after four tokens. Sprig shows oops and offers a retry. Switch the network to offline and Sprig rests. A prompt sent while offline is not pretended to be sent.',
      'Every one of these paths is a Message the update function handles. A forgotten state fails to compile, because the chat state is a tagged union and every match is exhaustive.',
    ],
    tryLabel: 'Ask on a flaky network',
    watch: 'speaking → oops after four tokens. Switch to fast and press Retry.',
  },
  {
    id: 'pet',
    number: '07',
    title: 'It is a button, not a picture',
    paragraphs: [
      'Click Sprig, or tab to it and press Enter. It is a real button with a label that names its current mood, and a live region announces changes to screen readers. The pixels themselves are hidden from assistive technology.',
      'The sprite is drawn natively: a pure function turns the mood into a 16 × 16 grid, the grid into merged runs, and the runs into SVG rects. While speaking, the mouth moves with the token count, not with a timer.',
    ],
    tryLabel: 'Pet Sprig',
    watch: 'delighted for 1.4 seconds, then back to idle, without a single timer in the view.',
  },
  {
    id: 'telemetry',
    number: '08',
    title: 'Numbers that fall out of the Messages',
    paragraphs: [
      'The table under the chat is not a separate analytics layer. Time to first token, total time, token count and outcome are recorded in update from the Messages that already exist. The stream measures elapsed time with Effect’s Clock, so tests can control it.',
      'Exporting these as Effect spans and metrics is a small step from here. They carry durations and outcomes only, never message text.',
    ],
    tryLabel: 'Send one more',
    watch: 'A new row appears with its time to first token and outcome.',
  },
  {
    id: 'limits',
    number: '09',
    title: 'What Foldkit does not solve here',
    paragraphs: [
      'Foldkit’s Canvas draws vector shapes and repaints them all on every change. It has no bitmap or pixel-buffer shape. That is fine for Sprig, which is a few dozen rects. A dense, dithered pixel scene with weather particles would have to run as an embedded engine inside a Mount.',
      'Mounts do not run in scene tests, so such an engine needs its own tests. And Foldkit is in beta: minor versions can break things. None of this changes the core point: the part that has to be right, the state, is the part that is easiest to test.',
    ],
    tryLabel: '',
    watch: '',
  },
]

export const CHAPTER_IDS: ReadonlyArray<string> = Array.map(CHAPTERS, chapter => chapter.id)
