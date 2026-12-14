import { checkedBanks, dialogueBanks } from './dialogue-corpus.mjs'

const frozen = {
  a: '20c03346f6c6f8a827f8cc1ef3215fc3024323de63950f1a4cf3fca2a477bfb0',
  b: '0265665dacbd838f249dd47cf032fc57e9a8634beb22f4e66b1a9159d6f4bbfb',
  c: '3cb248eb858ff3e85076613e1b8bff02ce791ddf2d847df2132fec321c81de3e'
}

export function reasonBanks() {
  return checkedBanks('reason', frozen, 80, 300, 250, 250, dialogueBanks())
}
