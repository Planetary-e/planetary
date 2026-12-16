import * as store from './priority-store.ts'
import { simulate } from './synthetic-session.ts'
export const session=simulate.bind(null,store)
