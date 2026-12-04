# Cola-Thinking

Cola-Thinking — SaaS vẽ ý tưởng dự án dạng mindmap / sơ đồ kéo thả kiểu n8n.

**Đang chạy live: https://mm.genos.top** (VPS gen-vps 34.87.113.70, Docker app + Postgres, nginx + HTTPS).

## Tính năng đã có (04/12/2026)

- **Mindmap kéo thả kiểu n8n:** 20 loại node có icon + màu riêng (Kích hoạt, Webhook, HTTP/API, Code, AI, Email, Ghi chú, Quyết định, Bắt đầu, Kết thúc…); dây có mũi tên định hướng, 3 kiểu cong / góc vuông / thẳng, nối cả 4 phía của node, 2 node nối được nhiều dây (dây tự xòe ra); chú thích riêng từng node và dây, hiện bong bóng tròn (i) màu kem kế bên node/dây, bấm mới mở; tự lưu, zoom / pan, quản lý theo dự án (tạo/mở/đổi tên/xóa).
- **Xuất sơ đồ:** PNG toàn bộ sơ đồ, PDF 1 trang, JSON (`format: "cola-thinking-diagram"`, `version: 1`) để AI đọc hiểu ngay — node, dây có hướng + nhãn 2 đầu, phía nối, kiểu dây, vị trí, chú thích.
- **Đăng nhập:** Google OAuth + Email/mật khẩu (BetterAuth, mật khẩu băm scrypt).
- **Quên / đặt lại mật khẩu (P0, 04/12/2026):** trang `/forgot-password` (nhập email → gửi link) và `/reset-password?token=...` (đặt mật khẩu mới). Token 32 byte ngẫu nhiên, DB chỉ lưu SHA-256(token) trong bảng `password_reset_tokens`, hết hạn 1 giờ, dùng 1 lần (claim nguyên tử chống đua), đặt xong thì đăng xuất hết các phiên khác. Email không tồn tại vẫn trả đúng 1 thông báo chung (không lộ user). Admin cấp link đặt lại cho user từ `/admin` (nút "Đặt lại mật khẩu" — gửi link qua email + hiện link 1 lần cho admin chuyển tay). Gửi mail qua Gmail SMTP (nodemailer) — xem mục Email bên dưới. Không dùng flow forget-password có sẵn của BetterAuth vì nó lưu token dạng plaintext trong bảng `verification`.
- **Security headers (P0, 04/12/2026):** HSTS, CSP, X-Frame-Options DENY, X-Content-Type-Options, Referrer-Policy, Permissions-Policy — đặt duy nhất trong `next.config.ts` headers(); nginx vhost không đặt header nào (đã kiểm, tránh trùng). CSP cho phép Google OAuth (`accounts.google.com`), ảnh đại diện Google, blob:/data: cho xuất PNG.
- **Rate limit đăng nhập/đăng ký (P0, 04/12/2026):** 5 lần sai / 15 phút cho mỗi email và mỗi IP riêng (2 khóa độc lập — xoay IP thì khóa email bắt được, xoay email thì khóa IP bắt được), khóa tạm 15 phút, trả 429 + thông báo tiếng Việt; đăng nhập đúng thì reset đếm. IP lấy từ X-Real-IP (nginx ghi đè, không giả mạo được). Áp cho `POST /api/auth/sign-in/email`, `/sign-up/email`, `/sign-in/social` (bọc trong `src/app/api/auth/[...all]/route.ts`). Đếm lưu trong Postgres (`auth_rate_limits`) — không dùng Redis vì VPS chưa có. Luồng quên mật khẩu cũng giới hạn 5 yêu cầu / 15 phút / (IP và email riêng).
- **Điều khoản + Bảo mật thật (P0, 04/12/2026):** `/terms` và `/privacy` bằng tiếng Việt, viết đúng app hiện tại (dữ liệu thu thập, lưu trên VPS công ty, xóa tài khoản qua email admin — app chưa có nút tự xóa). Link thật trong dòng đồng ý dưới nút Google ở `/login` và `/register`, và footer trang chủ.
- **SĐT lần đầu:** sau khi đăng nhập lần đầu, user bắt buộc nhập SĐT mới vào được dashboard (xem mục SĐT bên dưới).
- **Quản trị:** trang `/admin` chỉ cho role `admin` — xem hết user/dự án, đổi vai trò user, cấp link đặt lại mật khẩu cho user. User thường chỉ thấy dự án của mình.
- **Route tiếng Anh** (giao diện hiển thị vẫn tiếng Việt): `/login`, `/register`, `/dashboard`, `/onboarding/phone`, `/admin`, `/project/[id]`, `/auth/error`. URL tiếng Việt cũ (`/dang-nhap`, `/dang-ky`, `/bang-dieu-khien`, `/nhap-sdt`, `/quan-tri`, `/du-an/[id]`) redirect 301 sang route mới.

## Giấy phép — Cấm sao chép thương mại

Repo này là public để xem và học hỏi, **không được dùng cho mục đích thương mại**.

Giấy phép: PolyForm Noncommercial License 1.0.0 — xem file [LICENSE](LICENSE).
Chỉ được dùng cho mục đích phi thương mại (học tập, nghiên cứu, cá nhân). Mọi hình thức sao chép, phân phối hay dùng để kinh doanh đều cần xin phép trước.

## Công nghệ

Next.js 16 (App Router, TypeScript) + Tailwind CSS 4 · BetterAuth 1.7.29 (Google + Email/pass) · Postgres 16 + Drizzle ORM + migration · React Flow (canvas) · Docker + docker-compose · Vitest.

## Đăng nhập Google — trạng thái

- OAuth client đã tạo trong Google Cloud project **Gen-Studio** (Web application, Enabled): origin `https://mm.genos.top`, redirect `https://mm.genos.top/api/auth/callback/google`. Client ID/Secret chỉ nằm trong file `.env` trên VPS, không có trong repo.
- Nút Google hiện ở cả `/login` và `/register`, dùng chung 1 component (`src/components/auth/google-signin-button.tsx`): tài khoản Google mới toanh thì tự tạo tài khoản và vào `/onboarding/phone`; tài khoản Google trùng email với tài khoản Email/pass có sẵn thì tự liên kết và đăng nhập luôn.
- **Chống Pre-hijacking (vá 04/12 theo review của Gemini):** app chưa có luồng xác minh email nên tài khoản Email/pass luôn có `emailVerified=false`. Khi Google liên kết vào tài khoản chưa xác minh, hook `databaseHooks.account.create.before` trong `src/lib/auth.ts` sẽ: chặn hẳn nếu là tài khoản admin chưa xác minh; với user thường thì xóa hết session cũ, xóa account credential (mật khẩu cũ bị hủy — chỉ còn vào bằng Google), đặt `emailVerified=true`, xóa SĐT để ép chủ thật nhập lại. Đã xác minh trên source BetterAuth 1.7.29 là hook chạy trước khi BetterAuth tự đặt `emailVerified=true`, và có test tích hợp `tests/google-oauth-flow.test.ts` chứng minh 5 kịch bản (Google mới, Pre-hijacking, user đã verified, admin chưa verified, lỗi OAuth + chống spoofing).
- **Đánh đổi cần biết:** user nào tự tạo tài khoản Email/pass trước rồi chuyển sang đăng nhập Google thì mật khẩu cũ sẽ bị hủy (chỉ còn vào bằng Google). Đây là đánh đổi bắt buộc khi app chưa gửi email xác minh.
- Lỗi OAuth tập trung về trang `/auth/error` (map mã lỗi qua allowlist trong `src/lib/auth-errors.ts`, không render trực tiếp chuỗi `?error=` từ URL). Lỗi có thể thử lại ngay (ví dụ bấm Hủy trên màn hình Google) thì về `/login`.
- Chưa kiểm hết bằng tài khoản Google thật: phần redirect sang Google đã kiểm là đúng, bước callback sau khi Google trả code về thì cần bấm thử bằng tài khoản thật.

## Chạy local

```bash
cp .env.example .env        # điền DATABASE_URL, BETTER_AUTH_SECRET
npm install
npm run db:migrate          # cần Postgres đang chạy (xem docker-compose)
npm run dev                  # http://localhost:3000
```

Chưa có Postgres local? Dùng docker-compose (cần Docker):

```bash
docker compose up -d --build
docker compose exec app npx drizzle-kit migrate
```

Chưa điền `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` thì app vẫn chạy bình thường bằng Email/mật khẩu, nút Google sẽ ẩn.

Tài khoản admin dev (chỉ dùng khi phát triển):

```bash
ADMIN_DEV_EMAIL=admin@dev.local ADMIN_DEV_PASSWORD=<mat-khau-dai-it-nhat-12-ky-tu> npm run seed:admin
```

## Email đặt lại mật khẩu — cần Ryan tạo app password Gmail (P0)

VPS không có máy chủ mail sẵn (kiểm 04/12: postfix không chạy, không có sendmail, không cổng SMTP nào lắng nghe) nên app gửi mail qua Gmail SMTP của công ty.

**Ryan cần làm (chỉ 1 lần):**
1. Chọn tài khoản Gmail công ty sẽ dùng để gửi mail (ví dụ Gmail đã dùng cho Google OAuth).
2. Bật xác thực 2 bước (2FA) cho tài khoản đó: Google Account → Bảo mật → Xác minh 2 bước.
3. Tạo **Mật khẩu ứng dụng** (App password) 16 ký tự: Google Account → Bảo mật → Mật khẩu ứng dụng → chọn "Mail" + thiết bị tùy ý → Google hiện mã 16 ký tự (dạng `xxxx xxxx xxxx xxxx`).
4. Đưa mã đó cho Muse (nhắn riêng, không đăng công khai) để ghi vào `/opt/cola-thinking/.env` trên VPS: `SMTP_PASS=<mã 16 ký tự>` (file .env quyền 0600). Các biến còn lại (`SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=<gmail công ty>`, `SMTP_FROM`) đã có sẵn cấu trúc trong `.env.example`.
5. Sau đó restart app: `cd /opt/cola-thinking && docker compose up -d` (hoặc đợi cron auto-update 5 phút — nhưng đổi .env thì phải restart tay mới nhận biến mới).

**Khi chưa có app password:** app vẫn chạy bình thường. Luồng quên mật khẩu vẫn trả thông báo chung như đã gửi (không lộ gì), nhưng user sẽ không nhận được email — admin cấp link tay qua nút "Đặt lại mật khẩu" ở `/admin` (link hiện 1 lần, hết hạn 1 giờ, dùng 1 lần).

**Lưu ý bảo mật:** `SMTP_PASS` là app password, KHÔNG phải mật khẩu đăng nhập Gmail — mất app password thì thu hồi riêng nó trong Google Account mà không đổi mật khẩu Gmail. Không ghi app password vào code, repo, chat công khai hay báo cáo.

## Lệnh

| Lệnh | Làm gì |
|---|---|
| `npm run dev` | Chạy dev server |
| `npm run build` / `npm start` | Build / chạy production |
| `npm run typecheck` / `npm run lint` | Kiểm tra kiểu / lint |
| `npm test` | Chạy test unit + test tích hợp (Vitest) |
| `npm run db:generate` / `db:migrate` / `db:push` | Sinh / chạy / đẩy migration Drizzle |
| `npm run seed:admin` | Tạo admin dev (xem trên) |
| `npm audit` | Quét lỗ hổng dependency trước khi giao |

## Biến môi trường

Xem `.env.example`. Bắt buộc: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL`. Tùy chọn: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Không bao giờ commit file `.env` hay secret thật.

## Cấu trúc thư mục

```
src/
  app/                 Trang + API routes (App Router)
    api/auth/[...all]  BetterAuth handler
    api/projects/      CRUD dự án, graph (node/dây/chú thích), export JSON
    api/me/phone       Lưu SĐT lần đầu
    api/admin/users    Quản trị user (chỉ admin)
    login/ register/ dashboard/ onboarding/phone/ admin/ project/[id]/ auth/error/
  components/
    CanvasEditor.tsx   Trình soạn sơ đồ (toolbar, tự lưu, xuất PNG/PDF/JSON)
    flow-parts.tsx     Node + dây tùy chỉnh (React Flow)
    auth/google-signin-button.tsx   Nút Google dùng chung (login + register)
  db/ schema.ts        Bảng user/session/account/verification (BetterAuth)
                       + projects, nodes, edges, node_annotations, edge_annotations
                       + password_reset_tokens, auth_rate_limits (P0)
  lib/
    auth.ts            Cấu hình BetterAuth + hook chống Pre-hijacking
    auth-errors.ts     Allowlist mã lỗi OAuth cho trang /auth/error
    access.ts          Kiểm tra quyền (OWASP A01)
    phone.ts           Chuẩn hóa + kiểm tra SĐT Việt Nam
    edge-path.ts       Đường dây SVG cong / góc vuông / thẳng + xòe dây song song
    export-json.ts     Định dạng JSON xuất sơ đồ cho AI đọc
    node-types.ts      Thư viện 20 loại node
    mail.ts            Gửi email qua SMTP (nodemailer) — đặt lại mật khẩu
    password-reset.ts  Token đặt lại mật khẩu: băm SHA-256, 1 giờ, 1 lần
    rate-limit.ts      Chống brute-force: 5 lần sai / 15 phút (Postgres)
drizzle/               Migration có số thứ tự
tests/                 Test unit (phone, export JSON, edge-path, quyền truy cập,
                       rate-limit, password-reset token, security headers, mail)
                       + test tích hợp Google OAuth (google-linking, google-oauth-flow)
                       và đặt lại mật khẩu (password-reset-flow, cần COLA_TEST_DATABASE_URL)
deploy/nginx/          Vhost mẫu mm.genos.top
scripts/update.sh      Auto-update VPS từ GitHub
.github/workflows/     CI: typecheck + lint + test + build
```

## API

Mọi API đều kiểm tra đăng nhập + quyền sở hữu trước khi trả dữ liệu (OWASP A01); truy vấn tham số hóa qua Drizzle, không nối chuỗi SQL (OWASP A05).

| Endpoint | Phương thức | Quyền |
|---|---|---|
| `/api/auth/*` | — | BetterAuth (đăng nhập/đăng ký/Google) |
| `/api/projects` | GET, POST | Đã đăng nhập (admin thấy hết, user thấy của mình) |
| `/api/projects/[id]` | GET, PATCH, DELETE | Chủ dự án hoặc admin |
| `/api/projects/[id]/graph` | GET, PUT | Chủ dự án hoặc admin |
| `/api/projects/[id]/export` | GET | Chủ dự án hoặc admin — trả JSON sơ đồ |
| `/api/me/phone` | POST | Đã đăng nhập |
| `/api/admin/users` | GET, PATCH | Chỉ admin |
| `/api/admin/users/reset-password` | POST | Chỉ admin — cấp link đặt lại mật khẩu cho user (gửi email + trả link hiện 1 lần) |
| `/api/auth/forgot-password` | POST | Công khai — yêu cầu link đặt lại (luôn trả thông báo chung, giới hạn 5 lần / 15 phút) |
| `/api/auth/reset-password` | POST | Công khai — đặt mật khẩu mới bằng token (1 lần, 1 giờ) |

Định dạng JSON xuất (`format: "cola-thinking-diagram"`, `version: 1`): `project`, `nodes[]` (id, type, typeLabel, label, position, annotation), `edges[]` (from/to kèm nodeId + nodeLabel + side, style, label, annotation), `stats`. Xem `src/lib/export-json.ts` và `tests/export-json.test.ts`.

## SĐT lần đầu + OTP (chưa có OTP thật)

Sau khi đăng nhập lần đầu, user bắt buộc nhập SĐT mới dùng tiếp; guard kiểm tra SĐT chạy ở tầng server (layout dashboard), không chỉ dựa vào redirect sau đăng nhập. Hiện tại chỉ nhập rồi cho qua tạm, **không gửi SMS**; SĐT lưu vào `user.phone`, `user.phoneVerified` luôn `false`. Chỗ cắm OTP sau này: `src/app/api/me/phone/route.ts` + cột `phoneVerified` + bảng `verification` của BetterAuth đã có sẵn.

## Deploy lên VPS + domain mm.genos.top (hướng A — đã chốt và đã chạy)

- VPS gen-vps 34.87.113.70, code tại `/opt/cola-thinking`, file `.env` chỉ trên VPS (quyền 0600).
- Container `cola-thinking-app-1` (127.0.0.1:3000) + `cola-thinking-postgres-1` (healthy), migration đủ 11 bảng (chạy dưới root trong container).
- DNS: bản ghi A `mm.genos.top` → 34.87.113.70, Cloudflare proxy **TẮT** (DNS-only, theo mẫu vent/erp); HTTPS bằng certbot, `https://mm.genos.top` trả 200.
- Nginx vhost proxy về 127.0.0.1:3000, forward `X-Forwarded-Proto: https` + `Host` (xem `deploy/nginx/mm.genos.top.conf`).
- **Auto-update từ GitHub:** cron `*/5 * * * * bash /opt/cola-thinking/scripts/update.sh` — gọi qua `bash` (không gọi trực tiếp) vì snapshot push qua GitHub API không giữ bit thực thi của file (update.sh trên GitHub ở mode 644). Script tự `git fetch`, chỉ build lại khi main có commit mới hoặc cây làm việc trên VPS lệch so với HEAD (trường hợp code đưa lên bằng rsync); sau đó `docker compose up -d --build` + migrate. Log: `/home/genesis_corp_os/cola-thinking-update.log`.

Deploy lần đầu (tham khảo — VPS hiện đã chạy):

```bash
git clone https://github.com/colamacbook-ryan/Cola-Thinking.git /opt/cola-thinking
cd /opt/cola-thinking
cp .env.example .env   # điền giá trị thật, KHÔNG commit
docker compose up -d --build
docker compose exec -u root app npx drizzle-kit migrate
# Nginx: copy vhost mẫu rồi chạy certbot
sudo cp deploy/nginx/mm.genos.top.conf /etc/nginx/sites-available/mm.genos.top
sudo ln -s /etc/nginx/sites-available/mm.genos.top /etc/nginx/sites-enabled/
sudo certbot --nginx -d mm.genos.top
sudo nginx -t && sudo systemctl reload nginx
```

## Quyết định đã chốt

- Phương án A — làm từ đầu sạch theo app mindmap v3 (không clone repo sẵn).
- Auth: BetterAuth (Google + Email/pass). Đăng nhập Google dùng tài khoản công ty có sẵn (project Gen-Studio).
- SĐT: chỉ nhập rồi cho qua tạm, không check SMS lúc này, nhưng bắt buộc nhập mới cho dùng tiếp.
- Domain hướng A: bản ghi A proxy về VPS + vhost nginx + certbot, theo mẫu vent.
- Repo public — cấm sao chép thương mại (PolyForm Noncommercial 1.0.0); không secret/key nào trong repo.

## Chưa làm / đang chờ

1. **App password Gmail để gửi email đặt lại mật khẩu (P0)** — code đã sẵn, chỉ chờ Ryan tạo app password 16 ký tự (bật 2FA trước) rồi đưa cho Muse ghi vào `.env` trên VPS. Xem mục "Email đặt lại mật khẩu" ở trên. Khi chưa có, user quên mật khẩu phải nhờ admin cấp link tay qua `/admin`.
2. **Xác thực SMS OTP thật cho SĐT** — đang để sẵn chỗ cắm, chưa chọn nhà cung cấp.
2. **Tài khoản admin thật** — chưa có tài khoản admin nào được chỉ định; tài khoản admin đầu tiên cần đăng ký rồi nâng quyền trực tiếp trong DB (hoặc `seed:admin` khi dev).
3. **Luồng Google bằng tài khoản thật** — mới kiểm tới bước redirect sang Google; cần bấm thử toàn bộ luồng bằng tài khoản Google công ty.
4. **Mindmap trên thiết bị thật** — kéo-thả liên tục, pan, chụm 2 ngón và tải file xuất xuống chưa kiểm được bằng cử chỉ thật (mới kiểm qua sự kiện pointer/chạm); cần Ryan duyệt bằng mắt.
5. **Cloudflare proxy** — đang TẮT theo mẫu vent; muốn bật lại thì nói Nam bật được ngay.
