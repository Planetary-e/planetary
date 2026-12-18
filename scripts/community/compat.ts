import assert from 'node:assert/strict'

// Both versions must be pinned. Keep the published EXP-069 reference immutable.
// verify:community separately requires exact equality of every aggregate.
export function verifyEngine(recorded:string,current:string){
  assert.equal(recorded,'fef737681dbbe6815d59a8d711f7ef5a7f712879ff7fbced16074975b3a432a2')
  assert.equal(current,'5976e340104b5c169e1ac7719844ab646b4f19f13e7d2c7fa7d7fcb6506d3b0c')
}
