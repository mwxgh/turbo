---
title: '0050: Elasticsearch chỉ để tìm trong lời podcast; tra thẻ từ vựng bằng Postgres'
status: draft
decision: accepted
date: 2027-01-03
---

# 0050: Elasticsearch chỉ để tìm trong lời podcast; tra thẻ từ vựng bằng Postgres

> Thay một phần [ADR 0025](0025-tim-kiem-full-text-bang-elasticsearch.md): hạ tầng (`@repo/infra/elasticsearch`, `SearchIndex`, tiền tố index) giữ nguyên, đổi việc nó làm.

## Bối cảnh

- ADR 0025 đưa Elasticsearch vào để tra thẻ Lingo (`lingo-cards-v1`). Trên prod index chỉ có 1.441 thẻ (1,1 MB): thẻ ngắn (từ, nghĩa, ví dụ), không cần xếp hạng văn bản dài.
- Giữ index thẻ đồng bộ tốn công: dựng lại khi khởi động, `reindexDecks` sau mỗi lần ghi thẻ, nút "Dựng lại index" sau `content:import` (script không chạm được Elasticsearch).
- Podcast (ADR: v0.30–v0.32) có 563 tập, khoảng 33.000 câu lời có mốc thời gian: văn bản thật, cần tìm theo gốc từ (run / running), theo cụm từ, xếp hạng. Đây là việc Elasticsearch làm tốt hơn Postgres.

## Quyết định

- Dữ liệu gốc **PHẢI** nằm trong Postgres (ADR 0032 không đổi). Elasticsearch chỉ là chỉ mục dẫn xuất, dựng lại được từ Postgres bất cứ lúc nào; **KHÔNG ĐƯỢC** lưu dữ liệu chỉ có trong Elasticsearch.
- **Tìm trong lời podcast** dùng Elasticsearch: index `lingo-podcast-lines-v1`, mỗi câu lời một tài liệu, analyzer tiếng Anh có stemming; `GET /api/lingo/podcasts/:exam/search?q=` trả tập xếp theo câu khớp tốt nhất, mỗi tập tối đa 3 câu kèm mốc thời gian; `"trong ngoặc kép"` = đúng cụm từ.
- **Tra thẻ từ vựng** dùng Postgres (`card-search.service.ts`): bỏ dấu bằng `translate()` (cùng bảng chữ với `fold()` ở JS), xếp hạng nguyên từ > đầu từ > đầu một chữ > nghĩa > từ mở rộng > ví dụ, gõ sai bằng `similarity()` của `pg_trgm` (từ 4 chữ cái). Không còn index thẻ.
- Chỉ dùng Elasticsearch cho một tính năng mới khi dữ liệu là văn bản dài hoặc nhiều, cần stemming / cụm từ / xếp hạng; dữ liệu ngắn, ít thì tìm bằng Postgres.

## Hệ quả

| Loại     | Nội dung                                                                                                                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Thẻ từ vựng không phải đồng bộ: thẻ mới (import, AI, CSV) tìm được ngay. Podcast tìm được theo nội dung nói, mở đúng câu.                                                                                                                                           |
| Đánh đổi | Tra thẻ mất xếp hạng BM25 và fuzziness của Elasticsearch (còn `similarity` từ 4 chữ). Index podcast vẫn cần "Dựng lại index" sau `content:import` podcast. Không có `ELASTICSEARCH_URL` hoặc Elasticsearch lỗi: tìm podcast bằng Postgres (`LIKE`, không stemming). |
| Áp dụng  | `apps/api/src/lingo/card-search.service.ts`, `podcast-search.service.ts`, migration `*_lingo_card_search_trgm` (`CREATE EXTENSION pg_trgm`), `docs/architecture/search.md`. Index `prod-lingo-cards-v1` cũ xoá bằng tay.                                            |

## Phương án đã cân nhắc

| Phương án                                                  | Lý do không chọn                                                                                                      |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Giữ Elasticsearch cho thẻ, thêm podcast                    | Đồng bộ thẻ tốn công cho 1–4 nghìn thẻ ngắn mà Postgres tìm đủ nhanh                                                  |
| Bỏ hẳn Elasticsearch, tìm podcast bằng Postgres `tsvector` | Làm được, nhưng stemming / cụm từ / xếp hạng trên 33.000 câu kém hơn và phải tự dựng; hạ tầng Elasticsearch đã có sẵn |
| Index phiên âm IPA trong Elasticsearch để tìm "từ theo âm" | Thay bằng bộ thẻ "Từ theo âm" dựng sẵn từ CMUdict × NGSL/TSL (nội dung trong DB)                                      |

## Nguồn

- Trao đổi ngày 2027-01-02/03: tra thẻ về Postgres, Elasticsearch cho lời podcast.
- Số liệu prod: `prod-lingo-cards-v1` 1.441 tài liệu, 1,1 MB; 563 tập podcast, 33.152 câu.
