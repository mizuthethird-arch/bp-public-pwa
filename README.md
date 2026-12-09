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
