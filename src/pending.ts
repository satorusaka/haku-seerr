import { button, capsule, icon, input, pager, preview, setting, stack, toggleSetting, value, when, widget } from 'haku-sdk/widgets'
import type { WidgetRef } from 'haku-sdk/widgets'
import { most, pending as capability } from './capabilities.ts'
import { beside, column, count, dotted, first, heading, is, line, lines, name, nothing, pages, palette, poster, quiet, row, since, size, some, spread, wide } from './parts.ts'
import type { Item } from './parts.ts'

const pending = input('pending', capability.name)
const f = (field: string) => pending.field(field)
const settings = { allow: toggleSetting('Allow approve and decline', false) }
const allowed = is(setting(settings, 'allow'), true)
const something = some(f('count'))
const empty = nothing('task_alt', 'Nothing to approve', f('count'))

/** Approving is one tap. Declining takes a second. */
const answers = (id: WidgetRef, look: { shape: 'round'; size: 'small' } | { shape: 'wide'; show: 'icon' }) => [
  button(undefined, pending.action('decline'), { label: 'Decline', icon: 'close', confirm: true, args: { id }, ...look }),
  button(undefined, pending.action('approve'), { label: 'Approve', icon: 'check', look: 'accent', args: { id }, ...look }),
]
const request = (height: number, tall: boolean) => (item: Item) => line(12, poster(item.poster!, height, tall ? 6 : 4),
  wide(lines(2, name(item.title!, tall ? 14 : 13), ...(tall ? [quiet(item.detail!), since(item.person!, item.at!)] : [dotted(item.person!, item.detail!)]))),
  when(row(14, ...answers(item.id!, { shape: 'round', size: 'small' })), allowed))

const base = widget('satorusaka.seerr.pending', '1.1.0', 'Waiting for approval', [pending], {
  '2x1': capsule(line(12, icon('approval', undefined, 24), stack({ axis: 'vertical', align: 'start', gap: 0 },
    when(stack({ axis: 'horizontal', align: 'baseline', gap: 4 }, value(f('count'), { typography: size(15, 'medium') }), when(name('request', 15), is(f('count'), 1)), when(name('requests', 15), { field: f('count'), above: 1 })), something),
    when(quiet(f('people'), 12, 'secondary'), something), when(quiet('No requests', 13, 'secondary'), is(f('count'), 0))))),
  '2x2': column(0, empty, when(spread(6, heading('approval', 'To approve', count(f('count'))),
    first(f('items'), item => stack({ axis: 'vertical', align: 'stretch', gap: 0 }, ...beside(item.poster!, allowed, [name(item.title!, 13, 2), since(item.person!, item.at!)],
      [name(item.title!, 13, 3), quiet(item.person!), value(item.at!, { format: 'duration', direction: 'since', style: 'largest', level: 'tertiary', typography: size(11) })], row(8, ...answers(item.id!, { shape: 'wide', show: 'icon' })))))), something)),
  '4x2..4x3': column(0, empty, when(column(4, heading('approval', 'To approve', pager()), pages(f('items'), most.pending, 41, request(40.5, false))), something)),
  '4x4..4x8': column(0, empty, when(column(8, heading('approval', 'Waiting for approval', count(f('count'))), pages(f('items'), most.pending, 58, request(54, true))), something)),
}, settings, palette)

const item = (id: string, title: string, detail: string, person: string, at: string, art: number) => ({ id, title, detail, person, at, poster: `demo.picture.${art}` })
const items = [
  item('40', 'Kestrel', 'Movie · 2026', 'Sam', '2026-12-12T09:40:00Z', 1), item('39', 'Harbour Lights', 'Seasons 1 and 2', 'Alex', '2026-12-12T07:00:00Z', 2), item('38', 'Low Tide', 'Movie · 2025', 'Kit', '2026-12-11T09:00:00Z', 3),
  item('37', 'Moss', 'Movie · 2026', 'Sam', '2026-12-10T09:00:00Z', 4), item('36', 'Paper Foxes', 'Season 3', 'Alex', '2026-12-08T09:00:00Z', 5),
]
export const sample = { count: 5, people: 'Sam, Alex, Kit', items }
export default preview(base, { reports: { pending: sample } })
