import { useState, useRef, useEffect } from 'react'
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  MouseSensor,
  TouchSensor,
  useSensors,
  useSensor,
  pointerWithin,
  DragEndEvent,
} from '@dnd-kit/core'
import * as Y from 'yjs'
import {
  CalendarDays,
  Circle,
  CircleCheck,
  CircleDashed,
  CircleDot,
  Clock3,
  Ellipsis,
  MessageSquare,
  Plus,
  SquareCheckBig,
} from 'lucide-react'
import { labels, priority, Item, move, cards, Peer } from './model'
import { Avatar, Cover } from './art'

export function StageIcon({ index }: { index: number }) {
  const Icon = [CircleDashed, Clock3, CircleDot, CircleCheck][index] ?? Circle
  return (
    <Icon size={17} strokeWidth={2.4} color={['#848898', '#e69a19', '#8e5ee8', '#25a371'][index]} />
  )
}
function Content({
  task: t,
  peers,
  list = false,
  titles = [],
}: {
  task: Item
  peers: Peer[]
  list?: boolean
  titles?: string[]
}) {
  const stage = t.get('stage')
  const date = t.get('date')
  const who = t.get('assignee')
  const checks = [...t.get('checklist').values()]
  const done = checks.filter(Boolean).length
  const comments = t.get('comments').length
  const level = t.get('priority')
  const label = t.get('label')
  const editor = peers.find((p) => p.task === t.get('id'))
  return (
    <>
      {!list && t.get('cover') && <Cover kind={t.get('cover')} />}
      <div className="cardInfo">
        <div className="tagRow">
          <span className={'tag l' + labels.indexOf(label)}>{label}</span>
          <span
            title={priority[level] + ' priority'}
            aria-label={priority[level] + ' priority'}
            className={'bars b' + level}
          >
            <i />
            <i />
            <i />
          </span>
        </div>
        <strong>{t.get('title').toString() || 'Untitled task'}</strong>
        {list && (
          <span className="stageCell">
            <StageIcon index={stage} />
            {titles[stage]}
          </span>
        )}
        <div className="meta">
          {date && (
            <span title={date}>
              <CalendarDays />
              {new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          )}
          {!!checks.length && (
            <span className={done === checks.length ? 'green' : ''}>
              <SquareCheckBig />
              {done}/{checks.length}
            </span>
          )}
          {!!comments && (
            <span>
              <MessageSquare />
              {comments}
            </span>
          )}
          {who && <Avatar name={who} size={25} />}
        </div>
        {editor && <small style={{ color: editor.color }}>{editor.name} editing</small>}
      </div>
    </>
  )
}
type ViewProps = { peers: Peer[]; open: (id: string) => void }
function Card({ task, peers, open }: ViewProps & { task: Item }) {
  const id = task.get('id')
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id, data: { task } })
  const { setNodeRef: drop, isOver } = useDroppable({ id: 'card-' + id, data: { task } })
  return (
    <div ref={drop} className={isOver && !isDragging ? 'target' : ''}>
      <button
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        data-anchor={id}
        className={'card' + (isDragging ? ' dragging' : '')}
        onClick={() => open(id)}
      >
        <Content task={task} peers={peers} />
      </button>
    </div>
  )
}
type LaneProps = ViewProps & {
  items: Item[]
  create: (n: number) => void
  index: number
  title: string
  menu: () => void
}
function Lane({ items, index, title, create, menu, ...view }: LaneProps) {
  const { setNodeRef, isOver } = useDroppable({ id: 'lane-' + index, data: { index } })
  return (
    <section
      ref={setNodeRef}
      data-anchor={'lane-' + index}
      className={'lane' + (isOver ? ' over' : '')}
    >
      <div className="laneHead">
        <StageIcon index={index} />
        <h3>{title}</h3>
        <span>{items.length}</span>
        <button className="icon" aria-label={'Add task to ' + title} onClick={() => create(index)}>
          <Plus />
        </button>
        <button className="icon" aria-label={title + ' options'} onClick={menu}>
          <Ellipsis />
        </button>
      </div>
      {items.map((t) => (
        <Card task={t} key={t.get('id')} {...view} />
      ))}
      <button className="add" onClick={() => create(index)}>
        <Plus />
        Add task
      </button>
    </section>
  )
}
type BoardProps = ViewProps & {
  doc: Y.Doc
  items: Item[]
  list: boolean
  create: (n: number) => void
  titles: string[]
  options: (n: number) => void
}
export function Board({ doc, items, list, create, titles, options, ...view }: BoardProps) {
  const [active, setActive] = useState('')
  const dragging = cards(doc).get(active)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 7 } }),
  )
  // A short flick can end before the library has measured its next collision.
  const release = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const end = (e: MouseEvent | TouchEvent) => {
      const p = 'changedTouches' in e ? e.changedTouches[0] : e
      if (p) release.current = { x: p.clientX, y: p.clientY }
    }
    document.addEventListener('mouseup', end, true)
    document.addEventListener('touchend', end, true)
    return () => {
      document.removeEventListener('mouseup', end, true)
      document.removeEventListener('touchend', end, true)
    }
  }, [])
  function drop(e: DragEndEvent) {
    setActive('')
    const { over } = e
    const t = cards(doc).get(String(e.active.id))
    if (!t) return
    const point = release.current
    if (point) {
      const dest = document.elementFromPoint(point.x, point.y)
      const laneElement = dest?.closest<HTMLElement>('.lane')
      if (laneElement) {
        const stage = Number(laneElement.dataset.anchor!.slice(5))
        const target = dest?.closest<HTMLElement>('.card')
        if (target?.dataset.anchor === t.get('id')) return
        const next = [...laneElement.querySelectorAll<HTMLElement>('.card')].find((el) => {
          const rect = el.getBoundingClientRect()
          return el.dataset.anchor !== t.get('id') && point.y < rect.top + rect.height / 2
        })
        move(doc, t, stage, next?.dataset.anchor)
        return
      }
    }
    if (!over) return
    const other: Item | undefined = over.data.current?.task
    if (!other) {
      move(doc, t, over.data.current?.index)
      return
    }
    if (t === other || !other.doc || !cards(doc).has(other.get('id'))) return
    const stage = other.get('stage')
    const lane = items.filter((x) => x !== t && x.get('stage') === stage)
    const rect = e.active.rect.current.translated
    const after = rect && rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2
    const before = after ? lane[lane.indexOf(other) + 1] : other
    move(doc, t, stage, before?.get('id'))
  }
  if (list)
    return (
      <div className="list">
        {items.map((task) => (
          <button
            key={task.get('id')}
            data-anchor={task.get('id')}
            className="row"
            onClick={() => view.open(task.get('id'))}
          >
            <Content task={task} peers={view.peers} titles={titles} list />
          </button>
        ))}
        <button className="add" onClick={() => create(0)}>
          <Plus />
          Add task
        </button>
      </div>
    )
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={(args) =>
        pointerWithin(args).sort(
          (a, b) =>
            Number(String(a.id).startsWith('lane-')) - Number(String(b.id).startsWith('lane-')),
        )
      }
      onDragStart={(e) => {
        release.current = null
        setActive(String(e.active.id))
      }}
      onDragCancel={() => setActive('')}
      onDragEnd={drop}
    >
      <main className="board">
        {titles.map((title, index) => (
          <Lane
            key={index}
            index={index}
            title={title}
            items={items.filter((t) => t.get('stage') === index)}
            create={create}
            menu={() => options(index)}
            {...view}
          />
        ))}
      </main>
      <DragOverlay style={{ pointerEvents: 'none' }} dropAnimation={null}>
        {dragging && (
          <div className="card floating">
            <Content task={dragging} peers={view.peers} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}
