import { button, input, pager, preview, setting, stack, toggleSetting, when, widget } from 'haku-sdk/widgets'
import type { WidgetRef } from 'haku-sdk/widgets'
import { most, trending as capability } from './capabilities.ts'
import { beside, column, first, heading, is, line, lines, name, nothing, pages, palette, poster, quiet, row, some, spread, status, wide } from './parts.ts'
import type { Item } from './parts.ts'

const trending = input('trending', capability.name)
const f = (field: string) => trending.field(field)
const settings = { allow: toggleSetting('Allow requesting', false) }
const allowed = is(setting(settings, 'allow'), true)
const something = some(f('count'))
const empty = nothing('trending_up', 'Nothing trending', f('count'))

const ask = (id: WidgetRef, look: { shape: 'pill'; size: 'small' } | { shape: 'wide' }) => button(undefined, trending.action('request'), { label: 'Request', icon: 'add', confirm: true, args: { id }, ...look })
/** The button, or what became of the request. */
const title = (height: number, tall: boolean) => (item: Item) => line(12, poster(item.poster!, height, tall ? 6 : 4), wide(lines(2, name(item.title!, tall ? 14 : 13), quiet(item.detail!))),
  stack({ axis: 'horizontal', align: 'center', gap: 0 }, when(ask(item.id!, { shape: 'pill', size: 'small' }), { field: item.state!, present: false }, allowed), when(status(item), { field: item.state!, present: true })))

const base = widget('satorusaka.seerr.trending', '1.1.0', 'Trending', [trending], {
  '2x2': column(0, empty, when(spread(6, heading('trending_up', 'Trending'), first(f('offer'), item => stack({ axis: 'vertical', align: 'stretch', gap: 0 }, ...beside(item.poster!, allowed, [name(item.title!, 13, 2), quiet(item.detail!)], [name(item.title!, 13, 3), quiet(item.detail!), when(status(item), { field: item.state!, present: true })],
    when(row(0, ask(item.id!, { shape: 'wide' })), { field: item.state!, present: false }), when(status(item), { field: item.state!, present: true }))))), something)),
  '4x2..4x3': column(0, empty, when(column(4, heading('trending_up', 'Trending', pager()), pages(f('items'), most.trending, 41, title(40.5, false))), something)),
  '4x4..4x8': column(0, empty, when(column(8, heading('trending_up', 'Trending'), pages(f('items'), most.trending, 58, title(54, true))), something)),
}, settings, palette)

const item = (id: number, title: string, detail: string, art: number, state: string | null = null, note = '') => ({ id: `movie:${id}`, title, detail, poster: `demo.picture.${art}`, state, note })
const items = [item(1, 'Night Ferry', 'Movie · 2026', 7), item(2, 'Salt & Cedar', 'Movie · 2025', 8), item(3, 'The Long Orbit', 'Movie · 2026', 6, 'approved', 'On the way'), item(4, 'Low Tide', 'Movie · 2025', 3, 'ready', 'Ready'), item(5, 'Moss', 'Movie · 2026', 4, 'ready', 'Ready')]
export const sample = { count: 5, offer: [items[0]!], items }
export default preview(base, { reports: { trending: sample } })
