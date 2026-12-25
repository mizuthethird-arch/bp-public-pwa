const LIVE_FIELDS = ['is_available', 'allergens', 'allergens_confirmed']

/** What a part of the page was drawn from. The fields that the page updates in place do not count. */
export const versionOf = (value: unknown): string =>
  JSON.stringify(value, (key, field: unknown) => (LIVE_FIELDS.includes(key) ? undefined : field))
