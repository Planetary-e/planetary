import type { Channel, Message } from './mail.ts'

export type Role = 'a' | 'b' | 'c'
export type Offer = { source?: 'resonance-fixture', id: string, summary: string, expires: number }
export type Ask = { id: string, offer: string, size: number, district: District, expires: number }
export type District = 'Riverside' | 'Old Town' | 'North End'
export type Finding = {
  venue: string, capacity: number, access: 'verified' | 'unknown' | 'stairs',
  source: string, recommendation: 'visit' | 'check access' | 'unsuitable'
}
export type Result =
  | { status: 'pending' | 'declined' | 'withdrawn' | 'expired' }
  | { status: 'shared', finding: Finding }
export type Revision = { version: number, source: string, at: number, checkAccess: boolean }
export type Project = {
  id: string, goal: string, question: string, size?: number, district?: District,
  offer?: Offer, searched?: boolean, ask?: Ask, result?: Result, canceled?: boolean, closePending?: boolean, contacting?: boolean,
  invitation?: Message, sent?: boolean, replies?: Message[], confirmed?: boolean,
  confirmation?: Message, reviewedReply?: string, ended?: boolean
}
export type Organizer = { role: 'a', project?: Project }
export type Advisor = {
  role: 'b', offer?: Offer, request?: Ask, result?: Result, draft?: Finding,
  versions: Revision[], active: number, privateNote: string
}
export type Inbox = { role: 'c', messages: Message[] }
export type View = Organizer | Advisor | Inbox
export type Command =
  | { action: 'start', goal: string }
  | { action: 'clarify', district: District, size: number }
  | { action: 'search' | 'contact' | 'refresh' | 'cancel' | 'clear' | 'retryClose' }
  | { action: 'publish', scope: 'full' | 'capacity' }
  | { action: 'withdraw' | 'decline' | 'evaluate' | 'share' | 'revoke' }
  | { action: 'learn' | 'rollback' }
  | { action: 'draft', channel: Channel, time: string }
  | { action: 'prepareConfirmation', time: string, agreed: true }
  | { action: 'send' | 'confirm' | 'end' }
  | { action: 'reply', thread: string, channel: Channel, body: string }
