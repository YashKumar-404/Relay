import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  Search,
  Layers,
  Users,
  Plus,
  PanelLeft,
  ChevronRight,
  CheckSquare,
  Star,
  Shapes,
  Megaphone,
  Columns3,
  List,
  SlidersHorizontal,
  UserPlus,
  CircleHelp,
  Ellipsis,
  X,
  ArrowUpRight,
  Copy,
  Check,
  WifiOff,
  LayoutGrid,
} from 'lucide-react'
import { Board } from './Board'
import { Avatar } from './art'
import { Editor, Modal, Pick } from './Editor'
import { useBoard, Cursors, demo, cloud } from './sync'
import { team, labels, priority, stages, info, tasks, cards, add, newId, samples } from './model'
import './style.css'

const params = new URLSearchParams(location.search)
const room = /^[a-zA-Z0-9_-]{1,64}$/.test(params.get('board') || '')
  ? params.get('board')!
  : 'launch'
const profile =
  sessionStorage.getItem('relay.name') || localStorage.getItem('relay.name') || team[0]
const invited = params.has('join')
const projectUrl = (id: string) => '?board=' + encodeURIComponent(id)
const icons = [Layers, Shapes, Megaphone]
const projectIcon = (id: string) => {
  const i = samples.findIndex((s) => s[0] === id),
    Icon = icons[i] || LayoutGrid
  return (
    <span className={'projectIcon p' + i}>
      <Icon size={17} />
    </span>
  )
}
function setProfile(name: string) {
  sessionStorage.setItem('relay.name', name)
  localStorage.setItem('relay.name', name)
  if (invited) location.replace(projectUrl(room))
  else location.reload()
}
function NameForm({ join = false }: { join?: boolean }) {
  const [value, set] = useState(join ? '' : profile)
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) setProfile(value.trim())
      }}
    >
      <label>
        Display name
        <input
          data-focus
          required
          maxLength={32}
          placeholder="Your name"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button className="primary btn" disabled={!value.trim()}>
        {join ? 'Join project' : 'Save name'}
      </button>
    </form>
  )
}
function Join() {
  return (
    <div className="welcome">
      <div>
        <div className="brand">
          <img src="/relay.svg" />
          Relay
        </div>
        <h1>Join workspace</h1>
        <p>Your name will appear on your live cursor and comments.</p>
        <NameForm join />
      </div>
    </div>
  )
}
const getProjects = (): Record<string, string> => ({
  ...Object.fromEntries(samples),
  ...JSON.parse(localStorage.getItem('relay.projects') || '{}'),
})
const blank = { label: '', person: '', level: '' }
function Unlock({ denied = false }: { denied?: boolean }) {
  return (
    <div className="welcome">
      <div>
        <div className="brand">
          <img src="/relay.svg" />
          Relay
        </div>
        <h1>Open workspace</h1>
        <p>Enter the shared password for this Relay workspace.</p>
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault()
            sessionStorage.setItem(
              'relay.access',
              String(new FormData(e.currentTarget).get('access')),
            )
            location.reload()
          }}
        >
          <label>
            Workspace password
            <input
              type="password"
              required
              autoFocus
              name="access"
              autoComplete="current-password"
            />
          </label>
          {denied && <p role="alert">Incorrect workspace password. Try again.</p>}
          <button className="primary btn">Continue</button>
        </form>
      </div>
    </div>
  )
}
function App() {
  const { doc, socket, ready, peers, status } = useBoard(room, profile, getProjects()[room] || '')
  const title = info(doc).get('title') || getProjects()[room] || 'Untitled project'
  const projects = getProjects()
  projects[room] = title
  const [favorites, setFavorites] = useState<string[]>(
    JSON.parse(localStorage.getItem('relay.stars') || '[]'),
  )
  const starred = favorites.includes(room)
  const [sidebar, show] = useState(innerWidth > 850)
  const [list, setList] = useState(false)
  const [modal, setModal] = useState('')
  const [selected, select] = useState('')
  const [stage, setStage] = useState(0)
  const [draft, setDraft] = useState('')
  const [label, setLabel] = useState(labels[0])
  const [person, setPerson] = useState(profile)
  const [mine, setMine] = useState(false)
  const [filter, setFilter] = useState(blank)
  const [query, search] = useState('')
  const [copied, copy] = useState(false)
  const all = tasks(doc),
    task = cards(doc).get(selected)
  const members = [
    ...new Set([
      profile,
      ...peers.map((p) => p.name),
      ...team,
      ...all.map((t) => t.get('assignee')).filter(Boolean),
    ]),
  ]
  const others = peers.filter((p) => p.id !== socket.id)
  const titles = stages.map((s, i) => info(doc).get('stage' + i) || s)
  const invite = location.origin + '/' + projectUrl(room) + '&join=1'
  const count = Object.values(filter).filter(Boolean).length
  const items = all.filter((t) => {
    const haystack = ['title', 'description', 'assignee', 'label']
      .map((k) => t.get(k))
      .join(' ')
      .toLowerCase()
    return (
      (!mine || profile === t.get('assignee')) &&
      (!filter.label || t.get('label') === filter.label) &&
      (!filter.person || t.get('assignee') === filter.person) &&
      (!filter.level || priority[t.get('priority')] === filter.level) &&
      haystack.includes(query.trim().toLowerCase())
    )
  })
  const clear = () => {
    setMine(false)
    setFilter(blank)
    search('')
  }
  const collapse = () => {
    if (innerWidth <= 850) show(false)
  }
  function open(mode: string, value = '') {
    collapse()
    setDraft(value)
    setModal(mode)
    copy(false)
  }
  function create(index: number) {
    setStage(index)
    setLabel(filter.label || labels[0])
    setPerson(mine ? profile : filter.person || profile)
    open('Add task')
  }
  function close() {
    setModal('')
    select('')
  }
  const pick = (id: string) => {
    select(id)
    open('Task details')
  }
  useEffect(() => {
    if (ready)
      localStorage.setItem('relay.projects', JSON.stringify({ ...getProjects(), [room]: title }))
    document.title = title + ' · Relay'
  }, [title, ready])
  useEffect(() => {
    if (selected && !task) close()
  }, [selected, task])
  useEffect(() => {
    function editing() {
      if (socket.connected) socket.emit('edit', selected)
    }
    editing()
    socket.on('connect', editing)
    return () => {
      socket.off('connect', editing)
    }
  }, [socket, selected])
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (modal || !ready) return
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        open('Search tasks', query)
      }
      if (e.key === 'Escape') {
        clear()
        collapse()
      }
      if (e.key === 'n' && !e.ctrlKey && !e.altKey && !e.metaKey) create(0)
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  })
  function star() {
    const next = starred ? favorites.filter((id) => id !== room) : [room, ...favorites]
    setFavorites(next)
    localStorage.setItem('relay.stars', JSON.stringify(next))
  }
  function submit() {
    const value = draft.trim()
    if (!value) return
    if (modal === 'New project') {
      const id = newId()
      localStorage.setItem('relay.projects', JSON.stringify({ ...projects, [id]: value }))
      location.assign(projectUrl(id))
    } else if (modal === 'Rename project') info(doc).set('title', value)
    else if (modal === 'Rename column') info(doc).set('stage' + stage, value)
    else if (modal === 'Search tasks') search(value)
    else if (modal === 'Add task') {
      const entry = add(doc, stage, value, {
        assignee: person,
        label,
        priority: filter.level ? priority.indexOf(filter.level) : 1,
      })
      if (
        query ||
        (mine && person !== profile) ||
        (filter.label && label !== filter.label) ||
        (filter.person && person !== filter.person)
      )
        clear()
      pick(entry.get('id'))
      return
    }
    close()
  }
  if (status === 'Access denied') return <Unlock denied />
  if (!ready && (status === 'Shared storage unavailable' || status === 'Storage unavailable')) {
    return (
      <div className="welcome">
        <div>
          <h2>{status}</h2>
          <p>
            {demo
              ? 'Allow browser storage to use this demo.'
              : 'Check the database and Redis connections, then retry.'}
          </p>
          <button className="primary btn" onClick={() => location.reload()}>
            Retry
          </button>
        </div>
      </div>
    )
  }
  function projectLink(id: string) {
    return (
      <a
        href={projectUrl(id)}
        key={id}
        className={'nav ' + (id === room && !mine ? 'current' : '')}
        onClick={(e) => {
          if (id === room) {
            e.preventDefault()
            clear()
            collapse()
          }
        }}
      >
        {projectIcon(id)}
        <span>{projects[id]}</span>
      </a>
    )
  }
  const editNames = ['Rename project', 'Rename column', 'New project', 'Add task', 'Search tasks']
  return (
    <div className="app">
      {sidebar && (
        <>
          <button className="scrim" aria-label="Dismiss navigation" onClick={() => show(false)} />
          <aside>
            <div className="brand">
              <img src="/relay.svg" />
              Relay
            </div>
            <nav>
              <button className="nav" onClick={() => open('Search tasks', query)}>
                <Search />
                Search<kbd>Ctrl K</kbd>
              </button>
              <button
                className={'nav ' + (mine ? 'current' : '')}
                onClick={() => {
                  clear()
                  setMine(!mine)
                  collapse()
                }}
              >
                <CheckSquare />
                My tasks
              </button>
              <button className="nav" onClick={() => open('Members')}>
                <Users />
                Members
              </button>
              <hr />
              {favorites.length > 0 && (
                <>
                  <div className="sectionLabel">Starred</div>
                  {favorites.filter((id) => projects[id]).map(projectLink)}
                </>
              )}
              <div className="sectionLabel">
                Projects
                <button
                  className="icon"
                  aria-label="New project"
                  onClick={() => open('New project')}
                >
                  <Plus />
                </button>
              </div>
              {Object.keys(projects).map(projectLink)}
            </nav>
            <div className="bottom">
              <button className="nav" onClick={() => open('Help & shortcuts')}>
                <CircleHelp />
                Help & shortcuts
              </button>
              <hr />
              <button className="nav profile" onClick={() => open('Your profile')}>
                <Avatar name={profile} size={33} />
                <span>{profile}</span>
                <Ellipsis />
              </button>
            </div>
          </aside>
        </>
      )}
      <div className="workspace">
        <header>
          <button className="icon" aria-label="Toggle sidebar" onClick={() => show(!sidebar)}>
            <PanelLeft />
          </button>
          <div className="crumb">
            <span>Workspace</span>
            <ChevronRight />
            {title}
          </div>
          <button
            className={'live ' + (status === 'Live' || status === 'Browser demo' ? '' : 'waiting')}
            onClick={() => open('Members')}
          >
            <i />
            {status}
          </button>
          <button
            className="avatars"
            aria-label="Online collaborators"
            onClick={() => open('Members')}
          >
            {peers.slice(0, 4).map((p) => (
              <Avatar key={p.id} name={p.name} size={30} />
            ))}
            {peers.length > 4 && '+' + (peers.length - 4)}
          </button>
          <button className="btn" onClick={() => open('Invite people')}>
            <UserPlus />
            Invite
          </button>
        </header>
        {ready ? (
          <div className="content" data-anchor="workspace">
            <div className="heading">
              {projectIcon(room)}
              <h1>
                <button title="Rename project" onClick={() => open('Rename project', title)}>
                  {title}
                </button>
              </h1>
              <button
                className={'icon star ' + (starred ? 'gold' : '')}
                title={starred ? 'Unstar project' : 'Star project'}
                onClick={star}
              >
                <Star fill={starred ? 'currentColor' : 'none'} />
              </button>
            </div>
            <div className="tools">
              <button className={!list ? 'tab on' : 'tab'} onClick={() => setList(false)}>
                <Columns3 />
                Board
              </button>
              <button className={list ? 'tab on' : 'tab'} onClick={() => setList(true)}>
                <List />
                List
              </button>
              <div className="spacer" />
              <button
                className="icon find"
                title="Search tasks"
                onClick={() => open('Search tasks', query)}
              >
                <Search />
              </button>
              <button
                aria-label="Filter tasks"
                className={'btn filter ' + (count ? 'gold' : '')}
                onClick={() => open('Filter tasks')}
              >
                <SlidersHorizontal />
                <span>Filter</span>
                {count || ''}
              </button>
              <button className="btn primary" onClick={() => create(0)}>
                <Plus />
                Add task
              </button>
            </div>
            {(mine || count > 0 || query) && (
              <div className="results">
                {mine ? 'My tasks · ' : ''}
                {items.length} matching {items.length === 1 ? 'task' : 'tasks'}
                {query && ' for “' + query + '”'}
                <button onClick={clear}>
                  Clear all <X />
                </button>
              </div>
            )}
            <div className="boardScroll">
              <Board
                doc={doc}
                items={items}
                list={list}
                peers={others}
                create={create}
                open={pick}
                titles={titles}
                options={(n) => {
                  setStage(n)
                  open('Rename column', titles[n])
                }}
              />
            </div>
          </div>
        ) : (
          <div className="loading">
            {status === 'Offline' ? (
              <>
                <WifiOff /> Waiting for the workspace server…
              </>
            ) : (
              'Connecting to your board…'
            )}
          </div>
        )}
      </div>
      {modal && (
        <Modal key={modal} title={modal} close={close} wide={modal === 'Task details'}>
          {modal === 'Task details' && task && (
            <Editor
              t={task}
              members={members}
              name={profile}
              peers={others}
              titles={titles}
              remove={() => {
                cards(doc).delete(selected)
                close()
              }}
            />
          )}
          {modal === 'Your profile' && <NameForm />}
          {editNames.includes(modal) && (
            <form
              className="fields"
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              <label>
                {modal === 'Add task'
                  ? 'Task title'
                  : modal === 'Search tasks'
                    ? 'Search this project'
                    : 'Name'}
                <input
                  data-focus
                  maxLength={modal === 'Add task' ? 140 : 64}
                  required
                  value={draft}
                  placeholder={
                    modal === 'Search tasks'
                      ? 'Title, description, label or assignee…'
                      : modal === 'Add task'
                        ? 'What needs to be done?'
                        : 'Enter a name'
                  }
                  onChange={(e) => setDraft(e.target.value)}
                />
              </label>
              {modal === 'Add task' && (
                <>
                  <label>
                    Status
                    <select value={stage} onChange={(e) => setStage(+e.target.value)}>
                      {titles.map((s, i) => (
                        <option key={i} value={i}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Pick title="Label" options={labels} value={label} onChange={setLabel} />
                  <Pick
                    title="Assignee"
                    options={['', ...members]}
                    value={person}
                    onChange={setPerson}
                  />
                </>
              )}
              <button className="btn primary" disabled={!draft.trim()}>
                {modal === 'Search tasks'
                  ? 'Search'
                  : modal === 'Add task'
                    ? 'Create task'
                    : modal === 'New project'
                      ? 'Create project'
                      : 'Save changes'}
              </button>
            </form>
          )}
          {modal === 'Filter tasks' && (
            <div className="fields">
              {(['label', 'person', 'level'] as const).map((k, i) => (
                <label key={k}>
                  {['Label', 'Assignee', 'Priority'][i]}
                  <select
                    value={filter[k]}
                    onChange={(e) => setFilter({ ...filter, [k]: e.target.value })}
                  >
                    <option value="">All</option>
                    {[labels, members, priority][i].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              ))}
              <div className="inline">
                <button className="btn" onClick={() => setFilter(blank)}>
                  Reset filters
                </button>
                <button className="btn primary" onClick={close}>
                  Show {items.length} tasks
                </button>
              </div>
            </div>
          )}
          {modal === 'Members' && (
            <div className="fields">
              <b>Online now ({peers.length})</b>
              {peers.map((p) => (
                <div key={p.id} className="person">
                  <Avatar name={p.name} />
                  {p.name}
                  {p.id === socket.id ? ' (you)' : ''}
                  <span className="presence" />
                </div>
              ))}
              <b>Other assignees</b>
              {members
                .filter((n) => !peers.some((p) => p.name === n))
                .map((n) => (
                  <div key={n} className="person">
                    <Avatar name={n} />
                    {n}
                  </div>
                ))}
              <button className="btn primary" onClick={() => open('Invite people')}>
                Invite people
              </button>
            </div>
          )}
          {modal === 'Invite people' && (
            <div className="fields">
              <p>
                {demo
                  ? 'This demo saves changes in this browser. Open another tab here to try live editing and cursors.'
                  : cloud
                    ? 'Share this project link with teammates who know your workspace password.'
                    : 'Anyone with this link who can reach your server can edit this project.'}
              </p>
              <input
                aria-label="Invite link"
                readOnly
                value={invite}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="btn primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(invite)
                    copy(true)
                  } catch {
                    const el = document.querySelector<HTMLInputElement>(
                      '[aria-label="Invite link"]',
                    )!
                    el.select()
                    copy(document.execCommand('copy'))
                  }
                }}
              >
                {copied ? (
                  <>
                    <Check />
                    Link copied
                  </>
                ) : (
                  <>
                    <Copy />
                    Copy link
                  </>
                )}
              </button>
              <a className="btn" href={invite} target="_blank" rel="noreferrer">
                Open in a new tab
                <ArrowUpRight />
              </a>
              {!cloud && !demo && ['127.0.0.1', 'localhost'].includes(location.hostname) && (
                <small>
                  This address works on this computer only. For another device, see the LAN
                  instructions in the README.
                </small>
              )}
            </div>
          )}
          {modal === 'Help & shortcuts' && (
            <div className="fields">
              <p>
                {demo
                  ? 'Open the invite link in another tab of this browser.'
                  : 'Invite a teammate or open the invite link in another tab.'}{' '}
                Live cursors show where other people are working.
              </p>
              <p>
                Drag a task to move it. On touch screens, hold briefly before dragging. You can also
                open a task and change its status.
              </p>
              <p>
                {demo
                  ? 'Demo data stays in your browser. Shared deployments use PostgreSQL and Redis.'
                  : 'Task changes save automatically. Wait for Live before closing the tab. Offline edits stay in memory until you reconnect.'}
              </p>
              <p>
                <kbd>Ctrl K</kbd> Search this project
              </p>
              <p>
                <kbd>N</kbd> Create a task
              </p>
              <p>
                <kbd>Esc</kbd> Close a dialog or clear filters
              </p>
            </div>
          )}
          <Cursors peers={others} socket={socket} />
        </Modal>
      )}
      {!modal && <Cursors peers={others} socket={socket} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  cloud && !sessionStorage.getItem('relay.access') ? <Unlock /> : invited ? <Join /> : <App />,
)
