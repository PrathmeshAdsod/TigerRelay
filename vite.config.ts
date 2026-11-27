import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { pdfInventory } from './src/exposure.ts'
const languagePath = 'readers/eng-v1/eng.traineddata.gz'
const language = () =>
  readFileSync(
    new URL(
      './node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
      import.meta.url,
    ),
  )
export default defineConfig({
  plugins: [
    {
      name: 'local-ocr-language',
      configureServer(server) {
        server.middlewares.use('/release-components.json', (_req, res) => {
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Cache-Control', 'no-store')
          res.end(
            JSON.stringify(
              pdfInventory(
                JSON.parse(readFileSync('package-lock.json', 'utf8')),
              ),
            ),
          )
        })
        server.middlewares.use('/' + languagePath, (_req, res) => {
          res.setHeader('Content-Type', 'application/gzip')
          res.end(language())
        })
      },
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'release-components.json',
          source: JSON.stringify(
            pdfInventory(JSON.parse(readFileSync('package-lock.json', 'utf8'))),
          ),
        })
        this.emitFile({
          type: 'asset',
          fileName: 'assets/worker.min.js.LICENSE.txt',
          source: readFileSync(
            new URL(
              './node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt',
              import.meta.url,
            ),
          ),
        })
        this.emitFile({
          type: 'asset',
          fileName: languagePath,
          source: language(),
        })
      },
    },
  ],
  build: { license: { fileName: 'third-party-packages.md' } },
})
