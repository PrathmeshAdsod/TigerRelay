import { dataDirectory } from './location.ts'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { openProducer } from './producer.ts'
const dir = dataDirectory()
mkdirSync(dir, { recursive: true })
const producer = openProducer(join(dir, 'sample-source.sqlite'))
try {
  console.log(
    'Wrote benign sample event ' +
      producer.emit() +
      '. The collector will ingest it on its next read.',
  )
} finally {
  producer.close()
}
