import { useState, ReactNode, useRef, useEffect } from 'react'
import { ArrowUp, Trash2, X } from 'lucide-react'
import { labels, Item, priority, Comment, Peer } from './model'
import { SharedText } from './sync'
import { Avatar, Cover, covers } from './art'
import * as Y from 'yjs'

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    d.querySelector<HTMLElement>('[data-focus]')?.focus()
    return () => d.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inside">
        <div className="modalHeader">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Pick({
  title,
  options,
  value,
  onChange,
}: {
  title: string
  options: string[]
  value: string
  onChange: (s: string) => void
}) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((s) => (
          <option key={s} value={s}>
            {s || 'Unassigned'}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Editor({
  t,
  name,
  members,
  remove,
  peers,
  titles,
}: {
  t: Item
  name: string
  members: string[]
  remove: () => void
  peers: Peer[]
  titles: string[]
}) {
  const [confirm, setConfirm] = useState(false)
  const checks: Y.Map<boolean> = t.get('checklist')
  const comments: Y.Array<Comment> = t.get('comments')
  const editing = peers.filter((p) => p.task === t.get('id'))
  function submit(field: 'comment' | 'item', form: HTMLFormElement) {
    const input = form.elements.namedItem(field) as HTMLInputElement
    const value = input.value.trim()
    if (!value) return
    if (field === 'comment') comments.push([{ name, message: value, at: Date.now() }])
    else if (!checks.has(value)) checks.set(value, false)
    else {
      input.setCustomValidity('That item already exists.')
      input.reportValidity()
      return
    }
    form.reset()
  }
  return (
    <div className="fields" data-anchor={'edit-' + t.get('id')}>
      <SharedText text={t.get('title')} label="Task title" />
      {editing.length > 0 && <small>{editing.map((p) => p.name).join(', ')} also editing</small>}
      <div className="grid">
        <label>
          Status
          <select value={t.get('stage')} onChange={(e) => t.set('stage', Number(e.target.value))}>
            {titles.map((s, i) => (
              <option key={i} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <Pick
          title="Assignee"
          options={['', ...members]}
          value={t.get('assignee')}
          onChange={(s) => t.set('assignee', s)}
        />
        <Pick
          title="Label"
          options={labels}
          value={t.get('label')}
          onChange={(s) => t.set('label', s)}
        />
        <Pick
          title="Priority"
          options={priority}
          value={priority[t.get('priority')]}
          onChange={(s) => t.set('priority', priority.indexOf(s))}
        />
        <label>
          Due date
          <input
            type="date"
            value={t.get('date')}
            onChange={(e) => t.set('date', e.target.value)}
          />
        </label>
        <div>
          <b>Cover</b>
          <div className="swatches">
            {['', ...covers].map((c) => (
              <button
                className={c === t.get('cover') ? 'chosen' : ''}
                key={c}
                title={c || 'Remove cover'}
                onClick={() => t.set('cover', c)}
              >
                {c ? <Cover kind={c} /> : <X />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <label>
        Description
        <SharedText text={t.get('description')} multi label="Add a description" />
      </label>
      <div>
        <b>Checklist</b>
        {[...checks].map(([item, done]) => (
          <div className="checkRow" key={item}>
            <label>
              <input type="checkbox" checked={done} onChange={() => checks.set(item, !done)} />
              <span>{item}</span>
            </label>
            <button className="icon" title="Remove item" onClick={() => checks.delete(item)}>
              <X />
            </button>
          </div>
        ))}
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault()
            submit('item', e.currentTarget)
          }}
        >
          <input
            aria-label="Checklist item"
            name="item"
            onInput={(e) => e.currentTarget.setCustomValidity('')}
            maxLength={130}
            placeholder="Add a checklist item"
          />
          <button className="btn">Add</button>
        </form>
      </div>
      <div>
        <b>Comments</b>
        {comments.toArray().map((c, i) => (
          <div key={i} className="person">
            <Avatar name={c.name} />
            <div>
              <strong>{c.name}</strong> <small>{new Date(c.at).toLocaleString()}</small>
              <p>{c.message}</p>
            </div>
          </div>
        ))}
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault()
            submit('comment', e.currentTarget)
          }}
        >
          <input
            name="comment"
            aria-label="Comment"
            maxLength={2000}
            placeholder="Write a comment…"
          />
          <button className="primary btn" aria-label="Post comment">
            <ArrowUp />
          </button>
        </form>
      </div>
      <div className="inline">
        {confirm ? (
          <>
            <button className="btn danger" onClick={remove}>
              Delete permanently
            </button>
            <button className="btn" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button className="danger btn" onClick={() => setConfirm(true)}>
            <Trash2 />
            Delete task
          </button>
        )}
        <small style={{ marginLeft: 'auto' }}>Autosave on</small>
      </div>
    </div>
  )
}
