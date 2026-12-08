# Deploy (dev, stg, prod)

Repo chỉ build image (`api`, `migrate`, `socket`, `worker`, `web`). File compose chạy trên server nằm **trên server**, không nằm trong repo
(`/srv/<stack>/docker-compose.yaml`, mỗi dự án một thư mục, dùng chung stack `infra` và `edge`).
Sau khi đẩy image, CI gọi server để cập nhật. Lý do: [ADR 0008](../decisions/0008-tu-deploy-stg-qua-ssh-forced-command.md).

```
tag vX.Y.Z (main)      ─▶ check ─▶ images (:prod, :X.Y.Z, …)   ─▶ deploy ─ssh─▶ /srv/turbo-prod/deploy.sh prod-sha-<7>
Run workflow develop   ─▶ check ─▶ images (:dev, :dev-sha-<7>) ─▶ deploy ─ssh─▶ /srv/turbo-dev/deploy.sh  dev-sha-<7>
Run workflow release/* ─▶ check ─▶ images (:stg, :stg-sha-<7>) ─▶ deploy ─ssh─▶ /srv/turbo-stg/deploy.sh  stg-sha-<7>
```

| Môi trường | Domain                                           | Stack trên server | Tự deploy khi                |
| ---------- | ------------------------------------------------ | ----------------- | ---------------------------- |
| dev        | `dev.turbo-dev.site` (`api.dev.`, `socket.dev.`) | `/srv/turbo-dev`  | chỉ khi chạy tay (ADR 0024)  |
| stg        | `stg.turbo-dev.site` (`api.stg.`, `socket.stg.`) | `/srv/turbo-stg`  | chỉ khi chạy tay (ADR 0024)  |
| prod       | `turbo-dev.site` (`api.`, `socket.`)             | `/srv/turbo-prod` | tạo tag `vX.Y.Z` trên `main` |

Prod chưa bật _Required reviewers_: tạo tag là deploy prod luôn. Muốn duyệt tay thì bật trong
GitHub → Settings → Environments → `prod`.

## GitHub Environment (`dev`, `stg`, `prod`)

| Loại     | Tên                  | Giá trị                                     |
| -------- | -------------------- | ------------------------------------------- |
| variable | `PUBLIC_API_URL`     | `https://api.<domain>/api`                  |
| variable | `PUBLIC_SOCKET_URL`  | `https://socket.<domain>`                   |
| variable | `DEPLOY_HOST`        | `ubuntu@<server>`                           |
| variable | `DEPLOY_KNOWN_HOSTS` | host key của server (`ssh-keyscan <host>`)  |
| secret   | `DEPLOY_SSH_KEY`     | private key **chỉ** dùng cho môi trường này |

Environment không có `DEPLOY_*` → job `deploy` bỏ qua (chỉ build image).

## Phía server

Mỗi môi trường một key, bị khoá vào script của chính nó bằng forced command: không mở được shell,
không chạy được lệnh khác; đầu vào duy nhất là tag image (`stg`, `prod`, `X.Y.Z` hoặc
`<env>-sha-<hex>`).

```
# ~ubuntu/.ssh/authorized_keys
command="/srv/turbo-dev/deploy.sh",restrict ssh-ed25519 AAAA… ci-deploy turbo dev
command="/srv/turbo-stg/deploy.sh",restrict ssh-ed25519 AAAA… ci-deploy turbo stg
```

`/srv/turbo-<env>/deploy.sh`: lock → ghi `TAG` vào `.env` → `docker compose pull` → `up -d`
(migrate chạy trước) → chờ `turbo-<env>-api-1` healthy → xoá image turbo cũ. Pull / up lỗi → trả
`TAG` cũ về `.env`.

### Worker (ADR 0040)

Cron (nhắc việc 07:30 / 19:00) chạy trong image `worker`, không còn trong `api`. Compose trên server
không nằm trong repo, nên **trước khi** deploy bản đầu tiên có worker, thêm service này vào
`/srv/turbo-<env>/docker-compose.yaml` (thiếu thì không ai nhận nhắc việc):

```yaml
worker:
  image: ghcr.io/<owner>/<repo>-worker:${TAG}
  restart: unless-stopped
  environment:
    APP_ENV: ${APP_ENV}
    # Cùng DATABASE_URL (schema của môi trường) và REDIS_URL (Redis DB của môi trường) với service api
    DATABASE_URL: …
    REDIS_URL: …
  depends_on:
    migrate:
      condition: service_completed_successfully
  healthcheck:
    test:
      ['CMD-SHELL', 'wget -qO- http://127.0.0.1:3003/worker/health || exit 1']
    interval: 10s
    timeout: 5s
    retries: 5
```

Worker không cần route qua Caddy (không có domain), không cần `JWT_SECRET`, S3, OAuth hay
Elasticsearch. Một container worker mỗi môi trường là đủ; chạy thêm thì mỗi lần cron vẫn chỉ chạy một lần (`JobRunner` khoá qua Redis). Kiểm tra sau deploy:
`docker logs turbo-<env>-worker-1` có dòng `Worker running`.

Hàng đợi BullMQ (api thêm job, worker xử lý) nằm trên Redis của `infra`, key `<env>:bull:*`. Redis
**PHẢI** đặt `maxmemory-policy noeviction` (mặc định của Redis), nếu không Redis có thể âm thầm xoá
job khi đầy bộ nhớ. Kiểm tra: `redis-cli CONFIG GET maxmemory-policy`. Thiếu worker thì job (thông
báo cho mọi người, announcement) nằm chờ trong queue, worker lên lại thì chạy tiếp.

Mỗi môi trường có dữ liệu riêng trên `infra` dùng chung:

| Môi trường | Schema Postgres | Redis DB | Bucket RustFS |
| ---------- | --------------- | -------- | ------------- |
| dev        | `turbo_dev`     | 4        | `turbo-dev`   |
| stg        | `turbo_stg`     | 2        | `turbo-stg`   |
| prod       | `turbo_prod`    | 3        | `turbo`       |

### Thêm một môi trường

1. `/srv/turbo-<env>/`: copy `docker-compose.yaml` và `deploy.sh` từ stack có sẵn (đổi tên container
   `turbo-stg` → `turbo-<env>`); `.env` (chmod 600) với `DOMAIN`, `APP_ENV`, `POSTGRES_SCHEMA`,
   `REDIS_DB`, `STORAGE_BUCKET`, `JWT_SECRET` riêng. Schema được tạo khi migrate chạy lần đầu; bucket
   phải tạo tay trong RustFS.
2. `/srv/edge/sites/turbo-<env>.caddy` (upstream theo **tên container**), rồi
   `docker exec edge-caddy-1 caddy reload --config /etc/caddy/Caddyfile`.
3. DNS: bản ghi A `<env>` và `*.<env>` → IP server. Caddy tự lấy chứng chỉ.
4. Key deploy mới (`ssh-keygen -t ed25519`), public key vào `authorized_keys` với forced command,
   private key vào secret `DEPLOY_SSH_KEY` của Environment; điền các variable ở bảng trên.
5. OAuth: thêm redirect URI của `api.<domain>` vào client của từng provider.

## Deploy tay / rollback

```bash
ssh ubuntu@<server> '/srv/turbo-stg/deploy.sh stg-sha-<7 hex>'
```

Tag `<env>-sha-…` nào còn trên ghcr đều deploy lại được bằng lệnh này. Tag sha **có tên môi trường**:
`develop` và `release/*` có thể build cùng một commit (release vừa tách từ develop); tag `sha-…`
chung từng bị image dev đè, stg kéo nhầm bản dev.

Deploy dev / stg khi cần: GitHub → Actions → _ci_ → _Run workflow_, chọn `develop` (dev) hoặc
`release/X.Y.Z` / `hotfix/X.Y.Z` (stg). Bình thường chỉ dev ở local rồi tag lên prod (ADR 0024).
