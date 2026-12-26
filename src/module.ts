import { defineRuntimeModule } from 'haku-sdk/runtime'
import type { RuntimeContext, RuntimeReport, RuntimeResource } from 'haku-sdk/runtime'
import { most, pending as pendingCapability, problems as problemsCapability, recent as recentCapability, stats as statsCapability, trending as trendingCapability, way as wayCapability } from './capabilities.ts'
import type { State } from './capabilities.ts'

type Settings = { address: string }
type Context = RuntimeContext<Settings>
type Kind = 'movie' | 'tv'

/** Seerr's own numbers. */
const answer = { pending: 1, approved: 2, declined: 3, failed: 4, completed: 5 }
const media = { unknown: 1, pending: 2, processing: 3, partial: 4, available: 5, blocked: 6, deleted: 7 }
const issueKinds: Record<number, 'video' | 'audio' | 'subtitles' | 'other'> = { 1: 'video', 2: 'audio', 3: 'subtitles', 4: 'other' }
const issueWords = { video: 'Video', audio: 'Audio', subtitles: 'Subtitles', other: 'Other' }

type Person = { id: number; displayName?: string; requestCount?: number }
type Download = { size?: number; sizeLeft?: number; status?: string; timeLeft?: string }
type Media = { tmdbId: number; mediaType: Kind; status: number; status4k: number; downloadStatus?: Download[]; downloadStatus4k?: Download[] }
type Request = { id: number; status: number; createdAt: string; type: Kind; is4k?: boolean; media: Media; seasons?: { seasonNumber: number; status: number }[]; requestedBy?: Person }
type Issue = { id: number; issueType: number; problemSeason?: number; problemEpisode?: number; createdAt: string; createdBy?: Person; media: Media }
type Page<T> = { pageInfo: { results: number }; results: T[] }
type Counts = { total: number; movie: number; tv: number; pending: number; declined: number; processing: number; available: number; completed: number }
type Release = { iso_3166_1: string; release_dates: { type: number; release_date: string }[] }
type Details = { title?: string; name?: string; releaseDate?: string; firstAirDate?: string; posterPath?: string | null; backdropPath?: string | null; releases?: { results?: Release[] } }
type Trend = Details & { id: number; mediaType: string; mediaInfo?: Media | null }

const second = 1_000, minute = 60 * second, hour = 60 * minute, day = 24 * hour
/** How long an answer serves. Haku asks for up to 20 resources a call, so calls close together share one read. */
const fresh = { requests: 10 * second, person: 5 * minute, issues: minute, list: 5 * minute, trending: 15 * minute }

const serverKey = 'server'
const personKey = (id: number) => `user:${id}`

const server = (ctx: Context) => (ctx.settings.address.includes('://') ? ctx.settings.address : `http://${ctx.settings.address}`).replace(/\/+$/, '')

/** `read`: takes the answer apart, for one with much more in it than is needed. */
async function get<T>(ctx: Context, path: string, read: (text: string) => T = JSON.parse): Promise<T> {
  const response = await ctx.fetch(`${server(ctx)}/api/v1${path}`, { headers: { 'x-api-key': ctx.secret('apiKey') } })
  if (response.status === 401 || response.status === 403) throw ctx.keyRejected('Seerr doesn’t know this key.')
  const location = response.headers.location
  if (response.status >= 300 && response.status < 400 && location) {
    throw new Error(`This address forwards to another. Use ${new URL(location, server(ctx)).origin} instead.`)
  }
  let found: T | undefined
  try { found = response.ok ? read(await response.text()) : undefined } catch {}
  if (found !== undefined) return found
  if (response.ok || response.status === 404) throw new Error('There’s no Seerr at this address.')
  throw new Error(`Seerr answered ${response.status}.`)
}

/** `as`: the person Seerr should take this for, with their permissions and limits. */
const post = (ctx: Context, path: string, body?: unknown, as?: string) => ctx.fetch(`${server(ctx)}/api/v1${path}`, {
  method: 'POST', headers: { 'x-api-key': ctx.secret('apiKey'), 'content-type': 'application/json', ...(as ? { 'x-api-user': as } : {}) }, body: JSON.stringify(body ?? {}),
})

/** Keeps what a read found for a while, and forgets a read that failed. */
function remembered<T>(ms: number, read: (ctx: Context, key: string) => Promise<T>) {
  const kept = new Map<string, { at: number; value: Promise<T> }>()
  return {
    get(ctx: Context, key = '') {
      const known = kept.get(key)
      if (known && ctx.now() - known.at < ms) return known.value
      const entry = { at: ctx.now(), value: read(ctx, key) }
      kept.set(key, entry)
      entry.value.catch(() => { if (kept.get(key) === entry) kept.delete(key) })
      return entry.value
    },
    forget: () => kept.clear(),
  }
}

/** Titles and posters come through Seerr from The Movie Database, which may be slow. The rest doesn't wait for them. */
const patience = 4 * second
const within = <T>(work: Promise<T>) => Promise.race([work, new Promise<undefined>(done => setTimeout(() => done(undefined), patience))])

const page = (ctx: Context, query: string) => get<Page<Request>>(ctx, `/request?sort=added&${query}`)
const newest = 100
/** Every list makes Seerr ask Radarr and Sonarr for their profiles, so the newest requests answer whatever they can. */
const requests = remembered(fresh.requests, async ctx => {
  const [counts, latest, failed] = await Promise.all([get<Counts>(ctx, '/request/count'), page(ctx, `take=${newest}`), page(ctx, `take=${most.way}&filter=failed`)])
  const all = latest.pageInfo.results <= newest
  const waiting = latest.results.filter(({ status }) => status === answer.pending)
  const moving = latest.results.filter(isMoving)
  const [pending, processing] = await Promise.all([
    all || waiting.length >= Math.min(counts.pending, most.pending) ? waiting : page(ctx, `take=${most.pending}&filter=pending`).then(({ results }) => results),
    all || moving.length >= counts.processing ? moving : page(ctx, 'take=50&filter=processing').then(({ results }) => results),
  ])
  return { counts, latest: latest.results, all, pending, processing, failed: failed.results, failedCount: failed.pageInfo.results }
})
type Requests = Awaited<ReturnType<typeof requests.get>>
/** Someone whose requests are older than the newest hundred. */
const older = remembered(fresh.person, async (ctx, id) => (await page(ctx, `take=${most.recent}&requestedBy=${id}`)).results)
const issues = remembered(fresh.issues, ctx => get<Page<Issue>>(ctx, `/issue?take=${most.problems}&filter=open&sort=added`))
const list = remembered(fresh.list, async ctx => {
  const [{ applicationTitle }, users] = await Promise.all([
    get<{ applicationTitle?: string }>(ctx, '/settings/public'), get<Page<Person>>(ctx, '/user?take=50&sort=requests&sortDirection=desc'),
  ])
  return { name: cut(applicationTitle || 'Seerr', 120), people: users.results }
})
const trends = remembered(fresh.trending, async ctx => (await get<{ results: Trend[] }>(ctx, '/discover/trending?page=1')).results
  .filter(({ mediaType, mediaInfo }) => (mediaType === 'movie' || mediaType === 'tv') && mediaInfo?.status !== media.blocked).slice(0, most.trending))

async function popularNow(ctx: Context) {
  try {
    const found = await within(trends.get(ctx))
    if (!found) trends.forget()
    return found
  } catch (error) {
    ctx.log('warn', `No trending titles: ${(error as Error).message}`)
    return undefined
  }
}

const statusOf = ({ is4k, media }: Request) => is4k ? media.status4k : media.status
const downloadsOf = ({ is4k, media }: Request) => (is4k ? media.downloadStatus4k : media.downloadStatus) ?? []
const isMoving = (request: Request) => request.status === answer.approved && statusOf(request) !== media.available && statusOf(request) !== media.deleted

/** Haku refuses control characters, and half an emoji, which a cut can leave behind. */
const cut = (words: string, length: number) => (words.length > length ? `${words.slice(0, length - 1).trimEnd()}…` : words).replace(/[\p{Cc}\p{Cs}]/gu, ' ')
const nameOf = (person?: Person) => cut(person?.displayName || 'Someone', 64)
const image = (path: string | null | undefined, width: string) => path && /^\/[\w.-]+$/.test(path) ? `https://image.tmdb.org/t/p/${width}${path}` : null
const poster = (path?: string | null) => image(path, 'w342'), still = (path?: string | null) => image(path, 'w780')
const yearOf = (date?: string) => /^\d{4}/.exec(date ?? '')?.[0] ?? ''
const listed = (...words: string[]) => words.filter(Boolean).join(' · ')

/** What a title is called. A request only has its number. */
type Title = { name: string; year: string; poster: string | null; backdrop: string | null; out: { words: string; date: string } | null; at: number }
type Titles = Record<string, Title>
let titles: Titles | undefined
const titleKey = ({ mediaType, tmdbId }: Pick<Media, 'mediaType' | 'tmdbId'>) => `${mediaType}:${tmdbId}`
const kept = 400
/** The most titles one refresh asks for. The rest follow at the next one. */
const lookups = 24
/** Titles that couldn't be read: when, and how often in a row. */
const misses = new Map<string, { at: number; times: number }>()
/** Tries again after half a minute, one, two, and so on up to half an hour. */
const waits = (key: string, now: number) => { const miss = misses.get(key); return miss ? now - miss.at < Math.min(30, 2 ** (miss.times - 2)) * minute : false }
/** How often in a row Haku was asked to come back early for titles there was no time for. Seerr keeps finding them meanwhile. */
let hurries = 0
/** The cast, the crew and where to watch are most of a title's few hundred KB, and come after everything used here. */
function detailsOf(text: string): Details {
  const end = text.indexOf(',"credits":{')
  if (end > 0) try { return JSON.parse(`${text.slice(0, end)}}`) } catch {}
  return JSON.parse(text)
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "14 Jan", or "14 Jan 2028" in another year. */
function dayOf(date: string, now: number) {
  const [year, month, of] = date.split('-').map(Number)
  return `${of} ${months[month! - 1]}${year === new Date(now).getUTCFullYear() || Date.parse(date) - now < 180 * day ? '' : ` ${year}`}`
}

/** When a title comes out: a movie to stream or buy, or else in cinemas, and a show's first episode. */
function outOf(kind: Kind, found: Details): Title['out'] {
  const date = (value?: string) => /^\d{4}-\d{2}-\d{2}/.exec(value ?? '')?.[0]
  if (kind === 'tv') { const first = date(found.firstAirDate); return first ? { words: 'Starts', date: first } : null }
  const dates = (type: number) => (found.releases?.results ?? []).flatMap(({ release_dates }) => release_dates).filter(release => release.type === type).map(({ release_date }) => date(release_date)).filter(found => found !== undefined).sort()
  const digital = dates(4)[0]
  if (digital) return { words: 'Out digitally', date: digital }
  const cinemas = dates(3)[0] ?? date(found.releaseDate)
  return cinemas ? { words: 'In cinemas', date: cinemas } : null
}

/** Finds the names of these titles, first come first served. One that can't be read has none for now. */
async function name(ctx: Context, wanted: Media[]) {
  titles ??= await ctx.store.get<Titles>('titles') ?? {}
  const known = titles
  const stale = (key: string) => { const title = known[key]; return !title || ctx.now() - title.at > (title.out && Date.parse(title.out.date) > ctx.now() ? day : 14 * day) }
  const lacking = [...new Map(wanted.map(media => [titleKey(media), media])).entries()].filter(([key]) => stale(key) && !waits(key, ctx.now()))
  const missing = lacking.slice(0, lookups)
  if (!missing.length) return
  const named: [string, Title][] = [], waiting = [...missing]
  let answered = 0, over = false
  const look = async () => {
    for (let next = waiting.shift(); next && !over; next = waiting.shift()) {
      const [key, { mediaType, tmdbId }] = next
      try {
        const details = await get(ctx, `/${mediaType}/${tmdbId}`, detailsOf)
        named.push([key, {
          name: cut(details.title || details.name || 'Untitled', 120), year: yearOf(details.releaseDate ?? details.firstAirDate), poster: details.posterPath ?? null, backdrop: details.backdropPath ?? null,
          out: outOf(mediaType, details), at: ctx.now(),
        }])
        misses.delete(key)
      } catch (error) {
        if (over) return
        misses.set(key, { at: ctx.now(), times: (misses.get(key)?.times ?? 0) + 1 })
        ctx.log('warn', `No title for ${mediaType} ${tmdbId}: ${(error as Error).message}`)
      }
      answered++
    }
  }
  // Haku sends four requests at once, also ones a call left behind. The fourth stays free for the next refresh.
  await within(Promise.all([look(), look(), look()]))
  over = true
  if (answered === lacking.length) hurries = 0
  else if (hurries++ < 6) await ctx.resources.reload()
  if (!named.length) return
  const all = Object.entries({ ...titles, ...Object.fromEntries(named) })
  titles = Object.fromEntries(all.sort(([, a], [, b]) => b.at - a.at).slice(0, kept))
  await ctx.store.set('titles', titles)
}
const titleOf = (media: Media): Title => titles?.[titleKey(media)]
  ?? { name: misses.has(titleKey(media)) ? 'Unknown title' : 'Loading…', year: '', poster: null, backdrop: null, out: null, at: 0 }

/** "Season 2", "Seasons 1 and 2", "4 seasons". */
function seasonsOf(numbers: number[]) {
  const sorted = numbers.filter(number => number > 0).sort((a, b) => a - b)
  if (!sorted.length) return numbers.length ? 'Specials' : 'Show'
  return sorted.length === 1 ? `Season ${sorted[0]}` : sorted.length === 2 ? `Seasons ${sorted[0]} and ${sorted[1]}` : `${sorted.length} seasons`
}
const detailOf = (request: Request) => listed(request.type === 'movie' ? 'Movie' : seasonsOf((request.seasons ?? []).map(({ seasonNumber }) => seasonNumber)),
  request.type === 'movie' ? titleOf(request.media).year : '', request.is4k ? '4K' : '')

/** Radarr's "01:23:45", or "1.02:03:04" with days. */
function minutesOf(time?: string) {
  const [, days, hours, minutes] = /^(?:(\d+)\.)?(\d+):(\d+):\d+/.exec(time ?? '') ?? []
  return hours === undefined ? 0 : Number(days ?? 0) * 1440 + Number(hours) * 60 + Number(minutes)
}
function leftOf(minutes: number) {
  if (minutes < 60) return `${Math.max(1, minutes)} min left`
  if (minutes >= 2880) return `${Math.round(minutes / 1440)} days left`
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''} left`
}

type Progress = { state: State; note: string; short: string; percent: number }
/** `note` has room for a sentence; `short` goes under a poster. */
function progressOf(request: Request, now: number): Progress {
  const at = (state: State, note: string, short = note, percent = 0) => ({ state, note, short, percent })
  if (request.status === answer.pending) return at('waiting', 'Waiting')
  if (request.status === answer.declined) return at('declined', 'Declined')
  if (request.status === answer.failed) return at('failed', `Couldn’t send to ${request.type === 'movie' ? 'Radarr' : 'Sonarr'}`, 'Failed')
  if (request.status === answer.completed || statusOf(request) === media.available) return statusOf(request) === media.deleted ? at('approved', 'Removed') : at('ready', 'Ready')

  const downloads = downloadsOf(request).filter(({ size }) => (size ?? 0) > 0)
  if (downloads.length) {
    const [size, left] = [downloads.reduce((sum, { size }) => sum + size!, 0), downloads.reduce((sum, { sizeLeft }) => sum + (sizeLeft ?? 0), 0)]
    const percent = Math.min(100, Math.max(0, Math.floor((size - left) / size * 100)))
    const every = (status: string) => downloads.every(download => download.status?.toLowerCase() === status)
    const minutes = Math.max(...downloads.map(({ timeLeft }) => minutesOf(timeLeft)))
    const rest = percent === 100 ? 'Importing' : every('paused') ? 'Paused' : downloads.some(({ timeLeft }) => timeLeft) ? leftOf(minutes) : every('queued') ? 'Queued' : ''
    return at('downloading', percent === 100 ? rest : listed(`${percent}%`, rest), percent === 100 ? rest : `${percent}%`, percent)
  }
  const seasons = request.seasons ?? [], ready = seasons.filter(({ status }) => status === answer.completed).length
  if (ready) return at('partial', `${ready} of ${seasons.length} seasons ready`, 'Part ready', Math.round(ready / seasons.length * 100))
  if (statusOf(request) === media.partial) return at('partial', 'Part ready')
  const { out } = titleOf(request.media)
  return at('approved', out && Date.parse(out.date) > now ? `${out.words} ${dayOf(out.date, now)}` : 'Approved', 'Approved')
}

function pendingReport({ counts, pending }: Requests) {
  const items = pending.slice(0, most.pending).map(request => {
    const title = titleOf(request.media)
    return { id: String(request.id), title: title.name, detail: detailOf(request), person: nameOf(request.requestedBy), at: request.createdAt, poster: poster(title.poster) }
  })
  return { count: Math.max(counts.pending, items.length), people: cut([...new Set(items.map(({ person }) => person))].join(', '), 160), items }
}

const places: State[] = ['downloading', 'failed', 'partial', 'approved']
const isBy = (person?: number) => (request: Request) => person === undefined || request.requestedBy?.id === person
function wayReport({ counts, processing, failed, failedCount }: Requests, now: number, person?: number) {
  const mine = [...processing, ...failed].filter(isBy(person))
  const items = mine.map(request => ({ request, ...progressOf(request, now) })).sort((a, b) => places.indexOf(a.state) - places.indexOf(b.state) || b.percent - a.percent || b.request.id - a.request.id)
    .map(({ request, state, note, percent }) => ({ title: titleOf(request.media).name, detail: detailOf(request), person: nameOf(request.requestedBy), state, note, percent, poster: poster(titleOf(request.media).poster), still: still(titleOf(request.media).backdrop) }))
  const [first] = items
  return {
    count: person === undefined ? Math.max(counts.processing + failedCount, items.length) : items.length, title: first?.title ?? '', state: first?.state ?? 'approved', note: first?.note ?? '', percent: first?.percent ?? 0, still: first?.still ?? null,
    items: items.slice(0, most.way).map(({ still: _, ...item }) => item),
  }
}

function recentReport(latest: Request[], now: number) {
  const [first] = latest
  return {
    count: latest.length, title: first ? titleOf(first.media).name : '', person: first ? nameOf(first.requestedBy) : '', at: first?.createdAt ?? null, still: first ? still(titleOf(first.media).backdrop) : null,
    items: latest.slice(0, most.recent).map(request => { const { state, short } = progressOf(request, now); return { title: titleOf(request.media).name, state, note: short, poster: poster(titleOf(request.media).poster) } }),
  }
}

function statsReport({ counts, latest, failedCount }: Requests, people: Person[], now: number) {
  const month = latest.filter(({ createdAt }) => createdAt.slice(0, 7) === new Date(now).toISOString().slice(0, 7)).length
  const top = people.filter(({ requestCount }) => requestCount).slice(0, most.people), high = top[0]?.requestCount ?? 1
  return {
    // What Seerr calls available leaves out the requests it has closed as completed.
    pending: counts.pending, way: counts.processing + failedCount, ready: counts.available + counts.completed, declined: counts.declined,
    movies: counts.movie, shows: counts.tv, moviesShare: counts.total ? counts.movie / counts.total * 100 : 0, month: `+${month}${month === newest ? '+' : ''}`,
    people: top.map(person => ({ name: nameOf(person), count: person.requestCount!, share: person.requestCount! / high * 100 })),
  }
}

function problemsReport({ pageInfo, results }: Page<Issue>) {
  const items = results.map(issue => {
    const kind = issueKinds[issue.issueType] ?? 'other'
    const where = issue.problemSeason ? `S${issue.problemSeason}${issue.problemEpisode ? ` E${issue.problemEpisode}` : ''}` : ''
    return { id: String(issue.id), title: titleOf(issue.media).name, detail: listed(issueWords[kind], where, nameOf(issue.createdBy)), at: issue.createdAt, kind }
  })
  return { count: Math.max(pageInfo.results, items.length), title: items[0]?.title ?? '', detail: items[0]?.detail ?? '', items }
}

/** Why Seerr didn't take a request from this display, by person and title. */
const refused = new Map<string, { words: string; at: number }>()
function trendingReport(ctx: Context, found: Trend[], { latest, processing }: Requests, person: string) {
  const items = found.map(trend => {
    const kind = trend.mediaType as Kind, id = `${kind}:${trend.id}`
    const asked = [...latest, ...processing].find(request => titleKey(request.media) === id && request.status !== answer.declined)
    const status = asked ? statusOf(asked) : trend.mediaInfo?.status
    const refusal = refused.get(`${person} ${id}`)
    const [state, note]: [State | null, string] = status === media.available ? ['ready', 'Ready'] : status === media.partial ? ['partial', 'Part ready']
      : asked ? asked.status === answer.pending ? ['waiting', 'Waiting'] : asked.status === answer.failed ? ['failed', 'Failed'] : ['approved', 'On the way']
        : status === media.processing ? ['approved', 'On the way'] : status === media.pending ? ['waiting', 'Waiting']
          : refusal && ctx.now() - refusal.at < 5 * minute ? ['failed', refusal.words] : [null, '']
    return { id, title: cut(trend.title || trend.name || 'Untitled', 120), detail: listed(kind === 'movie' ? 'Movie' : 'Show', yearOf(trend.releaseDate ?? trend.firstAirDate)), poster: poster(trend.posterPath), state, note }
  })
  const first = items.find(({ state }) => !state) ?? items[0]
  return { count: items.length, offer: first ? [first] : [], items }
}

type Listed = Awaited<ReturnType<typeof list.get>>
/** What Haku was told there is, to notice a new, renamed or removed person. */
let told = ''
const signature = ({ name, people }: Listed) => JSON.stringify([name, people.map(person => [person.id, nameOf(person)]).sort(([a], [b]) => Number(a) - Number(b))])

const sensors = [
  { key: 'pending', label: 'Requests to approve', icon: 'approval', count: ({ counts }: Requests) => counts.pending },
  { key: 'way', label: 'Requests on the way', icon: 'downloading', count: ({ counts, failedCount }: Requests) => counts.processing + failedCount },
]

export const { identify, catalog, refresh, invoke } = defineRuntimeModule<Settings>({
  async identify(ctx) {
    const { version, commitTag } = await (await ctx.fetch(`${server(ctx)}/api/v1/status`)).json<{ version?: string; commitTag?: string }>()
    return version && commitTag ? `Seerr ${version}` : null
  },

  async catalog(ctx) {
    list.forget()
    const [from] = await Promise.all([list.get(ctx), requests.get(ctx)])
    told = signature(from)
    return [
      { key: serverKey, label: from.name, icon: 'approval', order: 0, default: true, capabilities: [pendingCapability.name, wayCapability.name, recentCapability.name, statsCapability.name, problemsCapability.name] },
      ...sensors.map(({ key, label, icon }): RuntimeResource => ({ key, label, icon, order: 1, partOf: serverKey, capabilities: ['sensor.number.v1'] })),
      { key: 'problems', label: 'Reported problems', icon: 'report', order: 1, partOf: serverKey, capabilities: ['sensor.number.v1'] },
      ...from.people.map((person): RuntimeResource => ({ key: personKey(person.id), label: nameOf(person), icon: 'person', order: 2, partOf: serverKey, capabilities: [wayCapability.name, recentCapability.name, trendingCapability.name] })),
    ]
  },

  async refresh(ctx, keys) {
    const now = ctx.now()
    const asked = keys.filter(key => key.startsWith('user:')).map(key => key.slice('user:'.length))
    const [from, found] = await Promise.all([list.get(ctx), requests.get(ctx)])
    if (signature(from) !== told) await ctx.resources.reload()
    const people = from.people.filter(({ id }) => asked.includes(String(id)))

    const [reported, popular, latest] = await Promise.all([
      keys.includes(serverKey) || keys.includes('problems') ? issues.get(ctx) : undefined,
      // Seerr asks The Movie Database, which is no reason to lose everything else.
      people.length ? popularNow(ctx) : undefined,
      Promise.all(people.map(async ({ id, requestCount = 0 }) => {
        const own = found.latest.filter(isBy(id))
        return found.all || own.length >= Math.min(most.recent, requestCount) ? own : older.get(ctx, String(id))
      })),
    ])
    await name(ctx, [
      ...(keys.includes(serverKey) ? [...found.pending.slice(0, 6), ...found.processing, ...found.failed, ...found.latest.slice(0, most.recent), ...found.pending] : []),
      ...latest.flatMap(own => own.slice(0, most.recent)), ...found.processing.filter(({ requestedBy }) => asked.includes(String(requestedBy?.id))), ...(reported?.results ?? []),
    ].map(({ media }) => media))

    return keys.flatMap((key): RuntimeReport[] => {
      if (key === serverKey) return [
        { key, capability: pendingCapability.name, value: pendingReport(found) },
        { key, capability: wayCapability.name, value: wayReport(found, now) },
        { key, capability: recentCapability.name, value: recentReport(found.latest, now) },
        { key, capability: statsCapability.name, value: statsReport(found, from.people, now) },
        { key, capability: problemsCapability.name, value: problemsReport(reported!) },
      ]
      if (key === 'problems') return [{ key, capability: 'sensor.number.v1', value: { value: reported!.pageInfo.results, digits: 0 } }]
      const sensor = sensors.find(sensor => sensor.key === key)
      if (sensor) return [{ key, capability: 'sensor.number.v1', value: { value: sensor.count(found), digits: 0 } }]
      const index = people.findIndex(({ id }) => personKey(id) === key), person = people[index]
      return [
        { key, capability: wayCapability.name, value: person ? wayReport(found, now, person.id) : null },
        { key, capability: recentCapability.name, value: person ? recentReport(latest[index]!, now) : null },
        { key, capability: trendingCapability.name, value: person && popular ? trendingReport(ctx, popular, found, String(person.id)) : null },
      ]
    })
  },

  async invoke(ctx, { key, capability, action, args }) {
    const id = String(args.id ?? '')
    const read = async (response: Awaited<ReturnType<typeof post>>) => {
      requests.forget(); older.forget(); issues.forget()
      await ctx.resources.reload()
      return response.ok ? 'accepted' as const : 'declined' as const
    }
    /** Seerr's CSRF protection turns away every change, also one with the key. */
    const words = async (response: Awaited<ReturnType<typeof post>>) => (await response.json<{ message?: string }>().catch(() => undefined))?.message ?? ''
    const explain = (status: number, message: string) => ctx.log('warn', /csrf/i.test(message) ? 'Turn off CSRF protection in Seerr’s network settings to use the buttons.' : `Seerr answered ${status}: ${message || 'no reason given'}`)

    if (key === serverKey && /^\d+$/.test(id)) {
      const path = capability === pendingCapability.name && (action === 'approve' || action === 'decline') ? `/request/${id}/${action}`
        : capability === problemsCapability.name && action === 'fixed' ? `/issue/${id}/resolved` : undefined
      if (!path) return 'declined'
      const response = await post(ctx, path)
      if (!response.ok) explain(response.status, await words(response))
      return read(response)
    }

    const [, person] = /^user:(\d+)$/.exec(key) ?? [], [, kind, number] = /^(movie|tv):(\d+)$/.exec(id) ?? []
    if (capability !== trendingCapability.name || action !== 'request' || !person || !kind) return 'declined'
    const response = await post(ctx, '/request', { mediaType: kind, mediaId: Number(number), ...(kind === 'tv' ? { seasons: 'all' } : {}) }, person)
    // 202: Seerr found no season left to ask for.
    if (response.status !== 201) {
      const message = await words(response)
      explain(response.status, message)
      refused.set(`${person} ${id}`, { words: /quota/i.test(message) ? 'Limit reached' : response.status === 403 ? 'Not allowed' : 'Didn’t work', at: ctx.now() })
    }
    await read(response)
    return response.status === 201 ? 'accepted' : 'declined'
  },
})
