import './fonts.css'
import '../styles/tokens.css'
import '../styles/kit.css'
import './site.css'
import { attachAnalytics } from './analytics'
import { mountIslands } from './islands'

attachAnalytics(window)
mountIslands(document)
