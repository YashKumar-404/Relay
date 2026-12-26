import * as Y from 'yjs'

export const samples = [
  ['launch', 'Product launch'],
  ['studio', 'Design studio'],
  ['growth', 'Marketing'],
]
export const stages = ['To do', 'In progress', 'In review', 'Done']
export const labels = ['Design', 'Engineering', 'Marketing', 'Research', 'Product', 'Content']
export const team = ['Jamie Lee', 'Maya Chen', 'Alex Rivera', 'Sara Wilson', 'Leo Park']
export const priority = ['Low', 'Medium', 'High']
export type Item = Y.Map<any>
export type Comment = { name: string; message: string; at: number }
export type Peer = { id: string; name: string; color: string; task?: string }
export type Point = { anchor: string; x: number; y: number }
export const cards = (doc: Y.Doc) => doc.getMap<Item>('tasks')
export const info = (doc: Y.Doc) => doc.getMap<string>('info')
export const tasks = (doc: Y.Doc) =>
  [...cards(doc).values()].sort(
    (a, b) => a.get('rank') - b.get('rank') || a.get('id').localeCompare(b.get('id')),
  )
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(14)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
export function add(doc: Y.Doc, stage: number, title: string, fields: Record<string, any> = {}) {
  const task: Item = new Y.Map()
  const id = newId()
  const rank = Math.max(0, ...tasks(doc).map((t) => t.get('rank'))) + 1
  const { description = '', checks = [], notes = [], ...extra } = fields
  const checklist = new Y.Map<boolean>()
  for (const [text, done] of checks) checklist.set(text, done)
  const comments = new Y.Array<Comment>()
  comments.push(notes)
  const record = {
    id,
    stage,
    rank,
    title: new Y.Text(title),
    description: new Y.Text(description),
    assignee: '',
    priority: 1,
    label: 'Product',
    cover: '',
    date: '',
    checklist,
    comments,
    ...extra,
  }
  for (const [k, v] of Object.entries(record)) task.set(k, v)
  cards(doc).set(id, task)
  return task
}

// A move never deletes or reinserts the card, so text and comments survive concurrent moves.
export function move(doc: Y.Doc, task: Item, stage: number, before?: string) {
  const lane = tasks(doc).filter((t) => t !== task && t.get('stage') === stage)
  const index = lane.findIndex((t) => t.get('id') === before)
  doc.transact(() => {
    const at = index === -1 ? lane.length : index
    let left = lane[at - 1]?.get('rank') ?? 0
    let right = lane[at]?.get('rank') ?? left + 2
    if (right - left < 1e-7) {
      lane.forEach((t, i) => t.set('rank', i + 1))
      left = at
      right = at + 1
    }
    task.set('stage', stage)
    task.set('rank', (left + right) / 2)
  })
}

export function seed(room: string) {
  const doc = new Y.Doc()
  const sample = samples.find((s) => s[0] === room)
  if (sample) info(doc).set('title', sample[1])
  const make = (
    stage: number,
    title: string,
    label: number,
    level: number,
    who: number,
    days: number,
    description: string,
    cover = '',
    steps: string[] = [],
    done = 0,
    messages: string[] = [],
  ) => {
    const date = new Date()
    date.setUTCDate(date.getUTCDate() + days)
    add(doc, stage, title, {
      description,
      cover,
      label: labels[label],
      priority: level,
      assignee: team[who],
      date: date.toISOString().slice(0, 10),
      checks: steps.map((text, i) => [text, i < done]),
      notes: messages.map((message, i) => ({
        message,
        name: team[(who + i + 1) % team.length],
        at: Date.now() - (24 - i) * 3600000,
      })),
    })
  }
  if (room === 'launch') {
    make(
      0,
      'Launch campaign visuals',
      0,
      2,
      1,
      5,
      'Explore a warm, outdoor direction for the launch campaign. Deliver web and social crops.',
      'summit',
      [],
      0,
      ['Love the sunset palette.', 'Let’s try a square crop too.'],
    )
    make(
      0,
      'Write onboarding emails',
      5,
      1,
      3,
      6,
      'Draft the welcome, activation and first-week emails.',
      '',
      ['Welcome copy', 'First project tips', 'Week one check-in'],
      1,
    )
    make(
      0,
      'Competitor analysis',
      3,
      0,
      4,
      7,
      'Compare the first-run experience of three competing tools.',
    )
    make(
      1,
      'Build command palette',
      1,
      2,
      0,
      2,
      'Support quick navigation and global actions from the keyboard.',
      '',
      ['Implement search', 'Add shortcuts', 'Focus handling', 'Accessibility tests'],
      2,
      ['Can we include recent projects?'],
    )
    make(
      1,
      'Brand identity refresh',
      0,
      1,
      2,
      3,
      'Refine the visual language, logo system and color palette.',
      'orbit',
      [],
      0,
      ['Can we test this on mobile?', 'Added a compact version.', 'The blue is working well.'],
    )
    make(1, 'Set up analytics events', 1, 1, 4, 4, 'Track the main onboarding milestones.')
    make(
      2,
      'Landing page copy',
      5,
      1,
      3,
      1,
      'Review headlines, feature descriptions and the main call to action.',
      '',
      [],
      0,
      ['The new headline is much clearer.', 'Shortened the intro.'],
    )
    make(
      2,
      'Test checkout flow',
      4,
      2,
      0,
      2,
      'Check subscriptions, failed payments and receipts.',
      '',
      ['Monthly plan', 'Annual plan', 'Payment errors', 'Test refunds', 'Invoices'],
      4,
    )
    make(2, 'Social launch kit', 2, 0, 1, 3, 'Export launch assets for each channel.', 'bloom')
    make(
      3,
      'Define launch goals',
      4,
      1,
      4,
      -2,
      'Document target audience and success metrics.',
      '',
      ['Set activation target', 'Define audience', 'Share brief'],
      3,
    )
    make(
      3,
      'User interviews',
      3,
      0,
      2,
      -1,
      'Group recurring themes from five customer interviews.',
      '',
      [],
      0,
      ['The research summary is ready.'],
    )
    make(
      3,
      'Design system audit',
      0,
      1,
      1,
      -1,
      'Review spacing, text styles and shared components.',
    )
  } else if (room === 'studio') {
    make(0, 'Illustration concepts', 0, 1, 1, 4, 'Try a botanical direction.', 'bloom')
    make(1, 'Prototype navigation', 0, 2, 0, 3, 'Test desktop and mobile layouts.')
    make(2, 'Check color contrast', 0, 1, 2, 1, 'Verify the final tokens.')
  } else if (room === 'growth') {
    make(0, 'Newsletter outline', 5, 1, 3, 3, 'Write a concise launch announcement.')
    make(1, 'Plan social campaign', 2, 2, 0, 4, 'Draft three posts.', 'summit')
    make(3, 'Review marketing budget', 2, 1, 4, -1, 'Prepare spend breakdown.')
  }
  return doc
}
