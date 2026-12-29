import { artwork, input, preview, when, widget } from 'haku-sdk/widgets'
import { most, way as capability } from './capabilities.ts'
import { bar, caption, column, count, dotted, heading, line, lines, name, nothing, palette, poster, quiet, scrolling, some, spread, status, wide } from './parts.ts'
import type { Item } from './parts.ts'

const way = input('requests', capability.name)
const f = (field: string) => way.field(field)
const something = some(f('count'))
const empty = nothing('done_all', 'Nothing on the way', f('count'))
const top = heading('downloading', 'On the way', count(f('count')))
const request = (height: number, tall: boolean) => (item: Item) => line(12, poster(item.poster!, height, tall ? 6 : 4),
  wide(lines(3, name(item.title!, tall ? 14 : 13), ...(tall ? [dotted(item.detail!, item.person!)] : []), status(item), when(bar(item.percent!), some(item.percent!)))))

const base = widget('satorusaka.seerr.way', '1.1.0', 'On the way', [way], {
  '2x2': artwork(column(0, empty, when(spread(4, caption('downloading', 'On the way'), lines(3, name(f('title'), 15), quiet(f('note'), 11, 'secondary'), when(bar(f('percent'), 'white', 'track'), some(f('percent'))))), something)), { image: f('still'), fill: 'image', when: [something] }),
  '4x2': column(0, empty, when(column(4, top, scrolling(f('items'), most.way, 4, request(42, false))), something)),
  '4x3..4x8': column(0, empty, when(column(6, top, scrolling(f('items'), most.way, 6, request(54, true))), something)),
}, {}, palette)

const item = (title: string, detail: string, person: string, state: string, note: string, percent: number, art: number) => ({ title, detail, person, state, note, percent, poster: `demo.picture.${art}` })
export const sample = { count: 4, title: 'The Long Orbit', state: 'downloading', note: '62% · 18 min left', percent: 62, still: 'demo.picture.6', items: [
  item('The Long Orbit', 'Movie · 2026', 'Alex', 'downloading', '62% · 18 min left', 62, 6), item('Salt & Cedar', 'Movie · 2025', 'Sam', 'failed', 'Couldn’t send to Radarr', 0, 8),
  item('Paper Foxes', 'Seasons 1 and 2', 'Sam', 'partial', '1 of 2 seasons ready', 50, 5), item('Night Ferry', 'Movie · 2026', 'Kit', 'approved', 'Out digitally 14 Jan', 0, 7),
] }
export default preview(base, { reports: { requests: sample } })
