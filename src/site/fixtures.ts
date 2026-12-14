import type { SiteData } from './types'

export const FIXTURE: SiteData = {
  menu: {
    categories: [
      {
        slug: 'raciones',
        name: 'Raciones',
        items: [
          {
            id: 'p-1',
            name: 'Pulpo á feira',
            description: 'Pimentón, aceite y sal gorda.',
            badge: null,
            photo_url: null,
            photo_thumb_url: null,
            variants: [
              { id: 'v-1', name: 'Media', price_cents: 1100 },
              { id: 'v-2', name: 'Ración', price_cents: 1900 },
            ],
            prices_cents: [1100, 1900],
            is_available: true,
            sold_out_reason: null,
            allergens: [{ code: 'molluscs', name: 'Moluscos', may_contain: false }],
            pairs_with: ['p-2'],
          },
          {
            id: 'p-2',
            name: 'Albariño, copa',
            description: 'Rías Baixas. Fresco y salino.',
            badge: null,
            photo_url: 'https://bp.localhost/media/p-2/large.webp',
            photo_thumb_url: 'https://bp.localhost/media/p-2/thumb.webp',
            variants: [{ id: 'v-3', name: 'Única', price_cents: 320 }],
            prices_cents: [320],
            is_available: false,
            sold_out_reason: 'agotado',
            allergens: [{ code: 'sulphites', name: 'Sulfitos', may_contain: false }],
            pairs_with: [],
          },
        ],
      },
    ],
  },
  today: { date: '2026-12-14', plato_del_dia: null, temporada: [], de_la_casa: [] },
  venue: {
    name: 'Bar Praza',
    address_line: 'Praza Maior 1',
    postal_code: '27001',
    city: 'Lugo',
    country: 'ES',
    lat: 43.01,
    lng: -7.55,
    phone_e164: '+34982000000',
    maps_url: 'https://maps.example/praza',
    instagram_url: null,
    facebook_url: null,
    default_locale: 'es',
    timezone: 'Europe/Madrid',
    amenities: ['wifi'],
  },
}
