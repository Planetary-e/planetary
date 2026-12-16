export const reviewOrder = {
  local: 'Check my evidence first',
  peer: 'Check the contributor’s evidence first'
} as const

export function savedOrder(text?: string) {
  return text === reviewOrder.peer ? 'peer' : text === reviewOrder.local ? 'local' : undefined
}
