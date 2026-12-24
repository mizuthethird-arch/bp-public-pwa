# bp-public-pwa

## Run it

The app runs in the platform stack: `make up` in `bp-platform` serves it at https://pedir.bp.localhost.

```
pnpm install
pnpm test:coverage
pnpm dev
```

## Pages

- `/pedido/{id}#{tracking token}`: the private tracking link of an order. It reads the order with the token and follows it live over `GET /api/v1/orders/{id}/events`, which the `bp_track` cookie set by `POST /api/v1/orders` signs. Where that cookie is missing (another device), it reads the order again every 15 s.
- `/reservar`: asks for a table over `POST /api/v1/reservations`. The bar confirms it by SMS.
- `/tarjeta-regalo`: buys a gift card and checks its balance. The payment page sends the buyer back to `/tarjeta-regalo?id={purchase}`.
- `/agenda`: the events with their filters and the sign-up. The browser keeps the id of each sign-up in `bp-rsvp`.
- `/pedir`: a gift card pays its part of the order as soon as the order is placed.

Every page counts its visit and reports its errors to `/api/v1/analytics` without cookies or identifiers (`src/site/analytics.ts`).
