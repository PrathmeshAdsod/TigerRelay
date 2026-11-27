export const acceptedFiles = '.txt,.md,.csv,.pdf,.png,.jpg,.jpeg,.webp'
export async function readSource(file: File, progress: (v: string) => void) {
  if (file.size > 8_000_000)
    throw Error('Choose a file under 8 MB, or paste a relevant excerpt.')
  const ext = file.name.toLowerCase().split('.').pop()
  let text: string,
    scope = 'Review the excerpt before saving.'
  if (ext === 'pdf') {
    progress('Reading PDF text on this device…')
    const [pdf, worker] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    pdf.GlobalWorkerOptions.workerSrc = worker.default
    const task = pdf.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      useWorkerFetch: false,
      useSystemFonts: false,
    })
    try {
      const doc = await task.promise,
        pages = []
      const count = Math.min(6, doc.numPages)
      for (let i = 1; i <= count; i++) {
        const page = await doc.getPage(i)
        const content = await page.getTextContent()
        pages.push(
          content.items
            .map((s) => ('str' in s ? s.str + (s.hasEOL ? '\n' : ' ') : ''))
            .join('')
            .trim(),
        )
        page.cleanup()
      }
      text = pages.join('\n\n')
      scope =
        'Extracted embedded text from ' +
        count +
        ' of ' +
        doc.numPages +
        ' pages. Check wording and reading order.'
      if (!text.trim())
        throw Error(
          'This PDF has no readable text on the pages checked. Add a screenshot of the page to read it with OCR.',
        )
    } finally {
      await task.destroy()
    }
  } else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext ?? '')) {
    progress('Preparing the English image reader on this device…')
    const bitmap = await createImageBitmap(file)
    const pixels = bitmap.width * bitmap.height
    bitmap.close()
    if (pixels > 16_000_000)
      throw Error('Crop the image to the relevant text (up to 16 megapixels).')
    const [ocr, workerPath, corePath] = await Promise.all([
      import('tesseract.js'),
      import('tesseract.js/dist/worker.min.js?url'),
      import('tesseract.js-core/tesseract-core-lstm.wasm.js?url'),
    ])
    let fail: (e: Error) => void = () => {}
    const failed = new Promise<never>((_, reject) => {
      fail = reject
    })
    const timer = setTimeout(
      () =>
        fail(
          Error(
            'The image reader timed out. Try a smaller crop or paste the text.',
          ),
        ),
      60000,
    )
    let instance: Awaited<ReturnType<typeof ocr.createWorker>> | undefined
    let finished = false
    try {
      const loading = ocr.createWorker('eng', ocr.OEM.LSTM_ONLY, {
        workerPath: workerPath.default,
        corePath: corePath.default,
        langPath: new URL('/readers/eng-v1', location.origin).href,
        workerBlobURL: false,
        cacheMethod: 'none',
        errorHandler: () =>
          fail(
            Error(
              'The image reader could not load. Reconnect once or paste the text.',
            ),
          ),
        logger: (m) => {
          if (m.status === 'recognizing text')
            progress(
              'Reading image on this device · ' +
                Math.round(m.progress * 100) +
                '%',
            )
        },
      })
      void loading.then(
        (w) => {
          if (finished) void w.terminate()
        },
        () => {},
      )
      instance = await Promise.race([loading, failed])
      text = (await Promise.race([instance.recognize(file), failed])).data.text
    } finally {
      finished = true
      clearTimeout(timer)
      await instance?.terminate()
    }
    scope =
      'Read with English OCR. Check names, numbers and punctuation against the image.'
  } else if (['txt', 'md', 'csv'].includes(ext ?? '')) {
    text = await file.text()
    if (text.includes('\0'))
      throw Error('Save this text as UTF-8 or paste the excerpt.')
  } else throw Error('Use a text file, text PDF, PNG, JPEG or WebP image.')
  text = text.trim()
  if (!text)
    throw Error(
      'No readable text found. Paste an excerpt or use a clearer image.',
    )
  if (text.length > 5500)
    scope +=
      ' Showing the first 5,500 characters. You can paste a different excerpt.'
  return { text: text.slice(0, 5500), scope }
}
