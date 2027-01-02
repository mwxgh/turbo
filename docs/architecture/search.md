---
title: Tìm kiếm (Elasticsearch và Postgres)
status: draft
---

# Tìm kiếm (Elasticsearch và Postgres)

Lý do: [ADR 0025](../decisions/0025-tim-kiem-full-text-bang-elasticsearch.md) (hạ tầng), [ADR 0050](../decisions/0050-elasticsearch-chi-cho-loi-podcast.md) (dùng cho việc gì).

Postgres giữ dữ liệu gốc. Elasticsearch chỉ là chỉ mục dẫn xuất cho văn bản dài, nhiều: hiện chỉ có **lời podcast**. Dữ liệu ngắn, ít (thẻ từ vựng) tìm thẳng trong Postgres.

## Thành phần

| Phần                        | Ở đâu                                                         | Việc                                                                        |
| --------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `@repo/infra/elasticsearch` | `packages/infra/src/elasticsearch`                            | Client dùng chung cho app Nest, `SearchIndex` (tiền tố index), probe health |
| Tìm trong lời podcast       | `apps/api/src/lingo/podcast-search.service.ts`                | Index `lingo-podcast-lines-v1`, `GET /api/lingo/podcasts/:exam/search?q=`   |
| Tra thẻ từ vựng (Postgres)  | `apps/api/src/lingo/card-search.service.ts`                   | `GET /api/lingo/cards/search?q=&exam=`, không dùng Elasticsearch            |
| Ô tìm từ                    | `apps/web/app/(app)/lingo/review/_components/card-search.tsx` | Gõ → chờ 250 ms → gọi api                                                   |
| Elasticsearch local         | `deploy/docker-compose.yml` (`pnpm infra:up`)                 | 1 node, tắt security, chỉ bind `127.0.0.1:9200`, heap 512 MB                |

## Dùng trong app Nest

```ts
// app.module.ts – tuỳ chọn: không đặt ELASTICSEARCH_URL thì không import
ElasticsearchModule.forRoot({ node: env.ELASTICSEARCH_URL, indexPrefix: env.elasticsearchIndexPrefix })

// service
constructor(@Optional() private readonly index?: SearchIndex) {}
await index.ensure('lingo-podcast-lines-v1', PODCAST_LINE_INDEX) // true khi vừa tạo
await index.upsert('lingo-podcast-lines-v1', docs, true)          // bulk, refresh
await index.search<LineHit>('lingo-podcast-lines-v1', { query })  // hit có id + score
```

- Mọi index qua `SearchIndex`, tên gốc không có tiền tố; tiền tố mặc định `<APP_ENV>-` (`dev-`, `prod-`), e2e dùng `e2e-`, Playwright `pw-`. Không `new Client()` trong app.
- Đổi mapping → **tăng phiên bản** tên index (`-v2`): index mới được tạo và nạp khi api khởi động; xoá index cũ bằng tay.
- Index là dữ liệu dẫn xuất: lỗi Elasticsearch chỉ ghi log, không làm hỏng thao tác ghi; khi tìm mà Elasticsearch lỗi thì rơi về Postgres.
- Thêm một index mới chỉ khi dữ liệu là văn bản dài / nhiều, cần stemming, cụm từ, xếp hạng (ADR 0050).

## Index lời podcast

- Một tài liệu mỗi câu lời (`<podcastId>:<câu>`): `text` (analyzer `english_folded`: possessive, lowercase, asciifolding, stemmer tiếng Anh: "run" khớp "running"), `exam`, `podcastId`; lưu kèm `slug`, `title`, `series`, `line`, `start` để trả kết quả không cần hỏi lại Postgres.
- Truy vấn: mọi chữ phải có (`operator: and`), cộng điểm khi đứng gần nhau (`match_phrase`, slop 2); `"trong ngoặc kép"` = đúng cụm. Lọc theo `exam`. Gom theo tập: tối đa 20 tập, mỗi tập 3 câu, theo thứ tự câu tốt nhất.
- Đồng bộ: tạo và nạp khi api khởi động nếu index chưa có; nạp lại toàn bộ từ `/admin/system` › "Dựng lại index" (bắt buộc sau `content:import` podcast, vì script không chạm Elasticsearch) và sau nhập nội dung có podcast trong api.
- Không có `ELASTICSEARCH_URL` hoặc Elasticsearch lỗi: tìm bằng Postgres (`LIKE` trên từng câu của `lines`, không stemming).

## Tra thẻ từ vựng (Postgres)

- Bỏ dấu bằng `translate(lower(...))` với cùng bảng chữ như `fold()` ở JS ("hop dong" khớp "hợp đồng", "đ" khớp "d").
- Điểm: nguyên từ 100 > đầu từ 60 > đầu một chữ trong cụm 40 > nghĩa 30 > từ mở rộng 15 > ví dụ 5 > gõ sai (`similarity` của `pg_trgm` ≥ 0,45, từ 4 chữ cái) tối đa 20. Lọc bộ hệ thống + bộ của chính người tìm, theo `exam`. Tối đa 20 kết quả.
- Không có index: thẻ mới tìm được ngay, không cần dựng lại gì.

## Môi trường

| Môi trường | Elasticsearch                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------- |
| local      | `pnpm infra:up`, `ELASTICSEARCH_URL=http://127.0.0.1:9200` trong `apps/api/.env`              |
| CI         | service `elasticsearch:9.5.3` (GitHub Actions, GitLab), e2e `@repo/infra/elasticsearch` + api |
| server     | container trong stack `infra` dùng chung, mỗi môi trường một tiền tố index                    |
