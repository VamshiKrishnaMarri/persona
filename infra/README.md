# Infrastructure

Local development infrastructure. Application code runs on the host; only
backing services are containerized.

## Local services

```bash
docker compose -f infra/docker-compose.yml up -d   # start Postgres + Redis
docker compose -f infra/docker-compose.yml down    # stop
docker compose -f infra/docker-compose.yml down -v # stop and wipe data
```

| Service  | Port | Local URL                                             |
| -------- | ---- | ----------------------------------------------------- |
| Postgres | 5432 | `postgresql://persona:persona@localhost:5432/persona` |
| Redis    | 6379 | `redis://localhost:6379`                              |

These match the defaults in [`.env.example`](../.env.example).

## Production

Managed services (no containers to operate):

- **Postgres** → [Neon](https://neon.tech)
- **Redis** → managed Redis on [Railway](https://railway.app)
- **API** → Railway, built from [`apps/api/Dockerfile`](../apps/api/Dockerfile)

See [`docs/0012-development.md`](../docs/0012-development.md) for the full
environment and deployment strategy.
