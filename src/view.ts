import { Array, Option, String, pipe } from 'effect'
import type { Document, Html, HtmlBuilder } from 'foldkit/html'

import moodSource from './buddy/mood.ts?raw'
import { type Mood, moodLabel, moodOf } from './buddy/mood'
import { type Run, SPRITE_SIZE, spriteRuns } from './buddy/sprite'
import { CHAPTERS, type Chapter } from './chapters'
import { median } from './domain'
import { Message } from './message'
import { Chat, type Model, type Network, type Turn } from './model'
import casesSource from './proof/cases.ts?raw'

// SOURCE SNIPPETS

const between = (source: string, from: string, until: string): string =>
  pipe(
    String.indexOf(from)(source),
    Option.match({
      onNone: () => '',
      onSome: start =>
        pipe(
          String.slice(start)(source),
          rest =>
            pipe(
              String.indexOf(until)(rest),
              Option.match({
                onNone: () => rest,
                onSome: end => String.slice(0, end)(rest),
              }),
            ),
          String.trimEnd,
        ),
    }),
  )

const MOOD_SNIPPET = between(moodSource, 'export const moodOf', 'export const moodLabel')

const caseSnippet = (name: string): string =>
  pipe(between(casesSource, `name: '${name}'`, '\n  },\n'), snippet => `{\n    ${snippet}\n  }`)

// SPRITE

const runView = (run: Run, h: HtmlBuilder<Message>): Html =>
  h.rect([
    h.X(`${run.column}`),
    h.Y(`${run.row}`),
    h.Width(`${run.length}`),
    h.Height('1'),
    h.Class(`px px-${run.kind}`),
  ])

export const spriteView = (
  mood: Mood,
  speakingFrame: number,
  size: string,
  h: HtmlBuilder<Message>,
): Html =>
  h.svg(
    [
      h.ViewBox(`0 0 ${SPRITE_SIZE} ${SPRITE_SIZE}`),
      h.ShapeRendering('crispEdges'),
      h.Class(`sprite sprite--${mood} sprite--${size}`),
      h.AriaHidden(true),
    ],
    Array.map(spriteRuns(mood, speakingFrame), run => runView(run, h)),
  )

const speakingFrameOf = (model: Model): number =>
  pipe(
    Array.last(model.turns),
    Option.match({ onNone: () => 0, onSome: turn => turn.tokens }),
  )

// STAGE

const NETWORKS: ReadonlyArray<Network> = ['Fast', 'Slow', 'Flaky', 'Offline']

const networkView = (model: Model, h: HtmlBuilder<Message>): Html =>
  h.div(
    [h.Class('segmented'), h.Role('group'), h.AriaLabel('Simulated network')],
    Array.map(NETWORKS, network =>
      h.button(
        [
          h.Type('button'),
          h.Class('segmented__option'),
          h.AriaPressed(model.network === network ? 'true' : 'false'),
          h.OnClick(Message.SelectedNetwork({ network })),
        ],
        [network],
      ),
    ),
  )

const outcomeLabel = (turn: Turn): string =>
  turn.outcome === 'Running' ? '' : turn.outcome

const turnView = (turn: Turn, h: HtmlBuilder<Message>): Html =>
  h.keyed('li')(
    `${turn.id}`,
    [h.Class(`turn turn--${String.toLowerCase(turn.outcome)}`)],
    [
      h.p([h.Class('turn__prompt')], [turn.prompt]),
      String.isEmpty(turn.reply)
        ? h.empty
        : h.p([h.Class('turn__reply')], [turn.reply]),
      String.isEmpty(outcomeLabel(turn))
        ? h.empty
        : h.span([h.Class('turn__outcome')], [outcomeLabel(turn)]),
    ],
  )

const chatActionsView = (model: Model, h: HtmlBuilder<Message>): Html =>
  Chat.match(model.chat, {
    NeedsYou: ({ question, options }) =>
      h.div(
        [h.Class('ask')],
        [
          h.p([h.Class('ask__question')], [question]),
          h.div(
            [h.Class('ask__options')],
            Array.map(options, option =>
              h.button(
                [
                  h.Type('button'),
                  h.Class('button'),
                  h.OnClick(Message.ClickedAnswer({ answer: option })),
                ],
                [option],
              ),
            ),
          ),
        ],
      ),
    Failed: ({ reason }) =>
      h.div(
        [h.Class('ask ask--failed')],
        [
          h.p([h.Class('ask__question')], [reason]),
          h.button(
            [h.Type('button'), h.Class('button'), h.OnClick(Message.ClickedRetry())],
            ['Retry'],
          ),
        ],
      ),
    Idle: () => h.empty,
    Waiting: () => h.empty,
    Streaming: () => h.empty,
    ToolRunning: () => h.empty,
  })

const isBusy = (model: Model): boolean =>
  Chat.match(model.chat, {
    Idle: () => false,
    Waiting: () => true,
    Streaming: () => true,
    ToolRunning: () => true,
    NeedsYou: () => true,
    Failed: () => false,
  })

const composerView = (model: Model, h: HtmlBuilder<Message>): Html =>
  h.form(
    [h.Class('composer'), h.OnSubmit(Message.SubmittedPrompt())],
    [
      h.label([h.For('prompt'), h.Class('visually-hidden')], ['Message Sprig']),
      h.input([
        h.Id('prompt'),
        h.Class('composer__input'),
        h.Placeholder(model.network === 'Offline' ? 'You are offline' : 'Message Sprig…'),
        h.Value(model.input),
        h.OnInput(value => Message.UpdatedInput({ value })),
      ]),
      isBusy(model)
        ? h.button(
            [h.Type('button'), h.Class('button button--stop'), h.OnClick(Message.ClickedCancel())],
            ['Stop'],
          )
        : h.button([h.Type('submit'), h.Class('button button--send')], ['Send']),
    ],
  )

const traceView = (model: Model, h: HtmlBuilder<Message>): Html =>
  h.section(
    [h.Class('panel'), h.AriaLabel('Message trace')],
    [
      h.div(
        [h.Class('panel__head')],
        [
          h.h3([h.Class('panel__title')], ['Message trace']),
          h.button(
            [h.Type('button'), h.Class('link-button'), h.OnClick(Message.ClickedClearTrace())],
            ['clear'],
          ),
        ],
      ),
      Array.match(model.trace, {
        onEmpty: () => h.p([h.Class('panel__empty')], ['Every Message that changes Sprig will appear here.']),
        onNonEmpty: entries =>
          h.ol(
            [h.Class('trace')],
            Array.map(entries, entry =>
              h.keyed('li')(
                `${entry.id}`,
                [h.Class('trace__entry')],
                [
                  h.code([h.Class('trace__tag')], [entry.tag]),
                  h.span([h.Class('trace__note')], [entry.note]),
                ],
              ),
            ),
          ),
      }),
    ],
  )

const msLabel = (maybeMs: Option.Option<number>): string =>
  Option.match(maybeMs, { onNone: () => '–', onSome: ms => `${ms} ms` })

const telemetryView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const firstTokens = Array.getSomes(Array.map(model.turns, turn => turn.maybeFirstTokenMs))
  const cancelled = Array.length(
    Array.filter(model.turns, turn => turn.outcome === 'Cancelled' || turn.outcome === 'Superseded'),
  )
  return h.section(
    [h.Class('panel'), h.AriaLabel('Telemetry')],
    [
      h.div([h.Class('panel__head')], [h.h3([h.Class('panel__title')], ['Telemetry'])]),
      h.dl(
        [h.Class('stats')],
        [
          h.div([], [h.dt([], ['median first token']), h.dd([], [msLabel(median(firstTokens))])]),
          h.div([], [h.dt([], ['stopped or superseded']), h.dd([], [`${cancelled}`])]),
          h.div([], [h.dt([], ['late tokens dropped']), h.dd([], [`${model.staleTokensDropped}`])]),
          h.div([], [h.dt([], ['pets']), h.dd([], [`${model.pets}`])]),
        ],
      ),
      Array.match(model.turns, {
        onEmpty: () => h.empty,
        onNonEmpty: turns =>
          h.table(
            [h.Class('turns-table')],
            [
              h.thead(
                [],
                [
                  h.tr(
                    [],
                    [
                      h.th([], ['#']),
                      h.th([], ['first token']),
                      h.th([], ['total']),
                      h.th([], ['tokens']),
                      h.th([], ['outcome']),
                    ],
                  ),
                ],
              ),
              h.tbody(
                [],
                Array.map(Array.reverse(turns), turn =>
                  h.keyed('tr')(
                    `${turn.id}`,
                    [],
                    [
                      h.td([], [`${turn.id}`]),
                      h.td([], [msLabel(turn.maybeFirstTokenMs)]),
                      h.td([], [msLabel(turn.maybeTotalMs)]),
                      h.td([], [`${turn.tokens}`]),
                      h.td([], [turn.outcome]),
                    ],
                  ),
                ),
              ),
            ],
          ),
      }),
    ],
  )
}

const stageView = (model: Model, h: HtmlBuilder<Message>): Html => {
  const mood = moodOf(model)
  return h.aside(
    [h.Class('stage'), h.AriaLabel('Live demo')],
    [
      h.div(
        [h.Class('stage__card')],
        [
          h.div(
            [h.Class('stage__buddy')],
            [
              h.button(
                [
                  h.Type('button'),
                  h.Class('buddy-button'),
                  h.AriaLabel(`${moodLabel(mood)}. Pet Sprig.`),
                  h.OnClick(Message.ClickedBuddy()),
                ],
                [spriteView(mood, speakingFrameOf(model), 'stage', h)],
              ),
              h.div(
                [h.Class('stage__status')],
                [
                  h.code([h.Class('mood-chip')], [`mood: ${mood}`]),
                  h.p([h.Class('stage__label'), h.AriaLive('polite')], [moodLabel(mood)]),
                ],
              ),
            ],
          ),
          networkView(model, h),
          Array.match(model.turns, {
            onEmpty: () => h.p([h.Class('panel__empty')], ['No messages yet. Use a “Try it” button or type below.']),
            onNonEmpty: turns =>
              h.ol([h.Class('transcript'), h.AriaLabel('Conversation')], Array.map(Array.takeRight(turns, 3), turn => turnView(turn, h))),
          }),
          chatActionsView(model, h),
          composerView(model, h),
        ],
      ),
      traceView(model, h),
      telemetryView(model, h),
    ],
  )
}

// CHAPTERS

const proofsForChapter = (model: Model, chapter: Chapter) =>
  Array.filter(model.proofs.results, result => result.chapter === chapter.id)

const proofView = (model: Model, chapter: Chapter, h: HtmlBuilder<Message>): Html =>
  Array.match(proofsForChapter(model, chapter), {
    onEmpty: () => h.empty,
    onNonEmpty: results =>
      h.div(
        [h.Class('proof')],
        [
          h.p([h.Class('proof__head')], ['Tested just now, in your browser']),
          h.ul(
            [h.Class('proof__list')],
            Array.map(results, result =>
              h.keyed('li')(
                result.name,
                [h.Class(`proof__item proof__item--${String.toLowerCase(result.status)}`)],
                [
                  h.details(
                    [],
                    [
                      h.summary(
                        [],
                        [
                          h.span([h.Class('proof__mark'), h.AriaHidden(true)], [result.status === 'Passed' ? '✓' : '✗']),
                          `${result.name}`,
                          result.status === 'Passed' ? '' : ` — ${result.detail}`,
                        ],
                      ),
                      h.pre([h.Class('code')], [h.code([], [caseSnippet(result.name)])]),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
  })

const chapterView = (model: Model, chapter: Chapter, h: HtmlBuilder<Message>): Html =>
  h.keyed('section')(
    chapter.id,
    [
      h.Id(chapter.id),
      h.Class(model.activeChapter === chapter.id ? 'chapter chapter--active' : 'chapter'),
    ],
    [
      h.p([h.Class('chapter__number')], [chapter.number]),
      h.h2([h.Class('chapter__title')], [chapter.title]),
      ...Array.map(chapter.paragraphs, paragraph => h.p([h.Class('chapter__text')], [paragraph])),
      chapter.id === 'intro' ? h.pre([h.Class('code')], [h.code([], [MOOD_SNIPPET])]) : h.empty,
      String.isEmpty(chapter.tryLabel)
        ? h.empty
        : h.div(
            [h.Class('try')],
            [
              h.button(
                [
                  h.Type('button'),
                  h.Class('button button--try'),
                  h.OnClick(Message.ClickedTryScenario({ chapter: chapter.id })),
                ],
                [`Try it: ${chapter.tryLabel}`],
              ),
              h.p([h.Class('try__watch')], [chapter.watch]),
            ],
          ),
      proofView(model, chapter, h),
    ],
  )

const proofSummary = (model: Model): string => {
  const passed = Array.length(Array.filter(model.proofs.results, result => result.status === 'Passed'))
  return `${passed} of ${Array.length(model.proofs.results)} story tests passed in your browser in ${model.proofs.durationMs.toFixed(1)} ms`
}

export const view = (model: Model, h: HtmlBuilder<Message>): Document => ({
  title: 'A buddy that can’t lie · Foldkit',
  body: h.div(
    [h.Class('page')],
    [
      h.header(
        [h.Class('hero')],
        [
          h.div(
            [h.Class('hero__text')],
            [
              h.p([h.Class('eyebrow')], ['Foldkit · Effect · pixel art']),
              h.h1([h.Class('hero__title')], ['A buddy that can’t lie']),
              h.p(
                [h.Class('hero__lead')],
                [
                  'A chat companion whose face is a pure function of the chat state. Scroll, press the buttons, try to make it lie. Every scenario on this page is also a test, and those tests just ran in your browser.',
                ],
              ),
              h.p([h.Class('hero__proof')], [proofSummary(model)]),
            ],
          ),
          h.div([h.Class('hero__sprite')], [spriteView(moodOf(model), speakingFrameOf(model), 'hero', h)]),
        ],
      ),
      h.div(
        [h.Class('layout')],
        [
          h.main([h.Class('chapters')], Array.map(CHAPTERS, chapter => chapterView(model, chapter, h))),
          stageView(model, h),
        ],
      ),
      h.footer(
        [h.Class('footer')],
        [
          h.p(
            [],
            [
              'Built with Foldkit 0.170 and Effect 4.1. Sprig is original pixel art. Weather answers are demo data. Source: ',
              h.a([h.Href('https://github.com/blackmath88/foldkit-visual'), h.Rel('noopener')], ['blackmath88/foldkit-visual']),
              '.',
            ],
          ),
        ],
      ),
    ],
  ),
})
