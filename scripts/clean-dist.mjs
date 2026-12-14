import { mkdirSync, readdirSync, rmSync } from 'node:fs'

// dist can be a mounted folder, so its content goes and the folder stays
mkdirSync('dist', { recursive: true })
for (const entry of readdirSync('dist')) rmSync(`dist/${entry}`, { recursive: true, force: true })
