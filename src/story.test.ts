import { Array } from 'effect'
import { describe, test } from 'vitest'

import { cases } from './proof/cases'

describe('a buddy that cannot lie', () => {
  Array.forEach(cases, proof => {
    test(proof.name, proof.run)
  })
})
