// Run with the path to the pinned financial/logos/bank directory in the README.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { bankThumbnails } from '../app/assets/banks/thumbnails.ts'

const source = process.argv[2]
if (!source) throw new Error('Pass the path to the financial/logos/bank directory.')
const browser = await chromium.launch({ executablePath: process.env.PENNYOS_CHROMIUM_PATH })
try {
  const page = await browser.newPage()
  await page.route('**/*', route => route.abort())
  for (const [, icon] of bankThumbnails) {
    const svg = await readFile(join(source, icon + '.svg'))
    const thumbnail = await page.evaluate(async (url) => {
      const image = new Image()
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      const size = 96
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, size, size)
      const scale = size / Math.max(image.naturalWidth, image.naturalHeight)
      const width = image.naturalWidth * scale
      const height = image.naturalHeight * scale
      ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height)
      return canvas.toDataURL('image/webp', 0.95).split(',')[1]
    }, 'data:image/svg+xml;base64,' + svg.toString('base64'))
    await writeFile(new URL('../app/assets/banks/' + icon + '.webp', import.meta.url), Buffer.from(thumbnail, 'base64'))
  }
}
finally {
  await browser.close()
}
