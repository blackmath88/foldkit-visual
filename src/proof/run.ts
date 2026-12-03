import { Array, Effect } from 'effect'

import type { ProofResult, Proofs } from '../model'
import { cases } from './cases'

const runCase = (proof: (typeof cases)[number]): ProofResult =>
  Effect.runSync(
    Effect.try(() => proof.run()).pipe(
      Effect.match({
        onFailure: error => ({
          name: proof.name,
          chapter: proof.chapter,
          status: 'Failed' as const,
          detail: `${error.cause}`,
        }),
        onSuccess: () => ({
          name: proof.name,
          chapter: proof.chapter,
          status: 'Passed' as const,
          detail: '',
        }),
      }),
    ),
  )

export const runProofs: Effect.Effect<Proofs> = Effect.sync(() => {
  const startedAt = performance.now()
  const results = Array.map(cases, runCase)
  return { results, durationMs: performance.now() - startedAt }
})
