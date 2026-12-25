import { artwork, input, preview, repeatList, when, widget } from 'haku-sdk/widgets'
import { recent as capability } from './capabilities.ts'
import { caption, column, heading, lines, name, nothing, palette, poster, since, some, spread, status } from './parts.ts'
import type { Item } from './parts.ts'

const recent = input('requests', capability.name)
const f = (field: string) => recent.field(field)
const something = some(f('count'))
const empty = nothing('history', 'No requests yet', f('count'))
const top = heading('history', 'Recent requests')
const cell = (height: number, titled: boolean) => (item: Item) => lines(4, poster(item.poster!, height, 7), lines(1, ...(titled ? [name(item.title!, 11)] : []), status(item, false)))

const base = widget('satorusaka.seerr.recent', '1.0.0', 'Recent requests', [recent], {
  '2x2': artwork(column(0, empty, when(spread(4, caption('history', 'Requested'), lines(3, name(f('title'), 15), since(f('person'), f('at'), 'secondary'))), something)), { image: f('still'), fill: 'image', when: [something] }),
  '4x2': column(0, empty, when(column(8, top, repeatList(f('items'), { limit: 4, columns: 4, gap: 8, item: cell(73, false) })), something)),
  '4x4': column(0, empty, when(column(8, top, repeatList(f('items'), { limit: 8, columns: 4, gap: 8, item: cell(85, true) })), something)),
}, {}, palette)

const titles = [['Kestrel', 'waiting', 'Waiting', 1], ['The Long Orbit', 'downloading', '62%', 6], ['Moss', 'ready', 'Ready', 4], ['Night Ferry', 'approved', 'Approved', 7],
  ['Paper Foxes', 'partial', 'Part ready', 5], ['Salt & Cedar', 'failed', 'Failed', 8], ['Low Tide', 'ready', 'Ready', 3], ['Harbour Lights', 'declined', 'Declined', 2]] as const
export const sample = { count: 8, title: 'Kestrel', person: 'Sam', at: '2026-12-12T09:40:00Z', still: 'demo.picture.1', items: titles.map(([title, state, note, art]) => ({ title, state, note, poster: `demo.picture.${art}` })) }
export default preview(base, { reports: { requests: sample } })
