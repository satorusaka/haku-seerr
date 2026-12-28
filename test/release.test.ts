import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

// `haku verify` checks that the release matches the source and that Haku accepts it. These are the promises to the Owner.
const read = async (path: string) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'))
const { widgets, complications, connection, runtime } = await read('haku-extension.json')

test('the release has six widgets, and asks for an address and a key', () => {
  assert.deepEqual(widgets.map(({ path }: { path: string }) => path).sort(), ['pending', 'problems', 'recent', 'stats', 'trending', 'way'].map(name => `release/satorusaka.seerr.${name}.widget.json`))
  assert.deepEqual(connection.settings.map(({ key, secret = false }: { key: string; secret?: boolean }) => [key, secret]), [['address', false], ['apiKey', true]])
})

test('only Seerr gets the key, and posters come from The Movie Database', () => {
  assert.deepEqual(runtime.network.map(({ host }: { host: string }) => host), ['image.tmdb.org'])
  assert.deepEqual(runtime.local.map(({ setting }: { setting: string }) => setting), ['address'])
  assert.deepEqual(runtime.sendTo, { apiKey: ['local:address'] })
})

test('buttons are off until the Owner turns them on', async () => {
  for (const name of ['pending', 'problems', 'trending']) assert.match(JSON.stringify((await read(`release/satorusaka.seerr.${name}.widget.json`)).settings ?? (await read(`release/satorusaka.seerr.${name}.widget.json`))), /"default":false|"initial":false/)
})

test('the release has one reading for full pages', () => {
  assert.deepEqual(complications.map(({ path }: { path: string }) => path).sort(), ['way'].map(name => `release/satorusaka.seerr.${name}-reading.complication.json`))
})
