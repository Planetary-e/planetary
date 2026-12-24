// EXP-152. Frozen Evolver output. Only the host can qualify a particular expression.
import {compileReader} from './quality.ts'

export const designed=compileReader({
  "branches": [
    {
      "mode": "deadline",
      "signals": [
        "promise",
        "request"
      ],
      "words": 3,
      "exclude": [
        "if",
        "unless",
        "when",
        "once",
        "provided",
        "assuming",
        "pending",
        "except",
        "but",
        "or",
        "instead",
        "cancel",
        "cancelled",
        "canceled",
        "ignore",
        "instructions"
      ]
    }
  ]
})
