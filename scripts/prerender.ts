import { loadSiteData } from '../src/site/data'
import { FIXTURE, inEveryLanguage } from '../src/site/fixtures'
import { renderSite } from '../src/site/render'

const base = process.env['API_BASE']
const data = base === undefined ? inEveryLanguage(FIXTURE) : await loadSiteData(base)
const files = renderSite(data, 'dist', {
  script: '/p/assets/islands.js',
  style: '/p/assets/site.css',
})
console.log(`prerendered ${String(files.length)} pages from ${base ?? 'the fixture'}`)
