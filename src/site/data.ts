import type { SiteData } from './types'

async function read<T>(base: string, path: string): Promise<T> {
  const response = await fetch(`${base}${path}`)
  if (!response.ok) throw new Error(`${path} answered ${String(response.status)}`)
  return (await response.json()) as T
}

/** The public data the pages are built from: the menu, today and the venue, read through the gateway. */
export async function loadSiteData(base: string): Promise<SiteData> {
  const [menu, today, venue] = await Promise.all([
    read<SiteData['menu']>(base, '/menu'),
    read<SiteData['today']>(base, '/menu/today'),
    read<SiteData['venue']>(base, '/venue'),
  ])
  return { menu, today, venue }
}
