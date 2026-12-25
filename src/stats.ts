import { frame, icon, input, mapClamp, modify, paint, preview, rect, repeatList, scene, sceneSize, stack, text, value, widget } from 'haku-sdk/widgets'
import { most, stats as capability } from './capabilities.ts'
import { apart, bar, count, heading, line, lines, palette, quiet, row, size, spread, wide } from './parts.ts'

const stats = input('stats', capability.name)
const f = (field: string) => stats.field(field)

const month = stack({ axis: 'horizontal', align: 'baseline', gap: 3 }, text(f('month'), 'body', size(12)), quiet('this month', 12))
const total = (field: string, label: string) => stack({ axis: 'vertical', align: 'start', gap: 0 }, value(f(field), { digits: 0, typography: size(24, 'light') }), quiet(label, 12, 'secondary'))
const totals = stack({ axis: 'horizontal', align: 'start', justify: 'between', gap: 8 }, total('pending', 'To approve'), total('way', 'On the way'), total('ready', 'Ready'), total('declined', 'Declined'))

const dot = (ink: 'movies' | 'shows') => modify(scene([8, 8], [rect(0, 0, 8, 8, ink, 4)], { equivalent: ink }), frame({ width: 8, height: 8 }))
const legend = (field: 'movies' | 'shows') => row(5, dot(field), count(f(field)), quiet(field, 12, 'secondary'))
const split = lines(7, modify(scene('fill', [rect(0, 0, sceneSize.width, 6, 'shows', 3), rect(0, 0, mapClamp(f('moviesShare'), 0, 100, 0, sceneSize.width), 6, 'movies', 3)], { equivalent: 'Movies and shows' }), frame({ width: 'fill', height: 6 })),
  apart(8, legend('movies'), legend('shows')))

const people = lines(9, quiet('Who asks most', 12, 'secondary'), repeatList(f('people'), { limit: most.people, gap: 9, item: item => line(10,
  modify(quiet(item.name!, 12, 'secondary'), frame({ width: 52 })), wide(bar(item.share!, 'accent', 'rail', 6)), modify(stack({ axis: 'horizontal', justify: 'end' }, count(item.count!)), frame({ width: 30 }))) }))
const reading = (glyph: 'schedule' | 'downloading' | 'check_circle', label: string, field: string, ink: string) => apart(8, row(6, paint(icon(glyph, undefined, 15), ink), quiet(label, 13, 'secondary')), count(f(field), 14))

const base = widget('satorusaka.seerr.stats', '1.0.0', 'Request stats', [stats], {
  '2x2': spread(4, heading('bar_chart', 'Requests'), reading('schedule', 'To approve', 'pending', 'warn'), reading('downloading', 'On the way', 'way', 'accent'), reading('check_circle', 'Ready', 'ready', 'good')),
  '4x2': spread(8, heading('bar_chart', 'Requests', month), totals, split),
  '4x4': spread(10, heading('bar_chart', 'Requests', month), totals, split, people),
}, {}, palette)

export const sample = {
  pending: 5, way: 4, ready: 148, declined: 11, movies: 112, shows: 57, moviesShare: 66, month: '+14',
  people: [['Sam', 71], ['Alex', 52], ['Kit', 31], ['Robin', 15]].map(([name, count]) => ({ name, count, share: Number(count) / 71 * 100 })),
}
export default preview(base, { reports: { stats: sample } })
