// Runs the module in Haku's own sandbox against a made-up Seerr.
import assert from 'node:assert/strict'
import test from 'node:test'
import { ModuleError, startModule } from 'haku-sdk/testing'
import type { ModuleRequest } from 'haku-sdk/testing'

const now = '2026-12-24T12:00:00.000Z'
const at = 'http://192.168.1.20:5055'
const robin = { id: 1, displayName: 'Robin', email: 'robin@example.com', requestCount: 0 }, sam = { id: 2, displayName: 'Sam', email: 'sam@example.com', requestCount: 3 }
const media = (tmdbId: number, status: number, change: object = {}) => ({ tmdbId, mediaType: 'movie', status, status4k: 1, downloadStatus: [], downloadStatus4k: [], ...change })
const request = (id: number, status: number, of: ReturnType<typeof media>, change: object = {}) => ({ id, status, createdAt: '2026-12-24T11:40:00.000Z', type: of.mediaType, is4k: false, media: of, seasons: [], requestedBy: sam, ...change })
const pageOf = (results: unknown[], total = results.length) => ({ pageInfo: { results: total }, results })
const seasons = (...statuses: number[]) => statuses.map((status, index) => ({ seasonNumber: index + 1, status }))
const waiting = request(7, 1, media(601, 2))

type Answers = Record<string, unknown>
type Requests = ReturnType<typeof request>[]
const start = (all: Requests = [], answers: Answers = {}, answer?: (request: ModuleRequest) => Response | undefined, address = '192.168.1.20:5055') => startModule({
  settings: { address, apiKey: 'made-up-key' }, now,
  respond: request => {
    const { pathname, searchParams } = request.url
    const made = answer?.(request)
    if (made) return made
    const path = pathname.replace(/^\/seerr/, '').replace('/api/v1', '')
    const filter = searchParams.get('filter')
    const moving = all.filter(({ status, media }) => status === 2 && media.status !== 5)
    const lists: Record<string, Requests> = { pending: all.filter(({ status }) => status === 1), processing: moving, failed: all.filter(({ status }) => status === 4) }
    const found: Answers = {
      '/settings/public': { applicationTitle: 'Attic requests' }, '/user': pageOf([sam, robin]), '/issue': pageOf([]), '/discover/trending': { results: [] },
      '/request': pageOf(filter ? lists[filter] ?? [] : all),
      '/request/count': { total: all.length, movie: all.length, tv: 0, pending: lists.pending!.length, declined: 0, processing: moving.length, available: 1, completed: 2 },
      '/movie/601': { title: 'Kestrel', releaseDate: '2026-10-02', posterPath: '/k.jpg', backdropPath: '/kb.jpg' }, '/movie/602': { title: 'Moss', releaseDate: '2026-05-01', posterPath: null },
      '/tv/701': { name: 'Paper Foxes', firstAirDate: '2023-03-05', posterPath: '/f.jpg' }, ...answers,
    }
    return found[path] === undefined ? Response.json({ message: 'Unable to retrieve.' }, { status: 500 }) : Response.json(found[path])
  },
})
const rejects = (work: Promise<unknown>, pattern: RegExp) => assert.rejects(work, error => error instanceof ModuleError && pattern.test(error.message))
const value = (reports: { key: string; capability: string; value: unknown }[], capability: string, key = 'server') => reports.find(report => report.key === key && report.capability.includes(`${capability}.v1`))?.value as any

test('lists the server, its numbers and its people, and sends the key only to Seerr', async () => {
  await using module = await start([waiting])
  assert.deepEqual((await module.catalog()).map(({ key, label, partOf }) => [key, label, partOf]), [
    ['server', 'Attic requests', undefined], ['pending', 'Requests to approve', 'server'], ['way', 'Requests on the way', 'server'], ['problems', 'Reported problems', 'server'], ['user:2', 'Sam', 'server'], ['user:1', 'Robin', 'server'],
  ])
  assert.ok(module.requests.length && module.requests.every(({ url, headers }) => url.origin === at && new Headers(headers).get('x-api-key') === 'made-up-key'))
})

test('a wrong key, a wrong address and a redirect are told apart', async () => {
  await using refused = await start([], {}, () => Response.json({ error: 'You do not have permission to access this endpoint' }, { status: 403 }))
  await rejects(refused.catalog(), /doesn’t know this key/)
  await using other = await start([], {}, () => new Response('<html>', { status: 200 }))
  await rejects(other.catalog(), /no Seerr at this address/)
  await using moved = await start([], {}, () => new Response('', { status: 302, headers: { location: 'https://requests.example.com/login' } }))
  await rejects(moved.catalog(), /Use https:\/\/requests\.example\.com instead/)
})

test('a waiting request has its title, poster and person, and never an email', async () => {
  await using module = await start([waiting])
  await module.catalog()
  const reports = await module.refresh(['server', 'pending', 'user:2'])
  assert.deepEqual(value(reports, 'seerr.pending'), { count: 1, people: 'Sam', items: [
    { id: '7', title: 'Kestrel', detail: 'Movie · 2026', person: 'Sam', at: '2026-12-24T11:40:00.000Z', poster: 'https://image.tmdb.org/t/p/w342/k.jpg' },
  ] })
  assert.equal(value(reports, 'sensor.number', 'pending').value, 1)
  assert.ok(!JSON.stringify(reports).includes('example.com'))
})

test('a title that can’t be read doesn’t hide its request', async () => {
  await using module = await start([request(7, 1, media(999, 2))])
  await module.catalog()
  assert.equal(value(await module.refresh(['server']), 'seerr.pending').items[0].title, 'Unknown title')
})

test('says how far each request has come, the one closest to done first', async () => {
  const download = (size: number, sizeLeft: number, status = 'downloading', timeLeft = '01:05:00') => ({ size, sizeLeft, status, timeLeft })
  await using module = await start([
    request(1, 2, media(601, 3)), request(2, 4, media(602, 3)), request(3, 2, media(701, 4, { mediaType: 'tv' }), { seasons: seasons(5, 2) }),
    request(4, 2, media(603, 3, { downloadStatus: [download(100, 80)] })), request(5, 2, media(604, 3, { downloadStatus: [download(100, 38), download(100, 38)] })),
    request(6, 2, media(605, 1, { status4k: 3, downloadStatus4k: [download(100, 50, 'paused')] }), { is4k: true }),
  ], { '/movie/601': { title: 'Kestrel', releaseDate: '2026-10-02', releases: { results: [{ iso_3166_1: 'US', release_dates: [{ type: 4, release_date: '2027-01-14T00:00:00.000Z' }] }] } } })
  await module.catalog()
  const way = value(await module.refresh(['server']), 'seerr.way')
  assert.deepEqual(way.items.map(({ state, note, percent }: any) => [state, note, percent]), [
    ['downloading', '62% · 1 h 5 min left', 62], ['downloading', '50% · Paused', 50], ['downloading', '20% · 1 h 5 min left', 20],
    ['failed', 'Couldn’t send to Radarr', 0], ['partial', '1 of 2 seasons ready', 50], ['approved', 'Out digitally 14 Jan', 0],
  ])
  assert.equal(way.count, 6)
})

test('a person sees only their own requests', async () => {
  await using module = await start([waiting, request(8, 2, media(602, 3), { requestedBy: robin })])
  await module.catalog()
  const reports = await module.refresh(['user:1', 'user:2'])
  assert.deepEqual([value(reports, 'seerr.way', 'user:1').count, value(reports, 'seerr.way', 'user:2').count], [1, 0])
  assert.deepEqual(value(reports, 'seerr.recent', 'user:2').items.map(({ title, note }: any) => [title, note]), [['Kestrel', 'Waiting']])
})

test('ready counts what Seerr calls available and completed', async () => {
  await using module = await start([waiting])
  await module.catalog()
  const stats = value(await module.refresh(['server']), 'seerr.stats')
  assert.deepEqual([stats.pending, stats.ready, stats.month, stats.people], [1, 3, '+1', [{ name: 'Sam', count: 3, share: 100 }]])
})

test('approve, decline and fixed reach Seerr once each, and the lists are read again', async () => {
  await using module = await start([waiting], {}, ({ method }) => method === 'POST' ? Response.json({}) : undefined)
  await module.catalog()
  const tap = (name: string, action: string, id: string, key = 'server') => module.invoke({ key, capability: `satorusaka.seerr.${name}.v1`, action, args: { id } })
  assert.equal(await tap('pending', 'approve', '7'), 'accepted')
  assert.equal(await tap('pending', 'decline', '7'), 'accepted')
  assert.equal(await tap('problems', 'fixed', '3'), 'accepted')
  assert.equal(await tap('pending', 'approve', '7/../../user/1'), 'declined')
  assert.equal(await tap('pending', 'approve', '7', 'user:2'), 'declined')
  assert.deepEqual(module.requests.filter(({ method }) => method === 'POST').map(({ url }) => url.pathname), ['/api/v1/request/7/approve', '/api/v1/request/7/decline', '/api/v1/issue/3/resolved'])
  assert.equal(module.reloads, 3)
})

test('a request someone already answered is declined, and read again', async () => {
  await using module = await start([waiting], {}, ({ method }) => method === 'POST' ? Response.json({ message: 'Only pending requests' }, { status: 409 }) : undefined)
  await module.catalog()
  assert.equal(await module.invoke({ key: 'server', capability: 'satorusaka.seerr.pending.v1', action: 'approve', args: { id: '7' } }), 'declined')
  assert.equal(module.reloads, 1)
})

const trending = { '/discover/trending': { results: [
  { id: 602, mediaType: 'movie', title: 'Moss', releaseDate: '2026-05-01', mediaInfo: media(602, 5) }, { id: 5, mediaType: 'person', name: 'Somebody' },
  { id: 611, mediaType: 'movie', title: 'Glass Harbour', releaseDate: '2026-12-04' }, { id: 701, mediaType: 'tv', name: 'Paper Foxes', firstAirDate: '2023-03-05' },
] } }
const ask = (id: string) => ({ key: 'user:2', capability: 'satorusaka.seerr.trending.v1', action: 'request', args: { id } })

test('trending offers what nobody has, and asks for it as the chosen person', async () => {
  await using module = await start([], trending, ({ method }) => method === 'POST' ? Response.json({}, { status: 201 }) : undefined)
  await module.catalog()
  const found = value(await module.refresh(['user:2']), 'seerr.trending', 'user:2')
  assert.deepEqual(found.items.map(({ title, state }: any) => [title, state]), [['Moss', 'ready'], ['Glass Harbour', null], ['Paper Foxes', null]])
  assert.equal(found.offer[0].title, 'Glass Harbour')
  assert.equal(await module.invoke(ask('tv:701')), 'accepted')
  const sent = module.requests.find(({ method }) => method === 'POST')!
  assert.equal(new Headers(sent.headers).get('x-api-user'), '2')
  assert.deepEqual(JSON.parse(String(sent.body)), { mediaType: 'tv', mediaId: 701, seasons: 'all' })
})

test('says when a person has reached their limit', async () => {
  await using module = await start([], trending, ({ method }) => method === 'POST' ? Response.json({ message: 'Movie Quota exceeded.' }, { status: 403 }) : undefined)
  await module.catalog()
  assert.equal(await module.invoke(ask('movie:611')), 'declined')
  assert.equal(value(await module.refresh(['user:2']), 'seerr.trending', 'user:2').items[1].note, 'Limit reached')
})

test('no trending titles doesn’t hide a person’s requests', async () => {
  await using module = await start([waiting], { '/discover/trending': undefined })
  await module.catalog()
  const reports = await module.refresh(['user:2'])
  assert.equal(value(reports, 'seerr.trending', 'user:2'), null)
  assert.equal(value(reports, 'seerr.recent', 'user:2').count, 1)
})

const later = (ms: number) => new Promise(done => setTimeout(done, ms))
test('slow titles don’t hold up the rest, and are read again soon', async () => {
  const slow = new Set(['601'])
  await using module = await startModule({ settings: { address: '192.168.1.20:5055', apiKey: 'made-up-key' }, now, respond: async ({ url }) => {
    const path = url.pathname.replace('/api/v1', '')
    if (path === '/movie/601' && slow.delete('601')) await later(6000)
    return Response.json(path === '/movie/601' ? { title: 'Kestrel' } : path === '/request/count' ? { pending: 1, processing: 0, available: 0, completed: 0, declined: 0, movie: 1, tv: 0, total: 1 }
      : path === '/request' ? pageOf(url.searchParams.get('filter') === 'failed' ? [] : [waiting]) : path === '/user' ? pageOf([sam]) : path === '/issue' ? pageOf([]) : {})
  } })
  await module.catalog()
  assert.equal(value(await module.refresh(['server']), 'seerr.pending').items[0].title, 'Loading…')
  assert.equal(module.reloads, 1)
  module.advance(10_000)
  assert.equal(value(await module.refresh(['server']), 'seerr.pending').items[0].title, 'Kestrel')
  assert.equal(module.reloads, 1)
})

test('a title that failed is tried again within a minute', async () => {
  let fail = true
  await using module = await start([waiting], {}, ({ url }) => url.pathname.endsWith('/movie/601') && fail ? Response.json({}, { status: 500 }) : undefined)
  await module.catalog()
  assert.equal(value(await module.refresh(['server']), 'seerr.pending').items[0].title, 'Unknown title')
  fail = false
  module.advance(31_000)
  assert.equal(value(await module.refresh(['server']), 'seerr.pending').items[0].title, 'Kestrel')
})

test('reads a title without its cast and crew', async () => {
  await using module = await start([waiting], {}, ({ url }) => url.pathname.endsWith('/movie/601')
    ? new Response('{"title":"Kestrel","releaseDate":"2026-10-02","posterPath":"/k.jpg","credits":{"cast":[not worth reading]}}', { status: 200 }) : undefined)
  await module.catalog()
  assert.equal(value(await module.refresh(['server']), 'seerr.pending').items[0].title, 'Kestrel')
})

test('the Test button names Seerr, and sends nothing of the Owner’s', async () => {
  const answering = (answer: () => Response) => startModule({ settings: { address: '192.168.1.20:5055', apiKey: 'made-up-key' }, now, respond: ({ url }) => url.pathname === '/api/v1/status' ? answer() : new Response('', { status: 404 }) })
  await using module = await answering(() => Response.json({ version: '3.5.2', commitTag: '18a90b4', updateAvailable: false, commitsBehind: 0, restartRequired: false }))
  assert.equal(await module.identify('address'), 'Seerr 3.5.2')
  assert.ok(module.requests.length === 1 && module.requests.every(({ method, headers }) => method === 'GET' && !headers.authorization && !headers['x-api-key'] && !headers['x-emby-token'] && !headers['x-plex-token']))
  await using other = await answering(() => new Response('<html>'))
  await rejects(other.identify('address'), /no .+ at this address/)
})
