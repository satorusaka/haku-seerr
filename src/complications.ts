import { concat, defineComplication, fmt, input } from 'haku-sdk/widgets'
import { way as capability } from './capabilities.ts'
import { sample } from './way.ts'

// The request closest to done, and how far it is.
const requests = input('requests', capability.name)
const some = [{ field: requests.field('count'), above: 0 }]
const title = requests.field('title'), note = requests.field('note')

const way = defineComplication({
  key: 'satorusaka.seerr.way-reading', release: '1.0.0', title: 'On the way', shape: 'inline', inputs: [requests],
  content: {
    icon: 'downloading', text: fmt.when(some, title, 'Nothing on the way'), label: fmt.when(some, note, 'Requests'),
    spoken: fmt.when(some, concat('On the way: ', title, ', ', note), 'Nothing on the way'), short: 'Requests',
  },
  preview: { reports: { requests: sample } },
})

export const complications = [way]
