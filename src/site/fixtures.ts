import type { Dish, Lang, SiteData } from './types'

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
            allergens: [{ code: 'moluscos', name: 'Moluscos', may_contain: false }],
            allergens_confirmed: true,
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
            allergens: [{ code: 'sulfitos', name: 'Sulfitos', may_contain: false }],
            allergens_confirmed: true,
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
    amenities: [{ key: 'wifi', value_text: null }],
  },
  hours: {
    weekly: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      weekday,
      is_open: weekday !== 1,
      opens_at: weekday === 1 ? null : '12:00',
      closes_at: weekday === 1 ? null : '16:00',
      second_opens_at: weekday === 5 || weekday === 6 ? '20:00' : null,
      second_closes_at: weekday === 5 || weekday === 6 ? '01:00' : null,
    })),
    closures: [
      { date: '2026-12-25', closed_all_day: true, opens_at: null, closes_at: null },
      { date: '2026-12-31', closed_all_day: false, opens_at: '12:00', closes_at: '18:00' },
    ],
  },
  agenda: [
    {
      id: 'e-2',
      title: 'Música en directo',
      category: 'music',
      description: 'Jazz en la barra.',
      starts_at: '2026-12-20T20:00:00.000Z',
      ends_at: null,
      location: null,
      capacity: 40,
      image_url: '/media/uploads/e-2.webp',
    },
    {
      id: 'e-1',
      title: 'Celta - Depor',
      category: 'football',
      description: 'Derbi en pantalla grande.',
      starts_at: '2026-12-18T19:00:00.000Z',
      ends_at: '2026-12-18T21:00:00.000Z',
      location: 'Terraza',
      capacity: null,
      image_url: 'https://evil.example/x.png',
    },
  ],
  announcements: [
    { id: 'a-1', text_es: 'Hoy cerramos a las 23:00', text_gl: 'Hoxe pechamos ás 23:00' },
  ],
  historia: {
    es: '# Historia\n\nDesde 1962 en la **Praza**. <script>alert(1)</script>',
    gl: null,
  },
  faqs: [
    { locale: 'es', question: '¿Se puede reservar?', answer: 'Sí, para grupos.' },
    { locale: 'gl', question: 'Pódese reservar?', answer: 'Si, para grupos.' },
  ],
}

/** The same site with a dish that has choices, also as the dish of the day, and a combo. */
export const CHOICES_FIXTURE: SiteData = (() => {
  const raxo: Dish = {
    id: 'p-3',
    name: 'Raxo',
    description: null,
    badge: null,
    photo_url: null,
    photo_thumb_url: null,
    variants: [{ id: 'v-raxo', name: 'Ración', price_cents: 1000 }],
    prices_cents: [1000],
    is_available: true,
    sold_out_reason: null,
    allergens: [],
    allergens_confirmed: true,
    pairs_with: [],
    modifier_groups: [
      {
        id: 'g-salsa',
        name: 'Salsa',
        min_choices: 1,
        max_choices: 1,
        modifiers: [
          { id: 'm-dulce', name: 'Dulce', price_delta_cents: 0 },
          { id: 'm-picante', name: 'Picante', price_delta_cents: 50 },
        ],
      },
      {
        id: 'g-extras',
        name: 'Extras',
        min_choices: 0,
        max_choices: 2,
        modifiers: [
          { id: 'm-queso', name: 'Queso', price_delta_cents: 150 },
          { id: 'm-bacon', name: 'Bacon', price_delta_cents: 200 },
          { id: 'm-huevo', name: 'Huevo', price_delta_cents: 100 },
        ],
      },
    ],
  }
  return {
    ...FIXTURE,
    today: { ...FIXTURE.today, plato_del_dia: raxo },
    menu: {
      categories: [...FIXTURE.menu.categories, { slug: 'carnes', name: 'Carnes', items: [raxo] }],
      bundles: [
        {
          id: 'b-1',
          name: 'Menú del día',
          description: 'Con pan y café.',
          price_cents: 1350,
          days: [1, 2, 3, 4, 5],
          starts_at: '13:00',
          ends_at: '16:00',
          courses: [
            {
              name: 'Primero',
              options: [
                {
                  id: 'o-caldo',
                  variant_id: 'v-caldo',
                  name: 'Caldo',
                  price_delta_cents: 0,
                  is_available: true,
                  allergens: [{ code: 'apio', name: 'Apio', may_contain: false }],
                  allergens_confirmed: true,
                },
                {
                  id: 'o-pulpo',
                  variant_id: 'v-1',
                  name: 'Pulpo',
                  price_delta_cents: 300,
                  is_available: false,
                  allergens: [],
                  allergens_confirmed: true,
                },
              ],
            },
            {
              name: 'Segundo',
              options: [
                {
                  id: 'o-raxo',
                  variant_id: 'v-raxo',
                  name: 'Raxo',
                  price_delta_cents: 0,
                  is_available: true,
                  allergens: [],
                  allergens_confirmed: true,
                },
              ],
            },
          ],
        },
      ],
    },
  }
})()

/** The same data for the four languages of the site. */
export const inEveryLanguage = (data: SiteData): Record<Lang, SiteData> => ({
  es: data,
  gl: data,
  en: data,
  pt: data,
})
