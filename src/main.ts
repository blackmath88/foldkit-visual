import type { Runtime } from 'foldkit'

import type { Message } from './message'
import { type Model, Proofs, emptyModel } from './model'

export { Message } from './message'
export { Model } from './model'
export { subscriptions } from './subscription'
export { update } from './update'
export { view } from './view'
export { runProofs as flags } from './proof/run'

export const Flags = Proofs

export const init: Runtime.ApplicationInit<Model, Message, Proofs> = proofs => ({
  model: emptyModel(proofs),
})
