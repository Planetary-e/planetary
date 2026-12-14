import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Command, View } from '../src/contracts.ts'
import { AdvisorHome } from './advisor.tsx'
import { Icon, PlanetMark } from './art.tsx'
import { Mailbox } from './inbox.tsx'
import { OrganizerHome } from './organizer.tsx'
import './styles.css'

type Session = { view: View; revision: number; peerReady?: boolean }
const tokenKey = 'planetary.local-session'
const fragment = location.hash.slice(1)
if (/^[a-f0-9]{64}$/.test(fragment)) {
  sessionStorage.setItem(tokenKey, fragment)
  history.replaceState(null, '', location.pathname + location.search)
}
const token = sessionStorage.getItem(tokenKey)

async function request(payload?: { revision: number; command: Command }): Promise<Session> {
  const response = await fetch('/api', {
    method: payload ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token}`, ...(payload ? { 'content-type': 'application/json' } : {}) },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(15_000),
  })
  const data = await response.json() as Session | { error: string }
  if ('error' in data) throw new Error(data.error)
  if (!response.ok) throw new Error('The local workspace could not be reached.')
  return data
}

function App() {
  const [session, setSession] = useState<Session>()
  const [problem, setProblem] = useState('')
  const [offline, setOffline] = useState(false)
  const [busy, setBusy] = useState(false)
  const [help, setHelp] = useState(false)
  const writing = useRef(false)
  const helpButton = useRef<HTMLButtonElement>(null)
  const helpClose = useRef<HTMLButtonElement>(null)
  const replace = (next: Session) => setSession(previous => !previous || next.revision >= previous.revision ? next : previous)
  useEffect(() => {
    if (!token) return
    let live = true
    let reading = false
    const read = async () => {
      if (writing.current || reading) return
      reading = true
      try {
        const next = await request()
        if (!live || writing.current) return
        replace(next)
        setOffline(false)
      } catch {
        if (live) setOffline(true)
      } finally { reading = false }
    }
    void read()
    const timer = window.setInterval(() => { void read() }, 2000)
    return () => { live = false; window.clearInterval(timer) }
  }, [])
  const perform = async (command: Command) => {
    if (!session || writing.current) return
    writing.current = true
    setBusy(true)
    setProblem('')
    try {
      replace(await request({ revision: session.revision, command }))
      setOffline(false)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'The action failed. Try again.')
      try { replace(await request()); setOffline(false) } catch { setOffline(true) }
    } finally { writing.current = false; setBusy(false) }
  }
  const role = session?.view.role
  const mailbox = role === 'c'
  useEffect(() => { document.title = mailbox ? 'Sam’s Test Mail' : 'Planetary · Local Collaboration' }, [mailbox])
  useEffect(() => { if (help) helpClose.current?.focus() }, [help])
  const closeHelp = () => { setHelp(false); helpButton.current?.focus() }
  return <div className={mailbox ? 'app app-mail' : 'app'}>
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <header className="site-header"><div className="header-inner">
      <div className="wordmark">{mailbox ? <><span className="mail-mark"><Icon name="mail" size={21}/></span> Test Mail</> : <><PlanetMark /> Planetary</>}</div>
      <div className="header-actions">
        <button ref={helpButton} type="button" className="help-button" aria-expanded={help} aria-controls="session-help" onClick={() => help ? closeHelp() : setHelp(true)}><Icon name="help" size={18} /><span>Demo guide</span></button>
        {role && <div className="profile"><span className={`avatar avatar-${role}`}>{role === 'a' ? 'A' : role === 'b' ? 'L' : 'S'}</span><span>{role === 'a' ? 'Alex' : role === 'b' ? 'Lee' : 'Sam'}</span></div>}
      </div>
    </div></header>
    {help && <aside id="session-help" className="session-help" onKeyDown={event => { if (event.key === 'Escape') closeHelp() }}>
      <div><h2>Explore the three workspaces</h2><p>Open the Alex, Lee, and Sam addresses from the demo launcher in separate tabs. Each address grants access to one participant.</p>
        <ul><li><strong>Alex</strong> sets up a project, invites each person to connect and reviews each request or message before sending it.</li><li><strong>Lee</strong> chooses whether to connect, offer advice or change the venue checklist.</li><li><strong>Sam</strong> chooses whether to connect and reply directly in the independent test mailbox.</li></ul>
        <p>All data is synthetic. Clear a closed project to remove it from Alex’s workspace, or reset the demo to archive its current stores outside the repository.</p></div>
      <button ref={helpClose} type="button" className="help-close" onClick={closeHelp} aria-label="Close demo guide">×</button>
    </aside>}
    <div id="workspace" className="workspace-holder" tabIndex={-1}>
      {!session ? <main className="loading-screen"><h1>{!token ? 'Open your workspace' : offline ? 'Workspace unavailable' : 'Opening your workspace…'}</h1>{(!token || offline) && <p>Use your participant’s address from the local demo launcher.</p>}</main> : <>
        <div className="alerts" aria-live="polite">{session.peerReady === false && <div className="notice" role="status">Peer access is off. Verify both certificates and restart after pairing.</div>}{offline && <div className="notice" role="status">Connection interrupted. The workspace will reconnect automatically.</div>}{problem && <div className="notice notice-error" role="alert"><span>{problem}</span><button type="button" className="help-close" onClick={() => setProblem('')} aria-label="Dismiss error">×</button></div>}</div>
        <fieldset className="interaction" disabled={busy} aria-busy={busy}>
          {session.view.role === 'c' ? <Mailbox view={session.view} perform={perform} busy={busy} /> : <main className="planetary-main">{session.view.role === 'a' ? <OrganizerHome project={session.view.project} perform={perform} /> : <AdvisorHome view={session.view} perform={perform} />}</main>}
        </fieldset>
      </>}
    </div>
    <footer className="site-footer"><div><span className="local-dot" /> {mailbox ? 'Isolated mailbox' : 'Local demo'}<span className="footer-separator" />{mailbox ? 'Test email & simulated WhatsApp' : 'Mutual TLS for peers · Rule-based assistance · Synthetic data'}</div></footer>
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
