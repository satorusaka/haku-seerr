// What the six widgets share: their colours and the small pieces they are made of.
import { clip, fitList, frame, icon, image, joined, layoutPriority, level, mapClamp, modify, padding, paint, rect, scene, sceneSize, stack, text, value, when } from 'haku-sdk/widgets'
import type { WidgetNode, WidgetPredicate, WidgetRef } from 'haku-sdk/widgets'
import type { State } from './capabilities.ts'

export type Item = Readonly<Record<string, WidgetRef>>
type Words = string | WidgetRef
type Glyph = Parameters<typeof icon>[0]

export const palette = {
  good: { light: '#1f9d55', dark: '#4cd97b' }, warn: { light: '#b86e00', dark: '#f5b83d' }, bad: { light: '#d1372c', dark: '#ff6b5e' }, rail: { light: '#dbdbd8', dark: '#313236' },
  movies: { light: '#6f5ce0', dark: '#8b7cf6' }, shows: { light: '#1f93a8', dark: '#4cc3d9' },
  // On a picture, which is dark in both themes.
  white: { light: '#ffffff', dark: '#ffffff' }, track: { light: '#7d818b', dark: '#7d818b' },
}

export const size = (size: number, weight: 'light' | 'regular' | 'medium' = 'regular') => ({ size, weight })
export const is = (field: WidgetRef, equals: string | boolean | number): WidgetPredicate => ({ field, equals })
export const some = (field: WidgetRef): WidgetPredicate => ({ field, above: 0 })

export const row = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'horizontal', align: 'center', gap }, ...nodes)
export const line = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'horizontal', align: 'center', justify: 'start', gap }, ...nodes)
export const apart = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'horizontal', align: 'center', justify: 'between', gap }, ...nodes)
export const lines = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'vertical', align: 'stretch', gap }, ...nodes)
export const column = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'vertical', align: 'stretch', justify: 'start', gap, fill: true }, ...nodes)
export const spread = (gap: number, ...nodes: WidgetNode[]) => stack({ axis: 'vertical', align: 'stretch', justify: 'between', gap, fill: true }, ...nodes)
export const wide = (node: WidgetNode) => modify(node, frame({ width: 'fill' }))

export const name = (words: Words, points = 13, most = 1) => text(words, 'body', { ...size(points, 'medium'), lines: most })
export const quiet = (words: Words, points = 11, ink: 'secondary' | 'tertiary' = 'tertiary') => level(text(words, 'body', { size: points, lines: 1 }), ink)
export const dotted = (first: WidgetRef, second: WidgetRef) => level(text(joined(' · ', first, second), 'body', { size: 11, lines: 1 }), 'tertiary')
/** Words, then how long ago: "Sam · 20 min". The words are the first to shorten. */
export const since = (words: WidgetRef, at: WidgetRef, ink: 'secondary' | 'tertiary' = 'tertiary') => stack({ axis: 'horizontal', align: 'baseline', justify: 'start', gap: 3 },
  quiet(words, 11, ink), quiet('·', 11, ink), modify(value(at, { format: 'duration', direction: 'since', style: 'largest', level: ink, typography: size(11) }), layoutPriority(1)))
export const count = (of: WidgetRef, points = 12) => value(of, { digits: 0, typography: size(points, 'medium') })

export const heading = (glyph: Glyph, title: string, ...end: WidgetNode[]) => apart(8, line(6, level(icon(glyph, undefined, 16), 'secondary'), level(name(title), 'secondary')), ...end)
/** The same on top of a picture. */
export const caption = (glyph: Glyph, title: string) => line(5, icon(glyph, undefined, 14), name(title, 12))

/** A middle-of-the-tile line for when there is nothing to show. */
export const nothing = (glyph: Glyph, words: string, unless: WidgetRef) => when(stack({ axis: 'vertical', align: 'center', justify: 'center', gap: 6, fill: true },
  level(icon(glyph, undefined, 28), 'tertiary'), quiet(words, 13, 'secondary')), is(unless, 0))

export const bar = (percent: WidgetRef, ink = 'accent', rail = 'rail', height = 3) => modify(scene('fill', [
  rect(0, 0, sceneSize.width, height, rail, height / 2), rect(0, 0, mapClamp(percent, 0, 100, 0, sceneSize.width), height, ink, height / 2),
], { equivalent: percent, fallback: 'No progress' }), frame({ width: 'fill', height }))

/** What stands in for a title without a poster. Haku shades the box and centres this in it. */
const blank = level(icon('movie', undefined, 18), 'tertiary')
export const poster = (source: WidgetRef, height: number, corner = 6) => modify(image(source, blank), frame({ width: height * 2 / 3, height }), clip(corner))

const looks: Record<State, [glyph: Glyph, ink: string | null]> = {
  waiting: ['schedule', 'warn'], approved: ['hourglass_empty', null], downloading: ['downloading', 'accent'], partial: ['incomplete_circle', 'accent'], ready: ['check_circle', 'good'], declined: ['block', null], failed: ['error', 'bad'],
}
/** How far a request has come, in its colour. `glyphs`: with the symbol in front. */
export const status = (item: Item, glyphs = true) => stack({ axis: 'horizontal', align: 'center', justify: 'start', gap: 3 }, ...Object.entries(looks).map(([state, [glyph, ink]]) => {
  const inked = (node: WidgetNode) => ink ? paint(node, ink) : level(node, 'secondary')
  return when(stack({ axis: 'horizontal', align: 'center', justify: 'start', gap: 3 }, ...(glyphs ? [inked(icon(glyph, undefined, 13))] : []), inked(text(item.note!, 'body', { size: 11, lines: 1 }))), is(item.state!, state))
}))

/** A poster beside words: larger in a small tile without buttons, where there is room for it. */
export const beside = (source: WidgetRef, buttons: WidgetPredicate, words: WidgetNode[], more: WidgetNode[], ...end: WidgetNode[]) => [
  when(lines(20, line(10, poster(source, 42, 5), wide(lines(2, ...words))), ...end), buttons),
  when(line(10, poster(source, 72), wide(lines(3, ...more))), { ...buttons, not: true }),
]
/** One item of a list as a whole small tile. A button there names the item it was drawn for, also when a newer one has just come in. */
export const first = (source: WidgetRef, tile: (item: Item) => WidgetNode) => fitList(source, { limit: 1, key: item => item.id!, overflow: 'page', row: tile })
/** A list whose arrows turn its pages, for rows with buttons. */
export const pages = (source: WidgetRef, limit: number, height: number, row: (item: Item) => WidgetNode) => fitList(source, {
  limit, key: item => item.id!, overflow: 'page', row: item => modify(row(item), frame({ width: 'fill', height })),
})
/** A list that slowly scrolls by itself when it is longer than its tile. */
export const scrolling = (source: WidgetRef, limit: number, air: number, row: (item: Item) => WidgetNode) => fitList(source, {
  limit, overflow: 'scroll', row: item => modify(row(item), padding({ horizontal: 0, vertical: air })),
})
