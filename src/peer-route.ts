import { isIPv4 } from 'node:net'
import { requireThat } from './policy.ts'

export const loopback = '127.0.0.1'

// This is the adviser's address at both ends. No names to resolve, wildcard
// listeners, public destinations, URL credentials or automatic redirects.
export function checkAddress(value: unknown): asserts value is string {
  requireThat(typeof value === 'string' && isIPv4(value), 'Use a literal private IPv4 address.')
  const [first, second] = value.split('.').map(Number)
  requireThat(value === loopback || first === 10 || (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168), 'Choose loopback or a private network address.')
}

export function routeEnabled(address?: string, enabled = process.env.PLANETARY_PRIVATE_NETWORK === '1') {
  return address === undefined || address === loopback || enabled
}

export function peerHost(address?: string, enabled?: boolean) {
  if (address === undefined) return loopback
  checkAddress(address)
  requireThat(routeEnabled(address, enabled), 'Private routes require an explicit --private-network launch.')
  return address
}
