import { defineConfig } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createHash } from 'node:crypto'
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
      generateBundle(_, bundle) {
        // Bind the PDF import to an emitted, reachable module in this exact build.
        const chunks = Object.values(bundle).filter(
          (chunk) => chunk.type === 'chunk',
        )
        const entry = chunks.find(
          (chunk) =>
            chunk.isEntry && chunk.facadeModuleId?.endsWith('/index.html'),
        )
        const reader = chunks.find((chunk) =>
          Object.keys(chunk.modules).some((id) =>
            id.endsWith('/src/read-source.ts'),
          ),
        )
        const importer =
          reader &&
          Object.keys(reader.modules).find((id) =>
            id.endsWith('/src/read-source.ts'),
          )
        const directPdf =
          importer &&
          this.getModuleInfo(importer)?.dynamicallyImportedIds.find((id) =>
            id.endsWith('/pdfjs-dist/build/pdf.mjs'),
          )
        const reachable = new Set<string>()
        const library =
          directPdf && chunks.find((chunk) => directPdf in chunk.modules)
        function visit(file: string) {
          if (reachable.has(file)) return
          reachable.add(file)
          const chunk = bundle[file]
          if (chunk?.type === 'chunk')
            [...chunk.imports, ...chunk.dynamicImports].forEach(visit)
        }
        if (entry) visit(entry.fileName)
        if (
          !entry ||
          !reader ||
          !directPdf ||
          !library ||
          !reachable.has(reader.fileName) ||
          !reachable.has(library.fileName)
        )
          this.error(
            'Cannot identify the PDF reader import in the emitted entry graph.',
          )
        this.emitFile({
          type: 'asset',
          fileName: 'reader-build.json',
          source: JSON.stringify({
            entry: '/' + entry.fileName,
            reader: '/' + reader.fileName,
            library: '/' + library.fileName,
            integration: 'direct PDF.js import',
            version: JSON.parse(
              readFileSync(
                resolve(dirname(directPdf), '../package.json'),
                'utf8',
              ),
            ).version,
          }),
        })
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
      writeBundle({ dir }) {
        if (!dir)
          this.error('The reader build record needs an output directory.')
        const manifestPath = resolve(dir, 'reader-build.json')
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
        // Vite rewrites preload references after generateBundle. Hash the final served bytes.
        manifest.sha256 = createHash('sha256')
          .update(readFileSync(resolve(dir, '.' + manifest.reader)))
          .digest('hex')
        manifest.librarySha256 = createHash('sha256')
          .update(readFileSync(resolve(dir, '.' + manifest.library)))
          .digest('hex')
        writeFileSync(manifestPath, JSON.stringify(manifest))
      },
    },
  ],
  build: { license: { fileName: 'third-party-packages.md' } },
})
