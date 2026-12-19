import type { ChannelView, Command } from './contracts.ts'
import type { Identity } from './identity.ts'
import type { store } from './storage.ts'
import type { Collaboration } from './transport.ts'

export function startRelay(root: string, checkout: string, dependencies?: string, deferred?: boolean, general?: boolean): Promise<{
  settings: string, close(): Promise<void>
}>
export function browserRoute(local: ReturnType<typeof store>, identity: Identity | undefined,
  name: string, settings: string): Promise<{
  peer: Collaboration
  view(): ChannelView
  checkWork(): Promise<void>
  tick(reservedReads?: number): Promise<void>
  command(command: Command, receiveUntil?: number): Promise<boolean>
  stop(): Promise<void>
  stopped(): boolean
}>
