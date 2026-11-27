import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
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
        server.middlewares.use('/' + languagePath, (_req, res) => {
          res.setHeader('Content-Type', 'application/gzip')
          res.end(language())
        })
      },
      generateBundle() {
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
