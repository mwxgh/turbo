# Turborepo base

Monorepo pnpm + Turborepo chạy các app học tập và làm việc cá nhân, đồng thời dùng làm khung cho dự án mới (xem [Dùng làm base](#dùng-làm-base-cho-dự-án-mới)).

| App (web)   | Đường dẫn  | Nội dung                                                               | Yêu cầu                                           |
| ----------- | ---------- | ---------------------------------------------------------------------- | ------------------------------------------------- |
| Trang chủ   | `/`        | Tin công nghệ (DEV.to theo chủ đề, VnExpress theo chuyên mục)          | –                                                 |
| Studio      | `/studio`  | Học lập trình: track, bài học, quiz, roadmap, sinh project mẫu         | [studio.md](docs/product/studio.md)               |
| Planner     | `/planner` | Việc, thói quen, nhật ký, ghi chú, báo cáo; trung tâm "việc hôm nay"   | [planner.md](docs/product/planner.md)             |
| Lingo       | `/lingo`   | Ngoại ngữ, luyện thi: đề, phòng thi, thẻ ôn tập, lộ trình, chat với AI | [lingo.md](docs/product/lingo.md)                 |
| Lingo Teach | `/teach`   | Soạn nội dung Lingo (item, đề, bài học, import, AI, thông báo)         | [lingo.md](docs/product/lingo.md)                 |
| Admin       | `/admin`   | Người dùng, hàng đợi, lịch chạy, dịch vụ, thông báo (ADR 0041)         | [notifications.md](docs/product/notifications.md) |

| Path                                 | Package                   | Mô tả                                                                                                                                                                                                                                                                                                                                                                                           | Port |
| ------------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `apps/api`                           | `api`                     | NestJS 12 REST API (prefix `/api`)                                                                                                                                                                                                                                                                                                                                                              | 3001 |
| `apps/socket`                        | `socket`                  | NestJS 12 + Socket.IO gateway (namespace `/events`)                                                                                                                                                                                                                                                                                                                                             | 3002 |
| `apps/worker`                        | `worker`                  | NestJS 12, việc nền: cron của mọi app trong `src/schedule/` (`@ScheduledJob` + `JobRunner`: chạy một lần mỗi lần cron dù nhiều instance, log, bắt lỗi; hiện có nhắc việc Planner 07:30 / 19:00), consumer BullMQ trong `src/queue/` (`JobProcessor`; hiện có `notifications.broadcast`); HTTP chỉ có `/worker/health` (ADR 0040)                                                                | 3003 |
| `apps/web`                           | `web`                     | Next.js 16 (App Router)                                                                                                                                                                                                                                                                                                                                                                         | 3000 |
| `apps/e2e`                           | `e2e`                     | Playwright: luồng trình duyệt của web (chỉ chạy local, ADR 0009)                                                                                                                                                                                                                                                                                                                                | –    |
| `apps/mobile`                        | `mobile`                  | Expo SDK 58 (React Native, Expo Router, NativeWind)                                                                                                                                                                                                                                                                                                                                             | 8081 |
| `packages/db`                        | `@repo/db`                | Prisma 7 + PostgreSQL (schema, migrations, seed, client)                                                                                                                                                                                                                                                                                                                                        | –    |
| `packages/types`                     | `@repo/types`             | Interface model + enum sinh từ `schema.prisma` (commit sẵn, web dùng không cần Prisma)                                                                                                                                                                                                                                                                                                          | –    |
| `packages/infra`                     | `@repo/infra`             | Client tới dịch vụ hạ tầng cho app Nest, mỗi dịch vụ một subpath: `/redis` (`RedisModule`, `@InjectRedis()`, `RedisCache`, `pingRedis`; `/redis/socket-io` cho app socket, `/redis/socket-emitter` cho api), `/elasticsearch` (`ElasticsearchModule`, `SearchIndex`, `pingElasticsearch`), `/queue` (BullMQ: `QueueModule.forRoot({ prefix })` / `.register(name)`, `@Processor`, `WorkerHost`) | –    |
| `packages/agenda`                    | `@repo/agenda`            | Nghiệp vụ dùng chung của api và worker: ngày của mọi app (`AgendaModule`, `AgendaService`, AgendaSource của Planner / Lingo / Studio), `/notifications` (`NotificationsCoreModule`, `NotificationsService`, `broadcast` qua queue), `/jobs` (contract job BullMQ: `QUEUES`, `JobPayloads`; `JobsModule`, `JobsService.add`) (ADR 0040)                                                          | –    |
| `packages/utils`                     | `@repo/utils`             | Hàm bổ trợ dùng chung server + browser: datetime (múi giờ VN), chuỗi, số, list query, `createApiFetch`, tên cookie / nhà cung cấp đăng nhập, chủ đề tin                                                                                                                                                                                                                                         | –    |
| `packages/socket-events`             | `@repo/socket-events`     | Contract Socket.IO dùng chung gateway + web (type event, namespace)                                                                                                                                                                                                                                                                                                                             | –    |
| `packages/nest-common`               | `@repo/nest-common`       | Dùng chung cho app Nest: field decorators (class-validator + Swagger), `validateDto`/`validateEnv`, `BaseEnv`, DTO danh sách/phân trang; `/auth` (JWT, argon2id, cookie), `/auth/nest` (guard, `@Public`/`@Roles`/`@CurrentUser`), `/logger`                                                                                                                                                    | –    |
| `packages/ui`                        | `@repo/ui`                | Component shadcn/ui (base-nova, Base UI) + `DataTable` (TanStack Table v9)                                                                                                                                                                                                                                                                                                                      | –    |
| `packages/tooling/tailwind-config`   | `@repo/tailwind-config`   | Tailwind CSS v4 + theme shadcn (token sáng/tối) + PostCSS dùng chung                                                                                                                                                                                                                                                                                                                            | –    |
| `packages/tooling/eslint-config`     | `@repo/eslint-config`     | ESLint flat config (mỗi file export `config`): `base`, `nest`, `next`, `react`                                                                                                                                                                                                                                                                                                                  | –    |
| `packages/tooling/typescript-config` | `@repo/typescript-config` | tsconfig: `base`, `nestjs`, `nextjs`, `node-library`, `react-library`                                                                                                                                                                                                                                                                                                                           | –    |
| `packages/tooling/vitest-config`     | `@repo/vitest-config`     | Preset Vitest dùng chung: `base`, `nest` (SWC, giữ decorator metadata), `react` (jsdom)                                                                                                                                                                                                                                                                                                         | –    |

## Yêu cầu

- Node.js 26 (`.node-version`; `engines` cho phép >= 24; nvm/fnm/mise đọc được, CI GitHub cũng dùng file này)
- pnpm 12 (`packageManager` trong `package.json`; `corepack enable`)
- Docker (Postgres, Redis, Elasticsearch, RustFS S3 chạy bằng `deploy/docker-compose.yml`)

## Bắt đầu

```bash
pnpm install
cp deploy/.env.example deploy/.env
cp packages/db/.env.example packages/db/.env
cp apps/api/.env.example apps/api/.env
cp apps/socket/.env.example apps/socket/.env
cp apps/worker/.env.example apps/worker/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env

pnpm infra:up       # start PostgreSQL + Redis + Elasticsearch + S3 local (RustFS, tự tạo bucket turbo-dev; đợi healthy)
pnpm db:deploy      # apply migrations (pnpm build sẽ tự generate Prisma client)
pnpm db:seed        # admin đầu tiên (nội dung học: pnpm --filter api content:import, ADR 0032)

pnpm dev            # chạy tất cả (build các package trước)
pnpm dev:api        # chỉ api
pnpm dev:socket
pnpm dev:worker     # cron / việc nền (ADR 0040)
pnpm dev:web
pnpm dev:mobile     # Expo dev server (quét QR bằng Expo Go, hoặc a / i cho emulator)
```

Môi trường `dev` trên máy chỉ dùng service của `pnpm infra:up` (Postgres `127.0.0.1:5432`, Redis `:6379`, Elasticsearch `:9200`, S3 `:9000`): `.env` local **không** trỏ lên server stg / prod.

Scripts khác: `pnpm build`, `pnpm lint`, `pnpm check-types`, `pnpm test`, `pnpm format` / `format:check`, `pnpm start:api|start:socket|start:worker|start:web`.

| Script                                                     | Mô tả                                                                      |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm infra:up` / `infra:down` / `infra:ps` / `infra:logs` | Quản lý container (project `turbo-base`)                                   |
| `pnpm stack:up` / `stack:down`                             | Chạy / gỡ migrate + api + socket + worker + web bằng Docker (giữ Postgres) |
| `pnpm db:migrate`                                          | Tạo + apply migration mới khi đổi `schema.prisma`                          |
| `pnpm db:deploy`                                           | Apply migrations có sẵn (CI/prod)                                          |
| `pnpm db:check`                                            | Lỗi nếu DB (đã migrate) lệch với `schema.prisma` – quên tạo migration      |
| `pnpm db:push`                                             | Đồng bộ schema không tạo migration (prototype)                             |
| `pnpm db:generate`                                         | Generate Prisma client (backend)                                           |
| `pnpm db:types`                                            | Chỉ sinh lại `packages/types/src/generated` (local, rồi commit)            |
| `pnpm db:seed` / `db:studio`                               | Seed dữ liệu / mở Prisma Studio                                            |

## Tài liệu

Tài liệu dự án (quy trình, yêu cầu, kiến trúc, ADR) ở [`docs/`](docs/README.md) – đọc trước khi code. AI agent: `AGENTS.md` / `CLAUDE.md` trỏ tới đây. Convert `.docx`/`.pdf` sang Markdown: `pnpm docs:convert <file>`.

## Kiến trúc & quy ước

### NestJS apps (`api`, `socket`, `worker`)

- **Cấu trúc `src/`** (mặc định của Nest): `main.ts`, `app.module.ts`, `app.setup.ts`, `env.ts` ở gốc `src/`; mỗi thư mục là **một module có controller/service** (api: `admin/`, `auth/`, `oauth/`, `files/`, `health/`, `lingo/`, `news/`, `notifications/`, `planner/`, `studio/`). Hạ tầng dùng chung nằm ở package: `PrismaModule`/`PrismaService`/`PrismaExceptionFilter` → `@repo/db/nest`, `jsonReplacer` → `@repo/nest-common`, `RedisIoAdapter` → `@repo/infra/redis/socket-io`.
- **ESM** (`"type": "module"`), import tương đối **không cần đuôi** (`./app.module`): type-check bằng `moduleResolution: Bundler`, khi build SWC tự thêm `.js`. Cấu hình dùng chung trong `@repo/typescript-config`: `nestjs.json` (tsconfig) + `nest.swcrc` (Nest CLI trỏ tới qua `builder.options.swcrcPath`) – app Nest mới chỉ cần `extends` và chép `nest-cli.json`. Package `@repo/*` (build bằng `tsc`) vẫn giữ đuôi `.js`.
- **Build bằng Nest CLI + SWC** (`nest build`, builder `swc` trong `nest-cli.json`, mặc định SWC của Nest + `nest.swcrc`) → `dist/` (giữ cấu trúc thư mục). Build **không** type-check – lỗi type bị chặn bởi `check-types` (turbo/CI).
- **Dev**: `nest start --watch --type-check --env-file .env` (SWC khởi động lại app ngay, `tsc` chạy song song và in lỗi type ra terminal); debug: `pnpm --filter api start:debug`.
- **Type-check**: `tsc --noEmit` với `@repo/typescript-config/nestjs.json` (đã gồm `module: ESNext`, `moduleResolution: Bundler`). Mọi package compiled đều có `tsconfig.json` (check-types toàn bộ, kể cả test) + `tsconfig.build.json` (build, bỏ test).
- **Env**: Node tự load `.env` (`--env-file-if-exists`); class `Env extends BaseEnv` tại `src/env.ts` (`BaseEnv` trong `@repo/nest-common` có sẵn `APP_ENV`, `HOST`, `CORS_ORIGINS`, `REDIS_URL` + getter `corsOrigins`; app chỉ khai báo thêm biến riêng như `PORT`, `DATABASE_URL`), dùng field decorators + `validateEnv()` (initializer = default). Env sai → app dừng ngay khi khởi động.
- **Validation**: DTO class dùng decorator từ `@repo/nest-common` + `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`, `stopAtFirstError`).
- **Môi trường**: `APP_ENV` = `dev` | `stg` | `prod` (`AppEnv` trong `@repo/utils`), độc lập với `NODE_ENV`; `/health` trả `env`. Xem [docs/process/environments.md](docs/process/environments.md).
- **Swagger**: `/api/docs` (UI), `/api/docs-json` (OpenAPI) – bật ở `dev`/`stg`, tắt ở `prod`. Field decorators tự sinh `ApiProperty`.
- **Database**: `PrismaModule.forRoot({ url: env.DATABASE_URL })` (global, từ `@repo/db/nest`) cung cấp `PrismaService`. `PrismaExceptionFilter` map lỗi Prisma → HTTP (`P2025` → 404, `P2002` → 409, `P2003` → 400).
- **Global prefix**: route HTTP của api nằm dưới `/api`, của socket dưới `/socket` (`app.setGlobalPrefix` trong `app.setup.ts`). Socket.IO không bị ảnh hưởng: path `/socket.io`, namespace `/events`.
- **Auth** (mặc định chặn): mọi route api/socket cần đăng nhập trừ `@Public()`. Email/username + mật khẩu (argon2id) hoặc OAuth Google / Facebook / GitHub (bật khi có `OAUTH_<PROVIDER>_CLIENT_ID/SECRET` trong `apps/api/.env`; liên kết tài khoản qua `UserIdentity`), access JWT 15 phút + refresh token xoay vòng; web dùng cookie httpOnly (`proxy.ts` refresh trước khi render), mobile dùng Bearer + `expo-secure-store`. Admin đầu tiên: `ADMIN_*` trong `packages/db/.env` rồi `pnpm db:seed`. Chi tiết: [docs/architecture/auth.md](docs/architecture/auth.md).
- **Bảo mật HTTP (api, `app.setup.ts` + `app.module.ts`)**:
  - `helmet`: security header; CSP chỉ bật ở `prod` (Swagger UI ở dev/stg cần inline asset).
  - Rate limit **opt-in theo controller**: gắn `@UseGuards(ThrottlerGuard)` (từ `@nestjs/throttler`) lên controller cần limit (vd. `planner`, `files`); controller không gắn thì không bị limit (vd. `health`). Bộ đếm dùng chung qua Redis (`RedisThrottlerStorage` từ `@repo/infra/redis`), mặc định `RATE_LIMIT=100` request / `RATE_LIMIT_TTL_SECONDS=60` / IP. Đổi mức cho controller/route: `@Throttle({ default: { limit, ttl } })`; bỏ một route trong controller đã gắn: `@SkipThrottle()`. **Controller mới nhận request từ ngoài nhớ gắn guard.** Chi tiết: [docs/architecture/rate-limit.md](docs/architecture/rate-limit.md).
  - Body limit: `BODY_LIMIT=100kb` cho JSON và form, áp cho cả app (middleware Express, không theo module). File upload đi thẳng lên S3 nên không cần limit lớn.
  - Sau load balancer / ingress: đặt `TRUST_PROXY=<số proxy>` để rate limit theo IP thật (`X-Forwarded-For`), nếu không mọi client chung một bộ đếm.
  - Lưu ý: Server Component / Server Action của web gọi api từ IP của server Next → chung một bộ đếm; tăng `RATE_LIMIT`, hoặc không gắn / `@SkipThrottle()` cho route đó nếu trang SSR nhiều.
- **Logging** (api, socket, worker): pino JSON qua `createLoggerModule` (`@repo/nest-common/logger`), mỗi dòng có `service`, `env`, `reqId`; header `x-request-id` nhận từ client hoặc tự sinh, luôn trả lại trong response. `LOG_LEVEL`, `LOG_FORMAT=json|pretty`. Chi tiết: [docs/architecture/logging.md](docs/architecture/logging.md).
- **Admin** (`/admin` trên web, chỉ admin): người dùng (đổi quyền, khoá, đăng xuất mọi nơi), hàng đợi BullMQ (job lỗi, thử lại, xoá), lịch chạy + dịch vụ (heartbeat của api / socket / worker), thông báo cho mọi người. ADR 0041.
- Health check (api dưới `/api`, socket dưới `/socket`, worker dưới `/worker`):
  - `GET …/health/live` – **liveness**: chỉ báo process còn phục vụ HTTP, không gọi DB/Redis. Dùng cho probe có quyền restart (Kubernetes `livenessProbe`): DB/Redis sự cố không làm restart hàng loạt instance.
  - `GET …/health/ready` (alias `GET …/health`) – **readiness**: ping DB (api) + Redis với timeout 2s → `503` khi một dependency lỗi. Dùng cho load balancer, `readinessProbe`, Docker Compose `healthcheck` / `service_healthy`.

Thêm feature trong api: **`pnpm gen resource`** sinh sẵn cả bộ dưới đây (kèm model Prisma, test và trang web – xem [Sinh code](#sinh-code-generators)). Cấu trúc:

```text
apps/api/src/<feature>/
  dto/create-<feature>.dto.ts   # input + validation (decorator từ @repo/nest-common)
  dto/update-<feature>.dto.ts   # PartialType(Create...Dto) từ @nestjs/swagger
  dto/<feature>.dto.ts          # response class (chỉ @ApiProperty, cho Swagger)
  <feature>.module.ts
  <feature>.controller.ts
  <feature>.service.ts
```

rồi import module vào `app.module.ts`. DTO là nguồn duy nhất cho input; Swagger (`/api/docs-json`) mô tả cả input lẫn output.

Mẫu tham khảo: `pnpm gen resource` sinh một CRUD đầy đủ (model Prisma + module Nest + trang list/form); code thật cùng dạng: `apps/api/src/planner` (`planner.controller.ts`, `planner.list-spec.ts`):

| Method   | Path                                         | Mô tả                  |
| -------- | -------------------------------------------- | ---------------------- |
| `GET`    | `/api/planner/tasks/list?page=1&pageSize=20` | Danh sách (phân trang) |
| `POST`   | `/api/planner/tasks`                         | Tạo                    |
| `PATCH`  | `/api/planner/tasks/:id`                     | Cập nhật               |
| `DELETE` | `/api/planner/tasks/:id`                     | Xoá (204)              |

### Danh sách: tìm kiếm, lọc, sắp xếp, phân trang

Mọi endpoint danh sách nhận cùng một query (cách gọi giống btp-backoffice-web; dùng **một thuật ngữ `sort`**):

```text
GET /api/planner/tasks/list?page=1&pageSize=20&keyword=xin&sortBy=createdAt&sortDir=desc
               &filter={"title":{"contains":"chào"},"createdAt":{"from":"2026-10-01","to":"2026-10-31"}}
GET /api/planner/tasks/list?filter[title][startsWith]=X&filter[id][]=<uuid>&filter[id][]=<uuid>
```

| Dạng giá trị `filter`    | Ý nghĩa                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `"x"` / `5` / `true`     | bằng (`eq`)                                                                                                                |
| `["a","b"]`              | thuộc danh sách (`in`)                                                                                                     |
| `null` / `{"not": null}` | rỗng / khác rỗng (field `nullable`)                                                                                        |
| `{"op": value}`          | `eq`, `not`, `in`, `notIn`, `contains`, `startsWith`, `endsWith`, `gt`, `gte`, `lt`, `lte`, `from`, `to` (theo kiểu field) |

- Field `date`: `eq` / `from` / `to` là **cả ngày theo giờ Việt Nam** (không phụ thuộc múi giờ server). `datetime`: so sánh đúng thời điểm.
- Chuỗi so sánh không phân biệt hoa/thường; `%` `_` trong từ khoá được hiểu là ký tự thường. Sắp xếp chuỗi theo collation của DB.
- Field / toán tử / giá trị không hợp lệ → **400** với thông báo rõ ràng (vd. `Unknown filter "password". Allowed: id, message, …`).

Thêm cho một resource:

```ts
// apps/api/src/<feature>/<feature>.list-spec.ts – khai báo được phép lọc/sắp xếp gì
import { type Product, ProductStatus } from '@repo/db' // type + enum do Prisma sinh

// Tên field được kiểm tra theo model Prisma: gõ sai / đổi tên cột → lỗi compile
export const productListSpec = defineListSpecFor<Product>()({
  keywordFields: ['name', 'category.name'],          // dấu chấm = qua quan hệ
  sortable: ['name', 'price', 'createdAt'],
  defaultSort: { field: 'createdAt', dir: 'desc' },
  filters: {
    status: { type: 'enum', values: Object.values(ProductStatus) },
    price: { type: 'float' },
    deletedAt: { type: 'datetime', nullable: true },
    category: { type: 'string', path: 'category.name' }, // alias → bắt buộc có path
    createdAt: { type: 'date' },
  },
})

// controller
@Get() @ApiListQuery(productListSpec) @ApiPaginatedResponse(ProductDto)
findAll(@Query() query: ListQueryDto) { return this.service.findAll(query) }

// service
const { where, ...args } = toPrismaListArgs<Prisma.ProductWhereInput, Prisma.ProductOrderByWithRelationInput>(productListSpec, query)
const [items, total] = await prisma.$transaction([prisma.product.findMany({ where, ...args }), prisma.product.count({ where })])
return paginated(items, total, query)

// web
apiFetch<Paginated<Product>>(`/products?${listQueryToSearchParams({ keyword, sortBy: 'price', filter: { status: ['PUBLISHED'] } })}`)
```

| Package             | Cung cấp                                                                                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@repo/utils`       | `ListQuery`, `Paginated<T>`, `defineListSpecFor` (/ `defineListSpec` không gắn model), `parseListFilter`, `parseListSort`, `paginated`, `paginationArgs`, `listQueryToSearchParams`, `ListQueryError` |
| `@repo/nest-common` | `ListQueryDto`, `PaginationQueryDto`, `@ApiListQuery(spec)`, `@ApiPaginatedResponse(Dto)`, `ListQueryExceptionFilter`                                                                                 |
| `@repo/db`          | `toPrismaListArgs`, `escapeLike`                                                                                                                                                                      |

### Database (`@repo/db`)

- Schema: `packages/db/prisma/schema.prisma`; migrations trong `prisma/migrations` (commit vào git).
- Prisma 7 dùng driver adapter `@prisma/adapter-pg`; client được generate vào `src/generated` (gitignored) khi `build`.
- `@repo/db` export `PrismaClient`, model types, `createAdapter()`, `createPrismaClient()` (chỉ backend).
- `pnpm db:types` (chỉ chạy ở máy local; `build` trên CI/server chỉ chạy `--generator client`) dùng generator `prisma/generators/types.ts` → ghi `packages/types/src/generated/{models,enums}.ts` (interface dạng JSON như API trả về: `DateTime`/`Decimal`/`BigInt` → `string`; quan hệ là field optional `LimitDepth<Model, 2>`, tự tham chiếu `LimitDepth<Model, 1>`, sâu hơn thành `object` để TanStack `DeepKeys` không lặp vô hạn; enum dạng `const` + type). File này **commit vào git**; `@repo/types` là package source (như `@repo/ui`, không có bước build), web/mobile dùng thẳng, không cần Prisma.
- Thêm bảng: sửa `schema.prisma` → `pnpm db:migrate` (đặt tên migration) → `pnpm db:types` → commit cả `packages/types/src/generated`.

### Nest common (`@repo/nest-common`)

Phần dùng chung cho mọi app NestJS, chia theo thư mục trong `src/`: `fields/` (field decorators), `validation/` (`validateDto`, `validateEnv`, `VALIDATOR_OPTIONS`), `env/` (`BaseEnv`), `list/` (`ListQueryDto`, `PaginationQueryDto`, `ApiListQuery`, `ApiPaginatedResponse`, `ListQueryExceptionFilter`).

Decorator gộp sẵn presence + transform + validate + Swagger cho một field:

```ts
export class CreateUserDto {
  @StringField({ maxLength: 100, example: 'Ann' }) name: string
  @EmailField() email: string
  @PasswordField({ strong: true }) password: string
  @IntField({ optional: true, min: 0 }) age?: number
  @EnumField(Role, { enumName: 'Role' }) role: Role
  @UuidField({ each: true, optional: true }) groupIds?: string[]
  @ClassField(() => AddressDto, { optional: true }) address?: AddressDto
}
```

| Decorator                                                            | Ghi chú                                                                                                                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StringField`                                                        | trim, từ chối `''` khi required (`allowEmpty` để cho phép), `minLength/maxLength/length/pattern`, `toLowerCase/toUpperCase`                             |
| `EmailField`, `UrlField`, `UuidField`, `PhoneField`, `PasswordField` | biến thể của `StringField`                                                                                                                              |
| `NumberField`, `IntField`                                            | nhận chuỗi số từ query/form; `min/max/positive/multipleOf`                                                                                              |
| `BooleanField`                                                       | nhận `'true'/'false'/'1'/'0'`                                                                                                                           |
| `EnumField`                                                          | chỉ nhận giá trị thật của enum; `caseInsensitive: true` → trim + bỏ qua hoa/thường (`'DESC'` → `'desc'`, `'draft'` → `'DRAFT'`), `enumName` cho Swagger |
| `DateField`, `DateStringField`, `ClassField`, `JsonField`            |                                                                                                                                                         |

Option chung: `optional`, `nullable`, `each` (+ `minItems/maxItems/uniqueItems`), `message`, `description`, `example`, `swagger: false`.

`each: true` tự gói giá trị đơn thành mảng (`?tag=a` → `['a']`), transform/validate áp dụng cho từng phần tử, `uniqueItems` kiểm tra sau khi chuẩn hoá. Mọi chuẩn hoá đã nằm sẵn trong decorator, DTO không cần thêm `@Transform`.

Ngoài HTTP (socket, env, script) dùng `validateDto(Dto, payload)` → `{ ok: true, data } | { ok: false, errors }`.

### Elasticsearch (`@repo/infra/elasticsearch`)

Tìm kiếm full-text (đang dùng: tìm thẻ Lingo, `GET /api/lingo/cards/search`). Tuỳ chọn: `ELASTICSEARCH_URL` trống thì api tìm bằng Postgres. Index có prefix `<APP_ENV>-` và tên có phiên bản. Chi tiết: [docs/architecture/search.md](docs/architecture/search.md), ADR 0025.

### Redis (`@repo/infra/redis`)

Một kết nối ioredis cho mỗi app backend, cấu hình từ `REDIS_URL` (`BaseEnv`, mặc định `redis://127.0.0.1:6379`; Redis 8 trong `deploy/docker-compose.yml`).

```ts
// app.module.ts (api, socket, worker)
RedisModule.forRoot({ url: env.REDIS_URL, keyPrefix: env.redisKeyPrefix }) // global, tự đóng khi app tắt

// bất kỳ service nào
constructor(
  @InjectRedis() private readonly redis: Redis, // lệnh Redis thô
  private readonly cache: RedisCache, // JSON
) {}
await this.cache.getOrSet('notes:count', 60, () => this.prisma.plannerNote.count())
await this.cache.delByPrefix('notes:') // sau khi ghi
```

- **Key prefix theo môi trường** (`dev:`, `stg:`, `prod:` từ `APP_ENV`): nhiều môi trường dùng chung một Redis không đụng key của nhau. `keyPrefix` của ioredis không áp dụng cho pattern `SCAN` và kênh pub/sub – `RedisCache.delByPrefix` và `RedisIoAdapter` đã tự xử lý.
- `/api/health` (`database` + `redis`) và `/socket/health` (`redis`) trả 503 khi Redis không trả lời (`pingRedis`, timeout 2s).
- **Socket chạy nhiều instance**: `RedisIoAdapter` (`@repo/infra/redis/socket-io`, `@socket.io/redis-adapter`, kênh `<env>:socket.io`) chuyển emit tới room qua Redis – client ở instance nào cũng nhận. Test: `apps/socket/test/scale-out.e2e-spec.ts`.
- Kết nối subscribe / hàng đợi (BullMQ, `@repo/infra/queue`) dùng **kết nối riêng** (`redis.duplicate()`; BullMQ cần `maxRetriesPerRequest: null`). Redis chạy `maxmemory-policy noeviction` (không xoá key ngầm khi đầy bộ nhớ).

### Upload file (S3)

**UI** – `@repo/ui/components/file-upload` (shadcn Dialog/Button/Progress + `react-dropzone`):

```tsx
<FileUploadDialog
  trigger={<Button>Upload</Button>}
  accept={{ 'application/pdf': ['.pdf'], 'image/png': ['.png'] }}
  maxSize={50 * 1024 * 1024}
  upload={uploadToStorage} // apps/web/lib/storage.ts
  onRemove={({ key }) => deleteFromStorage(key)}
  onConfirm={(files) => save(files.map((f) => f.result.key))} // bước tiếp theo
/>
```

- Kéo-thả / Browse, danh sách file: tiến độ, Uploading / Completed / lỗi (Retry), huỷ (×), xoá (🗑); file sai định dạng / quá dung lượng báo ngay. `FileUpload` dùng riêng (không dialog) cũng được.
- Footer **Cancel / Confirm (n)** khi có `onConfirm`: Confirm bật khi có file xong và không còn file đang tải, trả `{ file, result }[]`. File tải lên **ngay khi chọn** → Cancel / đóng dialog gọi `onRemove` cho file đã tải (không để rác trên storage).
- `upload` là hàm bất kỳ `(file, { onProgress, signal }) => Promise<T>`; `uploadFile(url, file, opts)` (`@repo/utils`) là XHR multipart có tiến độ.

**Luồng S3 / MinIO (presigned POST)** – file đi thẳng trình duyệt → storage, api chỉ ký:

1. `POST /api/files/uploads` `{ fileName, contentType, size }` → `{ url, fields, key }` (hết hạn 5 phút; `content-length-range` ≤ 50 MB và `Content-Type` nằm trong chữ ký; key `uploads/<yyyy>/<mm>/<uuid>/<tên>`).
2. Trình duyệt POST form (`fields` + file) lên `url`.
3. `DELETE /api/files?key=…` chỉ xoá key trong `uploads/`.

Cấu hình **bắt buộc**, 2 biến định dạng btp (`apps/api/.env`, `deploy/.env` – không commit giá trị thật):

```bash
STORAGE_CORE_S3_SERVERS='[{"NAME":"default","CONFIG":{"PUBLIC_ENDPOINT":"https://…","ENDPOINT":"https://…","KEY":"…","SECRET":"…","REGION":"us-east-1"}}]'
STORAGE_BUCKET=btp
```

- Server `NAME` = `default` (không có thì server đầu); `PUBLIC_ENDPOINT` (URL trình duyệt upload tới) mặc định = `ENDPOINT`; `REGION` mặc định `us-east-1`. Thiếu / JSON sai → api không khởi động.
- Bucket phải cho phép CORS `POST` từ origin của web (MinIO mặc định cho phép mọi origin).
- Local: `pnpm infra:up` chạy RustFS ở `http://127.0.0.1:9000` (key `dev-access-key` / `dev-secret-key`, bucket `turbo-dev` + CORS do `storage-init` tạo) – giá trị mặc định trong `apps/api/.env.example`.
- Giới hạn 50 MB: `MAX_UPLOAD_BYTES` (`apps/api/src/files/storage.ts`). Test không cần storage: `apps/api/test/storage-env.ts` (ký offline).
- Cần đăng nhập: `files` không có `@Public()` nên `AuthGuard` global chặn người chưa đăng nhập (ADR [0005](docs/decisions/0005-auth-cookie-web-bearer-mobile-mac-dinh-chan.md), [0007](docs/decisions/0007-upload-file-bang-presigned-post.md)).

### Utils (`@repo/utils`)

Hàm bổ trợ thuần (không phụ thuộc Node/Nest/React) – dùng được ở api, socket và web (cả client component).

Chia thư mục theo chức năng trong `src/`:

| Thư mục   | Module                             | Hàm                                                                                                                                      |
| --------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `env/`    | `app-env`, `url-env`               | `AppEnv`, `parseAppEnv`, `isAppEnv`, `parseUrlEnv`                                                                                       |
| `format/` | `date` (date-fns + `@date-fns/tz`) | `formatDate`, `formatDateTime`, `toDateKey`, `parseDate`, `dayRange`, `fromNow`, `today`, `dayStreak`, `dailyCounts` (biểu đồ hoạt động) |
| `format/` | `string`, `number`                 | `removeDiacritics`, `slugify`, `truncate`, `formatNumber`, `formatCurrency`, `formatBytes`                                               |
| `auth/`   | `auth`, `providers`                | `authCookieNames`, `SIGN_IN_PROVIDERS`, `enabledSignInProviders`, `oauthErrorMessage`                                                    |
| `news/`   | `topics`                           | `DEFAULT_NEWS_TAGS`, `MAX_NEWS_TAGS`, `VNEXPRESS_CATEGORIES`                                                                             |
| `http/`   | `api-fetch`, `upload`              | `createApiFetch`, `ApiError`, `uploadFile`, `UploadError`, `MAX_UPLOAD_BYTES`                                                            |
| `list/`   | `list-query`, `pagination`         | `ListQuery`, `defineListSpecFor`, `parseListFilter`, `parseListSort`, `listQueryToSearchParams`, `Paginated`, `paginated`                |
| `health/` | `probe`                            | `probe` (health check có timeout)                                                                                                        |

Mặc định múi giờ `Asia/Ho_Chi_Minh` (`DEFAULT_TIME_ZONE`) và locale `vi`, nên SSR và browser cho cùng kết quả (không lệch hydration). Ví dụ: `dayRange(new Date())` → `{ start, end }` của ngày hôm nay theo giờ VN, dùng cho `where: { createdAt: { gte: start, lte: end } }`.

Thêm helper: tạo `src/<thư mục>/<module>.ts` (+ `<module>.spec.ts` cạnh đó), export trong `src/index.ts`.

### Socket events (`@repo/socket-events`)

Tên event, payload và ack khai báo **một nơi** trong `packages/socket-events/src/index.ts` (`ServerToClientEvents`, `ClientToServerEvents`, `NotificationPayload`, `SOCKET_NAMESPACE`, `userRoom`). Gateway (`Server<...>`) và web (`Socket<...>`) cùng import → đổi event mà một bên chưa theo thì `check-types` báo lỗi ngay.

- Handler `@SubscribeMessage` trả về `Ack<T>` → client nhận qua `emitWithAck`.
- Payload được validate bằng DTO class + `validateDto()` trong gateway (không dùng `ValidationPipe`, vì lỗi từ pipe không tới được ack của client).

Thêm event: khai báo type trong `packages/socket-events` → thêm handler trong gateway → dùng ở client.

### Web (`apps/web`)

Cấu trúc (App Router, [route groups](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups) không đổi URL):

```text
app/
  layout.tsx            vỏ HTML: font, Providers, EnvBadge
  (app)/                trang cần đăng nhập (proxy.ts chuyển về /login)
    layout.tsx          AppHeader (thanh trên chung, ADR 0042) + TodayToasts (việc hôm nay)
    page.tsx            / – tin công nghệ (DEV.to, VnExpress)
    _components/        component chỉ trang chủ dùng (_ = không thành route)
    studio/ planner/ lingo/ teach/ admin/   mỗi app một thư mục, menu qua SectionNav
    account/            hồ sơ, avatar, mật khẩu
  (room)/lingo/         phòng thi Lingo toàn màn hình (không có thanh trên)
  (auth)/               trang public (khai trong PUBLIC_PATHS của proxy.ts)
    login/ register/    /login, /register
components/             dùng ở nhiều route: app-header, section-nav, dashboard, confirm-dialog, user-menu, notification-bell, icons…
lib/                    api (+ api-server), auth, env, socket, query client, apps.ts (danh sách app), lib/queries/* (TanStack Query), *-actions.ts (Server Actions)
```

- Import khác thư mục dùng alias `@/` (`@/lib/api`, `@/components/user-menu`); `./` chỉ cho file cùng thư mục hoặc thư mục con. ESLint báo lỗi `../`; Prettier xếp nhóm `@/` sau `@repo/`.
- `lib/env.ts`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL` (browser), `API_URL` (server-only). Kiểm tra bằng `parseUrlEnv` (`@repo/utils`): `stg`/`prod` thiếu URL hoặc trỏ `localhost` → `next build` lỗi (xem [environments](docs/process/environments.md#cấu-hình-theo-môi-trường)).
- `lib/api.ts`: `apiFetch<T>()` dùng cả server lẫn client (cookie, tự refresh); `lib/api-server.ts` chuyển cookie + IP của trình duyệt khi gọi từ server.
- Khu có nhiều mục (Studio, Planner, Lingo, Teach, Admin): menu chỉ qua `SectionNav` (`@/components/section-nav`), app đánh dấu `sections: true` trong `lib/apps.ts` (ADR 0036); trang tổng quan dựng bằng `@/components/dashboard`, lấy dữ liệu từ một endpoint `GET …/dashboard` (ADR 0037).
- Icon: `pulsoicon-react` (`lucide-react` bị lint chặn); server component import icon qua `@/components/icons`. Xác nhận dùng `useConfirm()` (`@/components/confirm-dialog`), không dùng `window.confirm`.
- Kiểu dữ liệu: **model Prisma không khai báo tay** – `import type { PlannerTask } from '@repo/types'` dùng thẳng (ngày đã là `string` như JSON); contract không phải model (health, error, upload) cũng ở `@repo/types`. Input riêng của feature (vd. `TaskInput = Pick<PlannerTask, 'title'>`) khai báo ngay trong feature; quan hệ có sẵn dạng optional (`task.user?.name`) khi API `include`, cột API giấu → `Omit`. `ActionState` (kết quả Server Action) nằm trong `lib/action-toast.ts`.

Tận dụng code Prisma sinh ra ở mọi tầng:

| Nơi                                  | Dùng                                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| list spec (api)                      | `defineListSpecFor<PlannerTask>()` – tên field kiểm tra theo model                 |
| Swagger DTO response (api)           | `class PlannerActivityDto` (chỉ `@ApiProperty`, không `implements`)                |
| service (api)                        | `Prisma.PlannerTaskWhereInput`, `PlannerTaskOrderByWithRelationInput`              |
| type cho table / detail / form (web) | `PlannerTask` từ `@repo/types`, `Pick<…>`, enum `Object.values(Status)` cho select |

- `lib/socket.ts`: một socket.io client dùng chung (`acquireSocket()`), type event từ `@repo/socket-events`.
- `app/(app)/page.tsx`: tin công nghệ; việc hôm nay của mọi app (Planner là trung tâm, ADR 0039) hiện thành toast sau khi đăng nhập.

### Mobile (`apps/mobile`)

Expo SDK 58 + Expo Router (`src/app`), cùng bộ thư viện dữ liệu với web: TanStack Query/Form, `createApiFetch` + `ApiError` (`@repo/utils`), model và contract từ `@repo/types`.

- `src/lib/env.ts`: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_APP_ENV` (đọc lúc build; `eas.json`: `development`/`preview`/`production` → `dev`/`stg`/`prod`). Emulator Android gọi máy host qua `10.0.2.2`, thiết bị thật qua IP LAN. Build `preview`/`production` **phải** đặt `EXPO_PUBLIC_API_URL` (EAS env hoặc `eas.json`): thiếu hoặc `localhost` → app báo lỗi ngay khi khởi động (`parseUrlEnv`).
- Style: NativeWind 5 (Tailwind v4, cùng bản với web qua catalog). `src/global.css` import `@repo/tailwind-config/theme.css` – file token dùng chung với web – nên đổi màu một chỗ cho cả hai; `oklch` được đổi sang hex lúc build. Native không có class `.dark`: `postcss.config.mjs` chuyển `.dark { … }` thành `@media (prefers-color-scheme: dark)` (theo cài đặt hệ thống). NativeWind 5 đang là RC; `overrides` trong `pnpm-workspace.yaml` ghim `lightningcss` 1.30.1 cho Expo (bản mới hơn lỗi với `var()`), gỡ khi upstream sửa.
- Chạy thử không cần emulator: `pnpm dev:mobile` rồi nhấn `w` (bản web qua `react-native-web`, cổng 8081 – đã có trong `CORS_ORIGINS` của `.env.example` api/socket). App native không gửi `Origin` nên không bị CORS chặn.
- Ghi dữ liệu: `useMutation` gọi thẳng API → `toast` (`sonner-native`) → `invalidateQueries`.
- Test: Vitest cho code không phụ thuộc React Native (`src/**/*.spec.ts`); `build` = `expo export` (bundle iOS/Android/web) chạy trong `turbo run build` nên CI bắt lỗi bundle/Metro.
- Build native: EAS (`eas build --profile <tên>`), không nằm trong `turbo build`; `android/` `ios/` sinh bằng `expo prebuild`, không commit.

### UI: Tailwind, shadcn/ui, TanStack

| Phần              | Ở đâu                                                                                                                                                                                                                                                | Ghi chú                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tailwind CSS v4   | `packages/tooling/tailwind-config` (`shared-styles.css`, `postcss.config.mjs`)                                                                                                                                                                       | App: `@import '@repo/tailwind-config'` + `@source` tới `packages/ui/src` (xem `apps/web/app/globals.css`)                                                                                                                                                                                                                                                                                                                         |
| Theme             | `theme.css` (`:root` sáng, `.dark` tối, màu `oklch`; web import qua `shared-styles.css`, mobile import trực tiếp)                                                                                                                                    | Dark mode: `next-themes` (`apps/web/components/theme-provider.tsx`); nút `ModeToggle` (`@repo/ui/components/mode-toggle`, 1 click đổi sáng ↔ tối, lưu localStorage) ở thanh trên (`components/app-nav.tsx`) và trang đăng nhập; phím tắt `d`                                                                                                                                                                                      |
| shadcn/ui         | `packages/ui/src/components/` – primitive shadcn để phẳng (CLI thêm vào đây: `button`, `select`…); component tự viết dùng nhiều nơi cũng phẳng (`date-picker`, `icon-button`); cụm nhiều file gom thư mục (`data-table/`: `index.tsx` là public API) | Import: `@repo/ui/components/button`, `@repo/ui/components/data-table`, `cn` từ `@repo/ui/lib/utils`                                                                                                                                                                                                                                                                                                                              |
| TanStack Table v9 | `@repo/ui/components/data-table` (+ `/server` cho prefetch)                                                                                                                                                                                          | Bảng danh sách phía server: `useListTable` + `<DataTable list>` (xem mục dưới); ví dụ `apps/web/app/(app)/admin/users/_components/users-table.tsx`                                                                                                                                                                                                                                                                                |
| TanStack Form     | `apps/web/app/(app)/admin/notifications/_components/announcement-form.tsx`                                                                                                                                                                           | Validate client (`onChange`) + lỗi API qua `validators.onSubmitAsync` (Server Action)                                                                                                                                                                                                                                                                                                                                             |
| TanStack Query v5 | `apps/web/lib/query-client.ts`, `lib/queries/*`, `app/providers.tsx`                                                                                                                                                                                 | Server Component `prefetchQuery` → `HydrationBoundary` → `useQuery` ở client. Ví dụ: `app/(app)/planner/list/_components/task-list-view.tsx` (invalidate sau khi ghi). Devtools chỉ có ở development                                                                                                                                                                                                                              |
| Toast (sonner)    | `@repo/ui/components/sonner` (shadcn), `<Toaster />` trong `app/providers.tsx`                                                                                                                                                                       | Mặc định góc trên bên phải, theo theme; màu theo loại (viền + nền nhạt Tailwind): success `green`, error `red`, warning `amber`, info `blue` – sửa ở `toastOptions.classNames`. Server Action: `withToast(createX(input), { success, error })` (`lib/action-toast.ts`) – thành công / lỗi API (mô tả = message) / mất kết nối; mutation khác: `toast.success/error` từ `@repo/ui/components/sonner` (không import thẳng `sonner`) |

### Bảng danh sách (cấu hình theo cột, như btp)

Mỗi cột = một field của API (id cột = tên field trong list spec). Chỉ cần bật thuộc tính, `DataTable` tự hiện control và gửi `ListQuery` lên API:

```tsx
const col = dataTableColumns<PlannerTask>()
const columns = col.columns([
  col.accessor('title', { header: 'Title', enableSorting: true }), // sort
  col.accessor('code', { header: 'Code', meta: { filterVariant: 'text' } }), // filter[code][contains]
  col.accessor('status', {
    header: 'Status',
    meta: {
      filterVariant: 'select',
      filterOptions: Object.values(PlannerStatus),
    }, // filter[status]=…
  }),
  col.accessor('createdAt', {
    header: 'Created',
    enableSorting: true,
    meta: { filterVariant: 'dateRange' },
  }), // {from,to}
  // Thao tác của dòng: cột "Actions" = nút ⋯ mở menu (icon + label); `false` = ẩn với dòng đó
  actionsColumn<PlannerTask>((task) => [
    { label: 'Edit', icon: <Pencil />, onClick: () => edit(task) },
    canDelete(task) && {
      label: 'Delete',
      icon: <Trash2 />,
      variant: 'destructive',
      onClick: () => remove(task.id),
    },
  ]),
])
const list = useListTable({
  columns,
  listQuery: plannerTaskListQueryOptions,
  getRowId: (h) => h.id,
})
return <DataTable list={list} searchPlaceholder="Search…" /> // keyword
```

| Thuộc tính cột                                       | Kết quả                                                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `enableSorting: true`                                | Nút sort ở header → `sortBy`/`sortDir` (mặc định cột không sort)                                                    |
| `meta.filterVariant: 'text'` (+ `filterPlaceholder`) | Ô nhập (debounce 300ms) → `filter[id][contains]`                                                                    |
| `meta.filterVariant: 'select'` + `filterOptions`     | Select ("All" = bỏ lọc) → `filter[id]=value`                                                                        |
| `meta.filterVariant: 'dateRange'`                    | 2 field "<header> from" / "<header> to" (`DatePicker` dd/mm/yyyy, nút ×) → `filter[id]={from,to}` (cả ngày, giờ VN) |
| `searchPlaceholder` (prop của `DataTable`)           | Ô tìm chung → `keyword` (theo `keywordFields` của API)                                                              |

- Trạng thái nằm trên URL (`nuqs`, `?page=2&sortBy=…&filter={…}`): F5 / chia sẻ link giữ nguyên. Page prefetch đúng URL đó: `plannerTaskListQueryOptions(toListQuery(await loadListTableState(searchParams)))`.
- Bố cục như btp: **khung bộ lọc** (lưới tự chia cột theo độ rộng khung, nhãn trên ô; `meta.filterLabel` đổi nhãn) → **thanh công cụ** bên phải, nút icon + tooltip: Reset (cục tẩy, sáng khi có lọc), Filter + chấm số bộ lọc đang bật (ẩn/hiện khung), Refresh, Columns (ẩn/hiện cột có header chữ).
- `DataTable` lo sẵn: loading (`aria-busy`), lỗi + Retry, nút Reset filter, và phân trang server (`data-table/pagination.tsx`): "Showing 21–40 of 45", chọn số dòng (`pageSizeOptions`, mặc định 10/20/50/100, API tối đa 100), đầu/trước/số trang có `…`/sau/cuối.
- Field phải được API cho phép (list spec `sortable` / `filters`), nếu không API trả 400.

Thêm component shadcn (CLI tự cài dependency, có thể thêm biến màu vào theme):

```bash
pnpm dlx shadcn@4.23.1 add dialog select --cwd packages/ui   # component dùng chung
pnpm dlx shadcn@4.23.1 add <block> --cwd apps/web            # block/trang chỉ cho web
```

Dữ liệu: **đọc** qua TanStack Query (server prefetch, sau đó trình duyệt gọi thẳng API Nest bằng `NEXT_PUBLIC_API_URL` – cần `CORS_ORIGINS`), **ghi** qua Server Actions (server → api) rồi `invalidateQueries`. Thêm dữ liệu mới: query options + key trong `lib/queries/<tên>.ts`, prefetch trong `page.tsx`, đọc bằng `useQuery` trong component client.

### Internal packages

Hai nhóm workspace: `apps/` (app chạy được) và `packages/`. Trong `packages/`: thư viện app import khi chạy ở `packages/<tên>`, client tới dịch vụ hạ tầng cho app Nest ở **một** package `packages/infra` (`@repo/infra/<dịch vụ>`: Redis, Elasticsearch, Queue – thêm dịch vụ bằng `pnpm gen infra`, ADR 0028), nghiệp vụ api và worker cùng cần ở `packages/agenda`, cấu hình và công cụ dùng chung ở `packages/tooling/` (eslint, typescript, vitest, tailwind – sau này thêm generator, script… cũng đặt ở đây). Tên package không phụ thuộc thư mục (`@repo/eslint-config`…).

`@repo/utils`, `@repo/nest-common`, `@repo/socket-events`, `@repo/db`, `@repo/infra`, `@repo/agenda` là compiled package (tsc → `dist/`); `@repo/ui`, `@repo/types` export source TS (web dùng `transpilePackages`). Task `dev`/`build`/`test` trong `turbo.json` đều `dependsOn: ["^build"]` nên package luôn được build trước app.

### Lint

ESLint dùng `typescript-eslint` **có kiểm tra kiểu** (`recommendedTypeChecked`, `projectService`): bắt Promise bị bỏ quên (`no-floating-promises`, `no-misused-promises`), giá trị `any` lan vào code (`no-unsafe-*`), `as` thừa… Mỗi file được kiểm tra theo `tsconfig.json` gần nhất, nên file config (`vitest.config.ts`, `prisma.config.ts`…) cũng phải nằm trong `include`.

| Lệnh                            | Khi nào                                                    |
| ------------------------------- | ---------------------------------------------------------- |
| `pnpm lint`                     | Mặc định, giống CI và `pre-push`                           |
| `ESLINT_TYPE_CHECK=0 pnpm lint` | Lint nhanh khi đang code (~2× nhanh hơn, bỏ rule cần type) |
| `ESLINT_TYPE_CHECK=0 code .`    | VS Code trên máy yếu (extension ESLint cũng bỏ type)       |

- `lint` phụ thuộc `^build` (cần `.d.ts` của package workspace); `ESLINT_TYPE_CHECK` nằm trong `env` của task nên hai chế độ không dùng chung cache.
- Test (`*.spec.ts`, `test/**`) tắt `no-unsafe-*` vì body của supertest/socket là `any`; `src/` vẫn bắt chặt.
- Cố ý vi phạm: `// eslint-disable-next-line <rule> -- lý do`, không tắt cả file.
- Không dùng `eslint --cache` với rule có type (không biết file khác đổi kiểu).

### Versions dùng chung (pnpm catalog)

Version dùng chung được khai báo **một lần** trong `catalog:` (một danh sách phẳng) của `pnpm-workspace.yaml`, `package.json` tham chiếu bằng `"catalog:"`. Các gói được xếp theo nhóm, mỗi nhóm có một dòng comment `#`:

| Nhóm            | Gồm                                                                                                         | Dùng ở                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Dev tooling     | `typescript`, `eslint`, `@types/node`, `tsx`, `vitest`, `@swc/*`, `globals`, `turbo`, `eslint-plugin-turbo` | mọi package                                                         |
| NestJS          | toàn bộ `@nestjs/*`, `class-validator`, `class-transformer`, `reflect-metadata`, `rxjs`                     | `api`, `socket`, `worker`, `@repo/*`                                |
| React           | `react`, `react-dom`, `@types/react`, `@types/react-dom` (theo version Expo SDK yêu cầu)                    | `web`, `mobile`, `@repo/ui`                                         |
| Next            | `next`, `@next/eslint-plugin-next`                                                                          | `web`, `@repo/eslint-config`                                        |
| Tailwind        | `tailwindcss`, `@tailwindcss/postcss`                                                                       | `web`, `mobile`, `@repo/tailwind-config`                            |
| TanStack        | `@tanstack/react-query`, `react-query-devtools`, `react-form`                                               | `web`, `mobile`, `@repo/ui`                                         |
| UI / realtime   | `date-fns`, `pulsoicon-react`, `motion`, `next-themes`, `nuqs`, `socket.io`, `socket.io-client`             | nhiều app/package                                                   |
| Queues / log    | `bullmq`, `@nestjs/bullmq`, `nestjs-pino`, `pino`, `pino-http`, `pino-pretty`                               | `api`, `worker`, `@repo/infra`, `@repo/agenda`, `@repo/nest-common` |
| Prisma          | `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `@prisma/generator-helper`, `dotenv`                      | `@repo/db`                                                          |
| Unit test React | `@testing-library/*`, `jsdom`                                                                               | `web`, `@repo/ui`                                                   |

- Nâng version (vd. Nest 13): sửa trong catalog → `pnpm install`. Renovate gom PR theo nhóm tên package (`renovate.json5`).
- Thêm gói dùng ở nhiều nơi: thêm vào đúng nhóm trong catalog → `pnpm add <pkg>@catalog: --filter <app>`.
- Gói chỉ dùng ở một nơi ghi version trực tiếp. Package cần dùng chung instance với app (class-validator, React, Nest) khai `peerDependencies` bằng `catalog:`, không khai lại ở `devDependencies`.
- `pnpm lint:workspace` (`scripts/check-workspace.ts`, chạy trong CI và pre-commit khi đổi `package.json` / `pnpm-workspace.yaml`) kiểm tra: mọi package `private`, package trong `packages/` tên `<scope>/<thư mục>`, dep nội bộ là `workspace:*`, dep dùng ở ≥ 2 workspace phải lấy từ catalog, entry catalog nào cũng được dùng, không khai một dep hai lần.

Nâng version thủ công (pnpm sửa **thẳng trong catalog**, giữ nguyên `catalog:` ở các package):

```bash
pnpm deps:outdated                              # pnpm outdated -r: liệt kê, gồm cả dep trong catalog
pnpm deps:update                                # pnpm update -r -i --latest: chọn từng gói
pnpm update -r --latest eslint @types/node      # nâng gói cụ thể
pnpm update -r --latest '@nestjs/*' rxjs        # nâng cả nhóm
pnpm turbo run build lint check-types test      # kiểm tra lại
```

Không dùng `pnpm audit --fix`: (pnpm 11.25.0) nó ghi đè `catalog:` của dep vừa là `peerDependencies` (vd. `@repo/nest-common`) thành range `^…`. Lỗ hổng ở thư viện con → để Renovate (lock file maintenance) hoặc `pnpm update -r <gói>`.

TypeScript ghim **6.0.3** (bản 6.x mới nhất): TS 7.0 chỉ có binary `tsc`, chưa có compiler API mà Nest CLI, `typescript-eslint` và `@nestjs/swagger` cần.

`.vscode/settings.json` trỏ `typescript.tsdk` vào `node_modules/typescript/lib` để editor dùng đúng version của repo (VS Code: _TypeScript: Select TypeScript Version → Use Workspace Version_).

## Test

| Lớp              | Lệnh                                   | Ở đâu                                                                | Cần gì                                             |
| ---------------- | -------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------- |
| Unit / component | `pnpm test` (`test:watch`, `test:cov`) | `*.spec.ts(x)` / `*.test.ts` cạnh code                               | –                                                  |
| Backend e2e      | `pnpm test:e2e`                        | `apps/{api,socket,worker}/test/*.e2e-spec.ts`, `packages/infra/test` | Postgres + Redis + Elasticsearch (`pnpm infra:up`) |
| Browser e2e      | `pnpm test:e2e:browser`                | `apps/e2e/tests/*.spec.ts` (Playwright)                              | Postgres + browser                                 |

- Runner: **Vitest** cho mọi package, preset dùng chung trong `@repo/vitest-config` (`base`, `nest` – SWC để giữ decorator metadata cho DI, `react` – jsdom). Playwright cho trình duyệt.
- Nest unit test dùng `Test.createTestingModule` + mock provider; e2e khởi động app thật bằng `configureApp()` (`src/app.setup.ts`) – cùng cấu hình với `main.ts`.
- e2e **không đọc `.env`** (có thể trỏ server dùng chung) mà đọc `apps/{api,socket,worker}/.env.test` (commit, chỉ giá trị local, không bí mật), ghi đè bằng `.env.test.local` (không commit) nếu máy bạn khác (vd. mật khẩu Postgres).
- API e2e (Vitest) chạy trên **database riêng**: `TEST_DATABASE_URL`, hoặc `DATABASE_URL` của môi trường (CI) / của `.env.test` + `_test` (`app_e2e_test`), tự tạo + migrate trước khi chạy.
- e2e **chỉ chạy với service local** (localhost / tên service Docker như `postgres`, `redis`): nếu `.env` trỏ `DATABASE_URL` lên server dùng chung thì e2e báo lỗi, trừ khi đặt `TEST_DATABASE_URL` rõ ràng (vd. Postgres của `pnpm infra:up`). Redis của e2e: `TEST_REDIS_URL`, mặc định Redis local, **logical DB 15** (không đụng key dev). Helper: `@repo/vitest-config/test-env`.
- Playwright tự start `api`, `socket` (`start:e2e`: chỉ `.env.test` + `.env.test.local`) và `web` (bản build) trên cổng 3000 / 3001 / 3002, sau khi tạo + migrate DB `app_e2e` (`apps/e2e/prepare-db.ts`, từ chối DB không phải local). **Không dùng lại** server đang chạy (có thể là `pnpm dev` trên `.env` server): tắt `pnpm dev` trước khi chạy. Browser: `pnpm --filter e2e install-browsers`, hoặc dùng Chrome có sẵn: `PLAYWRIGHT_CHANNEL=chrome pnpm turbo run test:e2e --filter=e2e`. Môi trường đã deploy: `E2E_WEB_URL=https://…`.
- CI: unit + backend e2e trong job `check`; build image chỉ chạy khi `check` pass. **Playwright không chạy trên CI** ([ADR 0009](docs/decisions/0009-playwright-chi-chay-local.md)): chạy local trước khi mở PR đụng tới web / luồng đăng nhập (`pnpm infra:up`, tắt `pnpm dev`).
- `test` được turbo cache; `test:e2e` không cache (phụ thuộc DB/app đang chạy).

## Git & quy ước commit

- Commit theo [Conventional Commits](https://www.conventionalcommits.org): `feat(api): add planner task pagination`. Scope gợi ý: tên workspace (`api`, `socket`, `worker`, `web`, `db`, `agenda`, `nest-common`, `utils`, …), `tooling` cho `packages/tooling/*`, hoặc `deploy`, `deps`, `ci`.
- Husky hooks:
  - `pre-commit`: `lint-staged` → Prettier cho file được commit.
  - `commit-msg`: `commitlint`.
  - `post-checkout`: báo ngay khi tạo nhánh sai tên GitFlow, kèm lệnh đổi tên.
  - `pre-push`: chặn push thẳng / force push / xoá `main`, `master`, `develop`, force push `release/*`, `hotfix/*`, nhánh sai tên; rồi `turbo run lint check-types test` (giống CI, có cache).
- Hook local bỏ qua được (`--no-verify`) → **bảo vệ thật nằm trên server**: `scripts/gitlab-protect.sh` (GitLab) hoặc import `.github/rulesets/*.json` (GitHub; ruleset nào đang bật: [docs/process/gitflow.md](docs/process/gitflow.md#ruleset-github)). Chi tiết: [docs/process/gitflow.md](docs/process/gitflow.md#bảo-vệ-nhánh).
- Prettier (`.prettierrc`) tự sắp xếp import: `node:` → react → next → `@nestjs` → thư viện ngoài → `@repo/*` → relative.
- Class Tailwind: `prettier-plugin-tailwindcss` sắp xếp class (cả trong `cn()`/`cva()`), `prettier-plugin-classnames` ngắt chuỗi class dài theo `printWidth` 80 (Prettier mặc định không bao giờ ngắt string), `prettier-plugin-merge` cho các plugin chạy cùng nhau. Comment và một class đơn lẻ quá dài vẫn có thể vượt 80.
- JSON: `prettier-plugin-sort-json` sắp xếp key cấp đầu của file `*.json` (tsconfig, `turbo.json`, `components.json`…). `package.json` không bị đụng (Prettier dùng parser riêng cho file này).

## GitFlow

Chi tiết (sơ đồ, luồng release/hotfix, SemVer, commit, CI theo nhánh): **[docs/process/gitflow.md](docs/process/gitflow.md)**.

Tóm tắt: `feature/*` → `develop` → `release/X.Y.Z` → `main` (tag `vX.Y.Z`); `hotfix/X.Y.Z` từ `main`. Luật nguồn → đích kiểm tra ở mọi MR/PR bằng `scripts/gitflow-check.sh`.

### Mẫu MR / PR

| Mẫu     | Dùng cho                            | GitLab (`.gitlab/merge_request_templates/`) | GitHub (`.github/`)                     |
| ------- | ----------------------------------- | ------------------------------------------- | --------------------------------------- |
| Default | `feature/*`, `fix/*`, … → `develop` | `Default.md`                                | `pull_request_template.md` (tự áp dụng) |
| Release | `release/X.Y.Z` → `main`            | `Release.md`                                | `PULL_REQUEST_TEMPLATE/release.md`      |
| Hotfix  | `hotfix/X.Y.Z` → `main`             | `Hotfix.md`                                 | `PULL_REQUEST_TEMPLATE/hotfix.md`       |

- GitLab: chọn trong ô _Description template_ khi tạo MR.
- GitHub: mẫu khác mặc định mở bằng URL, vd. `…/compare/main...release/1.3.0?quick_pull=1&template=release.md`.
- Renovate tự sinh nội dung PR riêng (không dùng mẫu).

## CI/CD

GitHub Actions (`.github/workflows/ci.yml`, CI đang dùng) và GitLab CI (`.gitlab-ci.yml`, giữ để dùng lại):

| Trigger                               | GitHub                                   | GitLab                              | Image                                           |
| ------------------------------------- | ---------------------------------------- | ----------------------------------- | ----------------------------------------------- |
| MR / PR                               | `gitflow` + `check`                      | `gitflow` + `check`                 | –                                               |
| chạy tay (_Run workflow_) một nhánh   | `check`                                  | –                                   | –                                               |
| chạy tay trên `develop`               | –                                        | `check` → `images:dev`              | `:dev`, `:dev-sha-<sha>`                        |
| chạy tay trên `release/*`, `hotfix/*` | –                                        | `check` → `images:stg`              | `:stg`, `:stg-sha-<sha>`                        |
| tag `vX.Y.Z` (phải nằm trên `main`)   | `check` ∥ `images` → `deploy` (SSH) prod | `check` → `images:prod` (duyệt tay) | `:prod`, `:X.Y.Z`, `:latest`, `:prod-sha-<sha>` |

- Server dev / stg đã gỡ: chỉ còn máy local và **prod** ([deploy.md](docs/process/deploy.md)). Trên GitHub, tag `vX.Y.Z` build image rồi job `deploy` gọi `/srv/turbo-prod/deploy.sh` qua SSH (forced command, ADR 0008); environment `prod` hiện **chưa** bật _Required reviewers_ nên tạo tag là deploy luôn.
- `check`: `format:check` → `check-types:scripts` + `lint:workspace` → `turbo run build lint check-types test` → `db:deploy` + `db:check` trên Postgres.
- Images: `api`, `migrate`, `socket`, `worker`, `web` (đều chạy bằng user `node`; `migrate` chỉ chứa `@repo/db` + Prisma CLI, ~750 MB).
- Cache: GitHub Actions cache `.turbo/cache` (cache trên server GitHub). Tag không đọc được cache của PR, nên mỗi lần push `develop` (nhánh mặc định) chạy `check` rút gọn để lưu cache mới cho PR và tag dùng lại. Trên tag, image build song song với `check`; `deploy` chỉ chạy khi cả hai xong, nhưng nếu `check` fail thì `:prod` / `:latest` trên registry đã trỏ vào bản chưa qua `check` (server deploy theo `prod-sha-<7>`, không bị ảnh hưởng). GitLab dùng Turborepo Remote Cache tự host (`deploy/turbo-cache/`, đặt `TURBO_API` / `TURBO_TOKEN` trong CI/CD variables; không đặt thì không có cache chung): [docs/process/ci-cache.md](docs/process/ci-cache.md).
- Registry: GitHub → `ghcr.io/<owner>/<repo>-<app>`; GitLab → `$CI_REGISTRY_IMAGE/<app>` (đổi registry, vd. OpenShift như btp: `REGISTRY_IMAGE`, `REGISTRY_HOST`, `REGISTRY_USER`, `REGISTRY_PASSWORD`).
- 3 môi trường `dev` / `stg` / `prod` – chi tiết (nguồn code, tag image, biến, Swagger, nhãn UI): **[docs/process/environments.md](docs/process/environments.md)**. Variables theo environment: `PUBLIC_API_URL`, `PUBLIC_SOCKET_URL` (bake vào web image), `NEXT_PUBLIC_APP_ENV` do CI tự đặt.
- Duyệt tay prod: GitLab – job `images:prod` là `when: manual`; GitHub – bật _Required reviewers_ cho environment `prod` (Settings → Environments).
- GitLab build image cần runner Docker-in-Docker (`docker:29-dind`, privileged). MR template: `.gitlab/merge_request_templates/Default.md`.
- Nên protect `main`, `develop`, `release/*`, `hotfix/*` và tag `v*`.

## Cập nhật dependency (Renovate)

`renovate.json5` – Renovate quét npm/pnpm catalog, Dockerfile, docker-compose, GitHub Actions, GitLab CI và mở PR/MR nâng version:

- Nhánh `deps/<nhóm>` → **`develop`** (hợp lệ với GitFlow check), commit `chore(deps): …`.
- Gom nhóm: `tooling`, `nestjs` (theo catalog), `prisma`, `react / next`, `eslint plugins`, `git hooks & formatting`, `pnpm / turbo` (cả `packageManager`, Dockerfile, `PNPM_VERSION` GitLab), `ci`, `docker images`.
- Lịch: sáng thứ Hai (giờ VN); lock file maintenance đầu tháng. Bản mới phải ra ≥ 3 ngày.
- Lỗ hổng bảo mật (OSV + cảnh báo của platform): PR ngay, label `security`, bỏ qua lịch.
- CI xanh thì Renovate tự merge, kể cả major. Major của Node, Docker image, pnpm / turbo, Prisma và mọi bản Expo: duyệt trong issue _Dependency Dashboard_ rồi merge tay (ADR 0035, 0043). Chặn: `typescript` ≥ 7, Postgres major.
- Chạy: GitHub – cài Mend Renovate app; GitLab – job `renovate` trong pipeline schedule (cần `RENOVATE_TOKEN`, xem comment trong `.gitlab-ci.yml`).
- Kiểm tra config: `pnpm renovate:check`.

## Docker (`deploy/`)

| File                                                      | Image                                                                         |
| --------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `nest.Dockerfile` (`--build-arg APP=api\|socket\|worker`) | Nest app: `turbo prune` → build → `pnpm deploy --prod`, chạy bằng user `node` |
| `nest.Dockerfile` `--target migrate` (`APP=api`)          | Job one-shot `prisma migrate deploy` (cần `DATABASE_URL`)                     |
| `web.Dockerfile`                                          | Next.js `output: "standalone"`; `NEXT_PUBLIC_*` truyền bằng build arg         |

`pnpm stack:up` chạy cả stack từ `deploy/docker-compose.yml` (profile `app`): `migrate` chạy xong → `api` và `worker` (`socket` chỉ cần Redis) → `web` chờ `api` (Postgres, Redis, Elasticsearch, RustFS là service hạ tầng, chạy cả khi không có profile).

`deploy/turbo-cache/` là compose riêng cho Turborepo Remote Cache (xem [ci-cache.md](docs/process/ci-cache.md)). Compose của prod nằm trên server, không nằm trong repo ([deploy.md](docs/process/deploy.md)). Cấu hình port/URL trong `deploy/.env`. Môi trường của stack: `APP_ENV` trong `deploy/.env` (mặc định `dev`).

Package nội bộ khai báo `"files": ["dist", …]` để `pnpm deploy` đóng gói code đã build.

## Sinh code (generators)

Generator của Turborepo (`turbo gen`, Plop) ở `turbo/generators/` – template theo đúng code mẫu trong repo, sinh xong tự chạy Prettier.

| Lệnh                | Sinh ra                                                                                                                                                                                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm gen resource` | CRUD cho một resource, chọn tầng: `db` (model trong `schema.prisma` + `db:generate` + `db:types`), `api` (module/controller/service/DTO/list spec/test, tự đăng ký vào `app.module.ts`), `web` (`app/<resource>`: bảng, form, server actions + `lib/queries/<resource>.ts`) |
| `pnpm gen infra`    | Client dịch vụ hạ tầng mới trong `@repo/infra` (`packages/infra/src/<dịch vụ>`, subpath `@repo/infra/<dịch vụ>`), ADR 0028                                                                                                                                                  |
| `pnpm gen package`  | Package `@repo/<tên>` trong `packages/`: `node` (tsc → `dist/`, như `@repo/utils`) hoặc `react` (source TSX, như `@repo/ui`); thêm scope commitlint, chạy `pnpm install`                                                                                                    |

```bash
pnpm gen resource                                   # hỏi từng bước
pnpm gen resource --args order-items OrderItem db,api,web
pnpm infra:up && pnpm db:migrate --name add_order_items
pnpm turbo run build lint check-types test --filter=api --filter=web
```

Model sinh ra có `id`, `name`, `createdAt`, `updatedAt` – sửa field trong `schema.prisma`, DTO, list spec, form theo nghiệp vụ. Sửa template: `turbo/generators/templates/**` (`.hbs`, Prettier bỏ qua thư mục này); `pnpm check-types:scripts` type-check `config.ts` và `scripts/*.ts` (có trong CI).

## Dùng làm base cho dự án mới

1. Copy repo (bỏ `node_modules`, `.turbo`, `dist`, `.next`, `.env*` không phải `.env.example`), `git init` / commit, `pnpm install`.
2. Chạy init (xem trước bằng `--dry-run`, cần working tree sạch):

   ```bash
   pnpm template:init --name acme-portal --scope @acme [--title "Acme Portal"]
   ```

   | Option    | Làm gì                                                                                                                                                            |
   | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `--name`  | Thay `turbo-base`: package root, Docker Compose project, tag image, Expo slug/scheme, JWT issuer; tên hiển thị web/mobile lấy từ `--title` (mặc định từ `--name`) |
   | `--scope` | Thay `@repo/` ở mọi file đã track (cả lockfile, import order Prettier, template generator)                                                                        |

3. `pnpm turbo run build lint check-types test`, tạo DB mới: `pnpm infra:up && pnpm db:deploy && pnpm db:seed`.
4. Cập nhật `.env.example` của từng app, README và `docs/` cho dự án mới.

## Chưa có (gợi ý mở rộng)

- Image `api` ~800MB vì `@prisma/client` kéo theo Prisma CLI/TypeScript (optional peer) vào production deps – có thể tối ưu sau.
