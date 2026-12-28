import { defineExtension } from 'haku-sdk/extension'
import { pending, problems, recent, stats, trending, way } from './src/capabilities.ts'
import { complications } from './src/complications.ts'
import pendingWidget from './src/pending.ts'
import problemsWidget from './src/problems.ts'
import recentWidget from './src/recent.ts'
import statsWidget from './src/stats.ts'
import trendingWidget from './src/trending.ts'
import wayWidget from './src/way.ts'

export default defineExtension({
  id: 'satorusaka.seerr',
  title: 'Seerr',
  description: 'Approve media requests and see what’s on the way, from your own Seerr.',
  icon: 'approval',
  iconFile: 'icon.png',
  repository: 'satorusaka/haku-seerr',
  version: '1.1.0',
  haku: '0.3.0',
  widgets: [pendingWidget, wayWidget, recentWidget, statsWidget, problemsWidget, trendingWidget],
  complications,
  capabilities: [pending, way, recent, stats, problems, trending],
  credit: { label: 'TMDB', url: 'https://www.themoviedb.org' },
  settings: [
    { key: 'address', label: 'Seerr address', type: 'address' },
    { key: 'apiKey', label: 'API key', secret: true },
  ],
  apiKey: { setting: 'apiKey', create: { setting: 'address', path: '/settings/main' } },
  runtime: {
    module: 'src/module.ts',
    refreshSeconds: 30,
    actions: true,
    network: [{ host: 'image.tmdb.org', purpose: 'Shows the posters of requested movies and shows' }],
    local: [{ setting: 'address', protocols: ['http', 'https'], purpose: 'Reads requests from Seerr, and answers one or adds one when you tap its button' }],
    sendTo: { apiKey: ['local:address'] },
  },
})
