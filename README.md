# PR Quality — Web

Portal của **PR Quality Platform**: đọc yêu cầu từ pull request, review, kiểm chứng, đề xuất bản sửa, thử bản sửa trong **Runbox** rồi mới ghi lên Git. Giao diện theo thiết kế Figma *PR Quality · Thiết kế sản phẩm* (mỗi màn có mã HUB/GIT/REV/FIX/RUN/ADM/STA/ACC/ACL, route và vai trò).

Backend: [`pr-quality-api`](../pr-quality-api) (ASP.NET Core). Repo này chỉ chứa frontend.

## Kiến trúc

```text
apps/shell          App shell (React 18 + Vite + MUI 6): layout, header, sidebar, phiên đăng nhập, routing,
                    /login, /login/manager, cô lập lỗi tải module (STA-09)
packages/ui         Theme từ token Figma (sáng/tối, Roboto 14/12 px, bo góc 14, Liquid Glass có chọn lọc),
                    chip trạng thái (màu + nhãn + icon), DiffView kiểu IDE, LogView, trạng thái tải/trống/lỗi
packages/i18n       Đa ngôn ngữ vi/en: use-intl (lõi của next-intl, cùng API useTranslations/ICU), messages/{vi,en}.json
packages/api        fetch client (cookie phiên + header chống CSRF), react-query hooks, SSE Runbox có phát lại
modules/hub         HUB-01…05, ACC-02, ACC-04   (/, /search, /notifications, /ask, /account, /invite/:token)
modules/projects    GIT-01…06                  (/projects/…, Bản đồ dự án)
modules/quality     REV-01…09, ACL-01…03, FIX-01…05, STA-01/02/05/08   (/quality/…)
modules/runs        RUN-01…06, STA-03/06/07    (/runs/…, Runbox /runs/:id/preview, /activity/runner-pools)
modules/admin       ADM-01…08, STA-04          (/admin/…)
```

- Shell giữ nguyên layout và trạng thái sidebar khi chuyển module; mỗi module là một workspace package với `<Routes>` riêng, được tải lười (chunk riêng) qua `React.lazy`. Lỗi tải/hiển thị một module chỉ ảnh hưởng vùng nội dung và có nút tải lại.
- URL là nguồn sự thật: bộ lọc, sắp xếp, trang, tab (`?tab=code`), công cụ Runbox (`?tool=http`) đều nằm trong URL → mở link trực tiếp, refresh, Back/Forward hoạt động.
- Quyền luôn do API quyết định; UI chỉ ẩn thao tác không khả dụng và hiển thị rõ trạng thái *chưa liên kết GitHub / chỉ xem / có quyền thao tác / bị từ chối* mà không lộ nội dung PR.
- Giờ hiển thị theo múi giờ trong Cài đặt cá nhân, kèm offset GMT.

**Module Federation (giả định):** bản đầu build một bundle với code-splitting theo module, deploy cùng nhau. Ranh giới `registry` trong `apps/shell/src/modules.tsx` là điểm thay bằng remote có manifest phiên bản khi cần deploy module độc lập — chưa triển khai.

## Đa ngôn ngữ (vi / en)

Mọi nhãn, tiêu đề, thông báo lỗi và trạng thái đi qua `useTranslations` — không có chuỗi cứng trong component. App dùng Vite nên dùng `use-intl`, chính là lõi của `next-intl` (cùng `IntlProvider`, `useTranslations`, `useFormatter`, cú pháp ICU); khi chuyển sang Next.js chỉ cần đổi import sang `next-intl`.

- Ngôn ngữ mặc định theo trình duyệt (`vi*` → tiếng Việt, còn lại → tiếng Anh); nút `VI/EN` trên header đổi ngôn ngữ và nhớ trong `localStorage` (`prq.locale`), `<html lang>` cập nhật theo.
- Messages theo namespace: `shell`, `login`, `hub`, `projects`, `quality`, `fix`, `runs`, `runbox`, `admin`, cùng `common`, `status`, `errors`, `ui`. Khóa không được chứa dấu `.` (dùng `_`), dấu `{}` hiển thị phải thoát `'{'…'}'`.
- Thêm chuỗi: viết `{"key": ["Tiếng Việt", "English"]}` vào một tệp JSON rồi `python3 scripts/add-messages.py <namespace> <file>` — ghi đồng thời cả hai ngôn ngữ.
- Kiểm tra: `python3 scripts/check-i18n.py modules apps packages` liệt kê chuỗi tiếng Việt còn cứng trong mã (phải rỗng); hai tệp messages luôn có cùng bộ khóa.
- Nội dung do backend/AI sinh ra (lý do quyết định, mô tả phát hiện, tên PR…) là dữ liệu và giữ nguyên ngôn ngữ gốc.

## Chạy local

Cần Node 22 và API đang chạy ở `http://localhost:5080` (xem README của API: Postgres + `--migrate --seed-demo`).

```bash
npm ci
npm run dev                  # http://localhost:5173 — proxy /v1 và /dev sang API
npm run dev:module quality   # chỉ mount module quality (các module khác hiện thông báo), vẫn dùng API dev
npm run typecheck && npm run build
```

Tài khoản demo (máy chủ Git giả lập, chỉ ở môi trường dev): đăng nhập GitHub và chọn `minh-tran` (owner, admin repo), `linh-nguyen` (tác giả, quyền ghi), `an-pham` (chỉ đọc), `khoa-le` (không có quyền repo). Tài khoản quản lý: `/login/manager`, `quanly` + mật khẩu `Seed:ManagerPassword` của API dev.

## Kiểm thử e2e

`tests/e2e` (Playwright, desktop 1280 px và 390 px) chạy trên stack thật đã seed:

```bash
# API: ./scripts/dev-reset-db.sh && dotnet run (Development) ; Web: npm run dev
npm run e2e
```

Bao phủ: hai màn đăng nhập (form mật khẩu hiện trực tiếp ở /login/manager), deep link bị từ chối (ACL-03, STA-04), quay lại trang sau đăng nhập, danh sách → chi tiết PR → yêu cầu/phát hiện/diff/bằng chứng với URL giữ tab qua reload/Back, Runbox (preview thao tác được và không bị cắt ở 390 px, chat → mock → khởi động lại v2, HTTP, Terminal, dừng phiên), luồng sửa 3 bước đến khi ghi Git một lần, đa ngôn ngữ (trình duyệt tiếng Anh mở bằng tiếng Anh, nút đổi ngôn ngữ được ghi nhớ qua reload). Trang Chi phí (`costs.spec.ts`) có máy chủ giả cho Anthropic, Vercel và Neon ở cổng 5099; khi chạy API, đặt thêm `Costs__anthropic__BaseUrl=http://127.0.0.1:5099/anthropic`, `Costs__vercel__BaseUrl=http://127.0.0.1:5099/vercel` và `Costs__neon__BaseUrl=http://127.0.0.1:5099/neon`. Trang Chi phí: 5 đạt, 1 bỏ qua có chủ đích (ca tạo kết nối từ form chỉ chạy trên desktop); file tự xóa các kết nối nó tạo. Bộ test chạy với `locale: vi-VN`. Mỗi ca chạy trên cả hai kích thước nên số kết quả gấp đôi số ca; lần chạy gần nhất của `access.spec.ts` và `i18n.spec.ts`: 18 đạt.

## Deploy

Portal được build vào image của `pr-quality-api` và phục vụ cùng origin với API. Mỗi lần `main` của repo này build xanh, job `trigger-deploy` gửi `repository_dispatch` để `pr-quality-api` deploy lại (cần secret `DEPLOY_DISPATCH_TOKEN`). Chi tiết: `docs/deploy-vm.md` trong repo API.

**Vercel (tùy chọn):** import repo này vào Vercel. `vercel.json` đã đặt sẵn lệnh build và thư mục `apps/shell/dist`, cùng các rewrite sau:
- `/v1/*` và `/healthz` → `https://api-cqe.eeslern.com`
- mọi đường dẫn còn lại → `index.html`

Với trình duyệt, API vẫn cùng origin với Portal, nên cookie, SSE và preview Runbox hoạt động như khi chạy trên VM. Đổi domain API thì sửa `vercel.json`.

Khi dùng Vercel thì không cần `DEPLOY_DISPATCH_TOKEN`: Vercel tự deploy mỗi lần push lên `main`.

## Ghi chú vận hành

- Production: phục vụ `apps/shell/dist` cùng origin với API (API hỗ trợ `App:StaticRoot`) để cookie phiên `SameSite=Lax`, SSE và preview Runbox (iframe cùng origin) hoạt động.
- Runbox gửi heartbeat 15 giây/lần và `sendBeacon` khi rời tab; server tự đóng phiên khi hết 20 phút hoặc mất heartbeat.
