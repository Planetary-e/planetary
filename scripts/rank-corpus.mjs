import assert from 'node:assert/strict'
import { checkedBanks, dialogueBanks } from './dialogue-corpus.mjs'
import { reasonBanks } from './reason-corpus.mjs'
import { beforeBanks } from './before-corpus.mjs'

const frozen = {
  a: '2ab26e13ac5b473ad7a65e77d1e0b5957b430ef8ca58b6b6879b719f8a4e0d93',
  b: '277f6e393d7e14c1cd6a033af147c6ece8972e3f5e9bd743cace9d5a71c7b85b',
  c: '0d4df7d1761a3ae264f66fa1f8847e0e569d15eb4636fbb0e641569d2b7a5312'
}

export function rankBanks() {
  const earlier = [...dialogueBanks(), ...reasonBanks(), ...beforeBanks()]
  const banks = checkedBanks('rank', frozen, 96, 400, 340, 340, earlier)
  for (const { offers, needs } of banks) {
    assert(offers.every(s => s.trim() === s))
    assert(needs.every(({ text, reply }) => text.trim() === text && reply.trim() === reply &&
      text.length + 1 + reply.length <= 500))
  }
  return banks
}
