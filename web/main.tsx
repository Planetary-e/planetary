import { Contribution } from './contribution.tsx'
import { ObjectiveSession } from './objective-session.tsx'
import { FirstOwner } from './first-owner.tsx'
import { SharedGoal } from './shared-goal.tsx'
import { TeamBoard } from './team.tsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Advisor, ChannelView, Command, Inbox, Organizer } from '../src/contracts.ts'
import { Collaboration } from './collaboration.tsx'
import { PersonalAgent } from './personal-agent.tsx'
import { AdvisorHome } from './advisor.tsx'
import { Icon, PlanetMark } from './art.tsx'
import { Mailbox } from './inbox.tsx'
import { OrganizerHome } from './organizer.tsx'
import { ChannelStatus } from './channel.tsx'
import './styles.css'

type PeerSession = { trial?:import('../src/shared-goal.ts').TrialView; humanReplies?: import('../src/mail.ts').Message[]; channel?: ChannelView; view: Organizer | Advisor; revision: number; peer: string; peers: string[]; scope: string; peerReady: boolean; protection?: 'enclave' | 'tpm' | 'software'; routeOffline: boolean }
type Session = PeerSession | { view: Inbox; revision: number }
type Workspace = { role: 'a' | 'b'; peer: string; peers: string[] }
type Payload = { revision: number; command: Command; scope?: string; lessonIds?: string[] }
const contributor = location.pathname === '/contribute'
const objective = location.pathname === '/objectives'
const firstOwner = location.pathname === '/first-owner'||objective
const tokenKey = contributor ? 'planetary.contributor' : firstOwner ? 'planetary.first-owner' : 'planetary.local-session'
const fragment = location.hash.slice(1)
if (/^[a-f0-9]{64}$/.test(fragment)) {
  sessionStorage.setItem(tokenKey, fragment)
  history.replaceState(null, '', location.pathname + location.search)
}
const token = sessionStorage.getItem(tokenKey)

function peerName(peer: string, role: Workspace['role']) {
  return peer === 'default' ? role === 'a' ? 'Lee' : 'Alex' : peer
}

function sameWorkspace(left: Session, right: Session) {
  return 'peer' in left ? 'peer' in right && left.peer === right.peer && left.scope === right.scope : !('peer' in right)
}

async function request(peer?: string, payload?: Payload, signal?: AbortSignal): Promise<Session> {
  const timeout = AbortSignal.timeout(15_000)
  const response = await fetch('/api', {
    method: payload ? 'POST' : 'GET',
    headers: {
      authorization: `Bearer ${token}`, ...(payload && { 'content-type': 'application/json' }),
      ...(peer && { 'Planetary-Peer': peer }),
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  const data = await response.json() as Session | { error: string }
  if ('error' in data) throw new Error(data.error)
  if (!response.ok) throw new Error('The local workspace could not be reached.')
  if ('peer' in data) {
    if (typeof data.peer !== 'string' || !data.peer || (peer && data.peer !== peer) ||
      typeof data.scope !== 'string' || !data.scope || !Array.isArray(data.peers) || !data.peers.includes(data.peer)) {
      throw new Error('The selected peer workspace could not be verified.')
    }
  } else if (peer || data.view.role !== 'c') {
    throw new Error('The selected peer workspace could not be verified.')
  }
  return data
}

function App() {
  const [session, setSession] = useState<Session>()
  const [workspace, setWorkspace] = useState<Workspace>()
  const [notebookEdit, setNotebookEdit] = useState(0)
  const [epoch, setEpoch] = useState(0)
  const [problem, setProblem] = useState('')
  const [offline, setOffline] = useState(false)
  const [busy, setBusy] = useState(false)
  const [help, setHelp] = useState(false)
  const snapshot = useRef<Session | undefined>(undefined)
  const selectedPeer = useRef<string | undefined>(undefined)
  const offer=useRef<HTMLTextAreaElement>(null)
  const objective=useRef<HTMLTextAreaElement>(null)
  const selection = useRef(0)
  const writing = useRef(false)
  const writes = useRef(0)
  const helpButton = useRef<HTMLButtonElement>(null)
  const helpClose = useRef<HTMLButtonElement>(null)
  const replace = useCallback((next: Session) => {
    const previous = snapshot.current
    if (previous && sameWorkspace(previous, next) && previous.revision > next.revision) return
    snapshot.current = next
    setSession(next)
    if ('peer' in next) {
      selectedPeer.current = next.peer
      setWorkspace({ role: next.view.role, peer: next.peer, peers: next.peers })
    }
  }, [])
  useEffect(() => {
    if (!token) return
    const stop = new AbortController()
    const current = () => !stop.signal.aborted && selection.current === epoch
    let reading = false
    const read = async () => {
      if (!current() || writing.current || reading) return
      reading = true
      const before = writes.current
      try {
        const next = await request(selectedPeer.current, undefined, stop.signal)
        if (!current() || writing.current || writes.current !== before) return
        replace(next)
        setOffline(false)
      } catch {
        if (current() && !writing.current && writes.current === before) setOffline(true)
      } finally { reading = false }
    }
    void read()
    const timer = window.setInterval(() => { void read() }, 2000)
    return () => { stop.abort(); window.clearInterval(timer) }
  }, [epoch, replace])
  const switchPeer = (peer: string) => {
    if (!workspace?.peers.includes(peer) || peer === selectedPeer.current || writing.current) return
    selectedPeer.current = peer
    snapshot.current = undefined
    setSession(undefined)
    setWorkspace({ ...workspace, peer })
    setProblem('')
    setOffline(false)
    setEpoch(++selection.current)
  }
  const perform = async (command: Command, lessonIds?: string[]) => {
    const active = snapshot.current
    if (!session || !active || selection.current !== epoch || writing.current) return
    if (!sameWorkspace(active, session) || active.revision !== session.revision) {
      setProblem('The workspace changed. Review the current details and try again.')
      return
    }
    const peer = 'peer' in session ? session.peer : undefined
    if (peer !== selectedPeer.current) return
    writing.current = true
    writes.current++
    setBusy(true)
    setProblem('')
    try {
      const next = await request(peer, {
        revision: session.revision, command, ...('scope' in session && { scope: session.scope }),
        ...(lessonIds?.length ? {lessonIds} : {}),
      })
      if (selection.current !== epoch) return
      replace(next)
      setOffline(false)
    } catch (error) {
      if (selection.current !== epoch) return
      setProblem(error instanceof Error ? error.message : 'The action failed. Try again.')
      try { replace(await request(peer)); setOffline(false) } catch { setOffline(true) }
    } finally { writing.current = false; setBusy(false) }
  }
  const role = session?.view.role ?? workspace?.role
  const team=session&&'channel' in session?session.channel?.team:undefined
  const routed=session && 'peer' in session && (session.trial?.recipient || session.trial?.choice)
  const alpha=session&&'peer' in session&&session.trial?.alpha
  const mailbox = role === 'c'
  const general = session && ('peer' in session ? session.channel?.general : session.view.general)
  useEffect(() => { document.title = mailbox ? 'Sam’s Test Mail' : alpha?'Planetary · Alpha 2':'Planetary · Local Collaboration' }, [mailbox,!!alpha])
  useEffect(() => { if (help) helpClose.current?.focus() }, [help])
  if(team&&role==='a'&&workspace&&token&&session&&'peer' in session&&!session.trial)return <div className="app">
    <header className="site-header"><div className="header-inner">
      <div className="wordmark"><PlanetMark/> Planetary</div>
      <div className="profile"><span className="avatar avatar-a">A</span>Alex</div>
    </div></header>
    <TeamBoard names={workspace.peers} request={request} token={token}/>
    <footer className="site-footer"><div><span className="local-dot"/> Local alpha · Resonance · Synthetic data only</div></footer>
  </div>
  const closeHelp = () => { setHelp(false); helpButton.current?.focus() }
  return <div className={mailbox ? 'app app-mail' : 'app'}>
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <header className="site-header"><div className="header-inner">
      <div className="wordmark">{mailbox ? <><span className="mail-mark"><Icon name="mail" size={21}/></span> Test Mail</> : <><PlanetMark /> Planetary{alpha&&<span className="edition">Alpha 2</span>}</>}</div>
      <div className="header-actions">
        {!routed && !alpha && <button ref={helpButton} type="button" className="help-button" aria-expanded={help} aria-controls="session-help" onClick={() => help ? closeHelp() : setHelp(true)}><Icon name="help" size={18} /><span>Demo guide</span></button>}
        {role && <div className="profile"><span className={`avatar avatar-${role}`}>{role === 'a' ? 'A' : role === 'b' ? team?.[0]?.toUpperCase()??'L' : 'S'}</span><span>{role === 'a' ? 'Alex' : role === 'b' ? team??'Lee' : 'Sam'}</span></div>}
      </div>
    </div></header>
    {help && <aside id="session-help" className="session-help" onKeyDown={event => { if (event.key === 'Escape') closeHelp() }}>
      <div><h2>Explore the three workspaces</h2><p>Open the Alex, Lee, and Sam addresses from the demo launcher in separate tabs. Each address grants access to one participant.</p>
        <ul><li><strong>Alex</strong> sets up a project, invites each person to connect and reviews each request or message before sending it.</li><li><strong>Lee</strong> chooses whether to connect, {general ? 'share evidence or keep a private method.' : 'offer advice or change the venue checklist.'}</li><li><strong>Sam</strong> chooses whether to connect and reply directly in the independent test mailbox.</li></ul>
        <p>All data is synthetic. Clear a closed project to remove it from Alex’s workspace, or reset the demo to archive its current stores outside the repository.</p></div>
      <button ref={helpClose} type="button" className="help-close" onClick={closeHelp} aria-label="Close demo guide">×</button>
    </aside>}
    <div id="workspace" className="workspace-holder" tabIndex={-1}>
      {workspace && (workspace.peers.length > 1 || workspace.peer !== 'default') &&
        <div className="peer-controls">
          {workspace.peers.length > 1 ? <>
            <label htmlFor="peer-workspace">Peer workspace</label>
            <select id="peer-workspace" value={workspace.peer} autoComplete="off" disabled={busy} onChange={event => switchPeer(event.target.value)}>
              {workspace.peers.map(peer => <option key={peer} value={peer}>{peer === 'default' ? `${peerName(peer, workspace.role)} (default)` : peer}</option>)}
            </select>
          </> : <p><strong>Peer workspace</strong> <span>{workspace.peer}</span></p>}
        </div>}
      {!session ? <main className="loading-screen" aria-busy={!!token && !offline}><h1>{!token ? 'Open your workspace' : offline ? 'Workspace unavailable' : 'Opening your workspace…'}</h1>
        {workspace ? <p role="status">{offline ? 'Could not load the workspace for' : 'Opening the workspace for'} {peerName(workspace.peer, workspace.role)}.</p>
          : (!token || offline) && <p>Use your participant’s address from the local demo launcher.</p>}
      </main> : <>
        <div className="alerts" aria-live="polite">{'routeOffline' in session && session.routeOffline && <div className="notice" role="status">Peer route offline. Check the network settings and restart this node. You can still cancel locally.</div>}{'peerReady' in session && !session.peerReady && <div className="notice" role="status">Peer access is off. Check the local key and pairing. Legacy keys require rotation.</div>}{offline && <div className="notice" role="status">Connection interrupted. The workspace will reconnect automatically.</div>}{problem && <div className="notice notice-error" role="alert"><span>{problem}</span><button type="button" className="help-close" onClick={() => setProblem('')} aria-label="Dismiss error">×</button></div>}</div>
        <fieldset className="interaction" key={'scope' in session ? JSON.stringify([session.peer, session.scope]) : 'mailbox'} disabled={busy} aria-busy={busy}>
          {'peer' in session && session.trial && session.channel ?
            <SharedGoal owner={session.trial.alpha&&token?{peer:session.peer,token,scope:session.scope}:undefined} trial={session.trial} view={session.view} channel={session.channel} perform={perform}/> :
            'peer' in session ? <main className="planetary-main">
            {session.channel && <ChannelStatus channel={session.channel} organizer={session.view.role === 'a'} perform={perform} />}
            {token && <PersonalAgent offer={session.channel?.general && session.view.role==='b' && !session.view.work ? offer : undefined} objective={session.channel?.general && session.view.role==='a' && !session.view.work ? objective : undefined} onEdit={() => setNotebookEdit(n => n + 1)} peer={session.peer} scope={session.scope} token={token}
              goal={session.view.role === 'a' ? session.view.work?.objective ?? session.view.project?.goal : undefined}/>}
            {session.channel?.general && token ? <Collaboration offer={offer} objective={objective} notebookEdit={notebookEdit} key={session.view.work?.id} role={session.view.role}
              w={session.view.work} channel={session.channel} perform={perform} token={token} scope={session.scope}
              peer={session.peer} revision={session.revision} humanReplies={session.humanReplies}/> : session.view.role === 'a'
            ? <OrganizerHome route={session.channel} project={session.view.project} peer={peerName(session.peer, 'a')} perform={perform} />
            : <AdvisorHome route={session.channel} view={session.view} peer={peerName(session.peer, 'b')} perform={perform} />}</main>
            : <Mailbox view={session.view} perform={perform} busy={busy} />}
        </fieldset>
      </>}
    </div>
    {session && 'peer' in session && session.protection && <div className="peer-controls">
      <p>Local signing key · {session.protection === 'enclave' ? 'Apple Secure Enclave' :
        session.protection === 'tpm' ? 'Linux TPM 2.0 at rest · Software signing on loopback' : 'Software for local testing only'}</p>
    </div>}
    <footer className="site-footer"><div><span className="local-dot" /> {mailbox ? 'Isolated mailbox' : 'Local demo'}<span className="footer-separator" />{mailbox ? 'Test email & simulated WhatsApp' : session && 'channel' in session && session.channel ? 'Resonance · Hybrid channel · Synthetic data' : 'Mutual TLS + ML-DSA-65 · Synthetic data'}</div></footer>
  </div>
}

createRoot(document.getElementById('root')!).render(contributor?<main className="ob"><div className="planetary-main ob-peer"><Contribution token={token}/></div></main>:objective?<ObjectiveSession token={token}/>:firstOwner || location.pathname==='/projects' ? <FirstOwner token={token} /> : <App />)
