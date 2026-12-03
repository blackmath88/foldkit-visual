# foldkit-visual

The Foldkit integration half of the style library. The framework-free half is [`visual-library`](https://github.com/blackmath88/visual-library).

Its first piece is **“A buddy that can’t lie”**. Sprig is an original 16 × 16 pixel companion in front of a chat, and its face is a pure function of the chat state. The page is a scrollytelling explainer: every scenario on it is also a story test, and the page runs those tests in your browser when it loads.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 16 tests: 8 story, 3 stream (virtual time), 5 sprite
npm run typecheck && npm run lint && npm run build
```

## What it demonstrates

| Scenario | Foldkit / Effect mechanism | Where |
|---|---|---|
| The face cannot drift from the chat | `moodOf(model)` is a pure function over a tagged union | `src/buddy/mood.ts` |
| Slow first token → pondering → timeout | Patience Subscription emits `ElapsedPatience` / `TimedOutWaiting` | `src/subscription.ts` |
| Stop mid-reply | Reply stream is a Subscription keyed by the running turn; the runtime interrupts it when the Model changes | `src/subscription.ts`, `src/update.ts` |
| Two prompts in a row | The second turn supersedes the first; a guard counts late tokens (stays 0) | `src/update.ts` |
| Tool step, then a question | `ToolRunning` / `NeedsYou` states; no stream runs while it waits for you | `src/script.ts` |
| Flaky / offline network | Failure and retry are Messages; offline prompts are refused, not faked | `src/update.ts` |
| Pixel sprite | 16 × 16 grid → merged runs → SVG rects, natively in the view. Mouth moves with the token count | `src/buddy/sprite.ts` |
| Tests | Shared story cases run in Vitest **and** in the page. Stream tests use `TestClock` (60 s of virtual time in milliseconds) | `src/proof/cases.ts`, `src/stream.test.ts` |

## Honest limits

- `Canvas.view` has no bitmap shape, so a dense pixel scene would be an embedded engine in a `Mount`.
- Mounts don't run in scene tests.
- Foldkit is beta.

See the last chapter of the page.

## Status

Prototype, 2026-12-03. Private. Not deployed. The weather answers are demo data. The LLM is a scripted fake with realistic timing.
