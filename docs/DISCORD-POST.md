# Discord post draft (#showcase or similar)

> Not posted. Before posting: make `blackmath88/foldkit-visual` public, deploy the demo, and merge the blog post with `review: true` removed. Then replace the links below.

---

**A pixel buddy in front of a chat, and why its state lives in Foldkit**

I gave a chat UI a 16×16 pixel companion called Sprig. When a buddy can look like it's thinking, it can also look like it's thinking while nothing is happening. A face that is wrong is worse than no face.

So Sprig has no state of its own. `moodOf(model)` is a pure function over the chat's tagged union, and the sprite is native SVG rects.

What I found worth showing:

- **Stop is a Model change, not an AbortController.** The token stream is a Subscription keyed on the running turn. When you cancel, the dependencies change and the runtime interrupts the stream.
- **Two prompts in a row.** The first turn is superseded and its stream dies. A guard counts late tokens, and the page shows that counter (it stays at 0).
- **Time is Messages.** `ElapsedPatience` comes at 2.5 s and `TimedOutWaiting` at 9 s. The story tests just send them.
- **The scenarios are the tests, and they run in your browser.** The 8 `foldkit/story` cases run through startup Flags when the page loads, and the headline shows "8 of 8 passed in ~4 ms". The stream itself is tested with Effect's `TestClock`.

Demo (scrolly explainer, press the buttons and try to make Sprig lie): <DEMO_URL>
Write-up: <BLOG_URL>
Source: <REPO_URL>

Two gaps I hit, in case they are useful:
1. Canvas has no bitmap or pixel-buffer shape and repaints fully on every patch. That is fine for a sprite. A dense, dithered scene has to go into a Mount.
2. Mounts don't run in scene tests, so an embedded engine needs its own test harness.

Feedback welcome, especially on the Subscription-as-stream-owner pattern and on whether running story tests via Flags is a reasonable trick or abuse 🙂
