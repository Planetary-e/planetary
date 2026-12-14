import { checkedBanks, dialogueBanks } from './dialogue-corpus.mjs'
import { reasonBanks } from './reason-corpus.mjs'

const frozen = {
  a: '1ff5d474612c227511f1ccff1e78390fc488a30cb732c6583ed8d1fec0ce9ae3',
  b: 'f1cf4398b4e9744ca63e2917b43c23ab43b1ebe4caeb17e195f3ed41b89ba33f',
  c: 'e91195571ee7dbe8eb25ae31ffbcc7a898ae1c40f2d25e4443363fa6c3131f28'
}

export function beforeBanks() {
  return checkedBanks('before', frozen, 80, 320, 270, 270, [...dialogueBanks(), ...reasonBanks()])
}
