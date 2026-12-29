import { button, icon, input, pager, paint, preview, setting, stack, toggleSetting, value, when, widget } from 'haku-sdk/widgets'
import { most, problems as capability } from './capabilities.ts'
import { column, heading, is, line, lines, name, nothing, pages, palette, quiet, since, size, some, spread, wide } from './parts.ts'
import type { Item } from './parts.ts'

const problems = input('problems', capability.name)
const f = (field: string) => problems.field(field)
const settings = { allow: toggleSetting('Allow marking as fixed', false) }
const allowed = is(setting(settings, 'allow'), true)
const something = some(f('count'))
const empty = nothing('thumb_up', 'No problems', f('count'))

const kind = (item: Item) => stack({ axis: 'horizontal', align: 'center', gap: 0 }, ...([['subtitles', 'subtitles'], ['audio', 'volume_up'], ['video', 'videocam'], ['other', 'help']] as const)
  .map(([kind, glyph]) => when(paint(icon(glyph, undefined, 20), 'warn'), is(item.kind!, kind))))

const base = widget('satorusaka.seerr.problems', '1.1.0', 'Reported problems', [problems], {
  '2x2': column(0, empty, when(spread(4, heading('report', 'Problems'), value(f('count'), { typography: size(34, 'light') }), lines(2, name(f('title')), quiet(f('detail')))), something)),
  '4x2..4x6': column(0, empty, when(column(4, heading('report', 'Reported problems', pager()), pages(f('items'), most.problems, 41, item => line(12, kind(item), wide(lines(2, name(item.title!), since(item.detail!, item.at!))),
    when(button(undefined, problems.action('fixed'), { label: 'Fixed', shape: 'pill', size: 'small', icon: 'check', confirm: true, args: { id: item.id! } }), allowed)))), something)),
}, settings, palette)

export const sample = { count: 2, title: 'Moss', detail: 'Subtitles · Sam', items: [
  { id: '2', title: 'Moss', detail: 'Subtitles · Sam', at: '2026-12-12T08:00:00Z', kind: 'subtitles' }, { id: '1', title: 'Harbour Lights', detail: 'Audio · S1 E4 · Kit', at: '2026-12-09T10:00:00Z', kind: 'audio' },
] }
export default preview(base, { reports: { problems: sample } })
