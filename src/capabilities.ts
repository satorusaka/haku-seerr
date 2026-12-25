import { defineCapability } from 'haku-sdk/extension'

/** What a field of a report may hold. */
type Field = Parameters<typeof defineCapability>[0]['report']['properties'][string]

const count = { type: 'number' } as const
const words = (maxLength: number) => ({ type: 'string', maxLength }) as const
const maybe = (maxLength: number) => ({ type: 'string', maxLength, nullable: true }) as const
const picture = { type: 'string', maxLength: 200, format: 'picture', nullable: true } as const
const object = <P extends Record<string, Field>>(properties: P) => ({ type: 'object' as const, required: Object.keys(properties), properties })
const list = (maxItems: number, properties: Record<string, Field>) => ({ type: 'array' as const, maxItems, items: object(properties) })
const byId = { args: object({ id: words(24) }) }

/** The most rows each list takes. */
export const most = { pending: 24, way: 20, recent: 8, problems: 20, trending: 20, people: 4 }

/** How far a request has come: asked, approved, downloading, some of its seasons, all of it, refused, or not taken by Radarr or Sonarr. */
export const states = ['waiting', 'approved', 'downloading', 'partial', 'ready', 'declined', 'failed'] as const
export type State = typeof states[number]
const state = { type: 'string' as const, maxLength: 12, enum: [...states] }

/** Requests nobody has answered, newest first. */
export const pending = defineCapability({
  name: 'satorusaka.seerr.pending.v1',
  report: object({
    count, people: words(160),
    items: list(most.pending, { id: words(24), title: words(120), detail: words(64), person: words(64), at: words(32), poster: picture }),
  }),
  actions: { approve: byId, decline: byId },
})

/** Approved, but not all there yet. The fields beside `items` are about the one closest to done. */
export const way = defineCapability({
  name: 'satorusaka.seerr.way.v1',
  report: object({
    count, title: words(120), state, note: words(48), percent: count, still: picture,
    items: list(most.way, { title: words(120), detail: words(64), person: words(64), state, note: words(48), percent: count, poster: picture }),
  }),
  actions: {},
})

/** The latest requests, whatever became of them. */
export const recent = defineCapability({
  name: 'satorusaka.seerr.recent.v1',
  report: object({
    count, title: words(120), person: words(64), at: maybe(32), still: picture,
    items: list(most.recent, { title: words(120), state, note: words(24), poster: picture }),
  }),
  actions: {},
})

export const stats = defineCapability({
  name: 'satorusaka.seerr.stats.v1',
  report: object({
    pending: count, way: count, ready: count, declined: count, movies: count, shows: count, moviesShare: count, month: words(8),
    people: list(most.people, { name: words(64), count, share: count }),
  }),
  actions: {},
})

/** What people said is wrong with a title, and the action that closes it. */
export const problems = defineCapability({
  name: 'satorusaka.seerr.problems.v1',
  report: object({
    count, title: words(120), detail: words(120),
    items: list(most.problems, { id: words(24), title: words(120), detail: words(96), at: words(32), kind: { type: 'string', maxLength: 12, enum: ['video', 'audio', 'subtitles', 'other'] } }),
  }),
  actions: { fixed: byId },
})

const popular = { id: words(24), title: words(120), detail: words(64), poster: picture, state: { ...state, nullable: true }, note: words(32) }
/** What is popular now, `offer` being the first one nobody asked for yet, and the action that asks for it as the person whose resource this is. */
export const trending = defineCapability({
  name: 'satorusaka.seerr.trending.v1',
  report: object({ count, offer: list(1, popular), items: list(most.trending, popular) }),
  actions: { request: byId },
})
