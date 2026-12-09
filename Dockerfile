# syntax=docker/dockerfile:1
ARG NODE_IMAGE=node:22-bookworm-slim@sha256:4b150b48b4116e2a22f2c39cc27025fbf4f153e2078fd3b14d159fdb5c7279da

FROM ${NODE_IMAGE} AS dev
ARG PNPM_VERSION=12.16.1
RUN npm install --global "pnpm@${PNPM_VERSION}" && pnpm --version
WORKDIR /app
EXPOSE 5173
HEALTHCHECK --interval=10s --timeout=5s --retries=30 --start-period=60s CMD node -e "fetch('http://127.0.0.1:5173/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "pnpm install --frozen-lockfile && pnpm dev"]
