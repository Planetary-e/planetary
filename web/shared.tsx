import type { ReactNode } from 'react'
import type { Command, Finding } from '../src/contracts.ts'
import type { Channel, Message } from '../src/mail.ts'
import { Icon } from './art.tsx'

export type Perform = (command: Command, lessonIds?: string[]) => void

export function Action({ children, onClick, secondary = false, danger = false, submit = false, disabled = false }: { children: ReactNode; onClick?: () => void; secondary?: boolean; danger?: boolean; submit?: boolean; disabled?: boolean }) {
  const className = danger ? 'button button-danger' : secondary ? 'button button-secondary' : 'button button-primary'
  return <button type={submit ? 'submit' : 'button'} className={className} onClick={onClick} disabled={disabled}>{children}{!secondary && !danger && <Icon name="arrow" size={17} />}</button>
}

export function Card({ title, children, icon }: { title: string; children: ReactNode; icon?: string }) {
  return <section className="card">{icon && <span className="card-icon"><Icon name={icon} /></span>}<h2>{title}</h2>{children}</section>
}

export function Intro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return <div className="intro"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{children && <div className="intro-description">{children}</div>}</div>
}

export function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return <div className="disclosure"><Icon name="lock" size={17} /><div><strong>{title}</strong>{children}</div></div>
}

export function Facts({ finding }: { finding: Finding }) {
  const access = { verified: 'Step-free access verified', unknown: 'Step-free access unverified', stairs: 'Stairs required' }
  const recommendation = { visit: 'Suggest a visit', 'check access': 'Verify access before a visit', unsuitable: 'Unsuitable for this group' }
  return <div className="finding">
    <h3>{finding.venue}</h3>
    <dl><div><dt>Capacity</dt><dd>{finding.capacity} people</dd></div><div><dt>Access</dt><dd>{access[finding.access]}</dd></div><div><dt>Evidence</dt><dd>{finding.source}</dd></div><div><dt>Recommendation</dt><dd>{recommendation[finding.recommendation]}</dd></div></dl>
  </div>
}

export const channelName: Record<Channel, string> = { email: 'Test email', whatsapp: 'WhatsApp simulation' }

export function MessagePreview({ message, showTo = true }: { message: Message; showTo?: boolean }) {
  return <article className="message-preview">
    <header><span><Icon name="mail" size={16}/> {channelName[message.channel]}</span><span>{showTo ? `From ${message.from} · To ${message.to}` : `From ${message.from}`}</span></header>
    <p>{message.body}</p>
  </article>
}

export function expiration(value: number) {
  return value > Date.now() ? `Expires at ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(value)}` : 'Expired'
}
