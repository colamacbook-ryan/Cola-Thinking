# Cola-Thinking

Cola-Thinking — SaaS vẽ ý tưởng dự án dạng mindmap / sơ đồ kéo thả kiểu n8n.

- 20 loại node có icon + màu riêng (Kích hoạt, Webhook, HTTP/API, Code, AI, Email, Ghi chú, Quyết định, Bắt đầu, Kết thúc…)
- Dây có mũi tên định hướng, 3 kiểu cong / góc vuông / thẳng, nối cả 4 phía của node, 2 node nối được nhiều dây (dây tự xòe ra)
- Chú thích riêng từng node và dây, hiện bong bóng tròn (i) màu kem, bấm mới mở
- Tự lưu, zoom / pan, xuất PNG toàn bộ sơ đồ, PDF 1 trang, JSON để AI đọc hiểu ngay
- Đăng nhập Google + Email/mật khẩu, vai trò admin / user, sau login lần đầu bắt buộc nhập SĐT

## Giấy phép — Cấm sao chép thương mại

Repo này là public để xem và học hỏi, **không được dùng cho mục đích thương mại**.

Giấy phép: PolyForm Noncommercial License 1.0.0 — xem file [LICENSE](LICENSE).
Chỉ được dùng cho mục đích phi thương mại (học tập, nghiên cứu, cá nhân). Mọi hình thức sao chép, phân phối hay dùng để kinh doanh đều cần xin phép trước.

## Giai đoạn

**Demo** (Ryan 27/11): tài khoản test để mở cho dễ thử, nhưng secret thật KHÔNG BAO GIỜ được ngoại lệ. Database chuẩn chuyên nghiệp ngay từ đầu (bảng riêng + khóa ngoại thật + migration), kể cả giai đoạn demo.

## Công nghệ

Next.js 16 (App Router, TypeScript) + Tailwind CSS 4 · BetterAuth (Google + Email/pass, mật khẩu băm scrypt) · Postgres 16 + Drizzle ORM + migration · React Flow (canvas) · Docker + docker-compose · Vitest.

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

Chưa điền `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` thì app vẫn chạy bình thường bằng Email/mật khẩu, nút Google sẽ ẩn. Lấy OAuth client từ tài khoản Google công ty (Google Cloud Console → APIs & Services → Credentials), xem “Việc đang chờ Ryan” bên dưới.

Tài khoản admin dev (chỉ dùng khi phát triển):

```bash
ADMIN_DEV_EMAIL=admin@dev.local ADMIN_DEV_PASSWORD=<mat-khau-dai-it-nhat-12-ky-tu> npm run seed:admin
```

## Lệnh

| Lệnh | Làm gì |
|---|---|
| `npm run dev` | Chạy dev server |
| `npm run build` / `npm start` | Build / chạy production |
| `npm run typecheck` / `npm run lint` | Kiểm tra kiểu / lint |
| `npm test` | Chạy test unit (Vitest) |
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
    dang-nhap/ dang-ky/ nhap-sdt/ bang-dieu-khien/ du-an/[id]/ quan-tri/
  components/
    CanvasEditor.tsx   Trình soạn sơ đồ (toolbar, tự lưu, xuất PNG/PDF/JSON)
    flow-parts.tsx     Node + dây tùy chỉnh (React Flow)
  db/ schema.ts        Bảng user/session/account/verification (BetterAuth)
                       + projects, nodes, edges, node_annotations, edge_annotations
  lib/
    auth.ts            Cấu hình BetterAuth
    access.ts          Kiểm tra quyền (OWASP A01)
    phone.ts           Chuẩn hóa + kiểm tra SĐT Việt Nam
    edge-path.ts       Đường dây SVG cong / góc vuông / thẳng + xòe dây song song
    export-json.ts     Định dạng JSON xuất sơ đồ cho AI đọc
    node-types.ts      Thư viện 20 loại node
drizzle/               Migration có số thứ tự
tests/                 Test unit (phone, export JSON, edge-path, quyền truy cập)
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

Định dạng JSON xuất (`format: "cola-thinking-diagram"`, `version: 1`): `project`, `nodes[]` (id, type, typeLabel, label, position, annotation), `edges[]` (from/to kèm nodeId + nodeLabel + side, style, label, annotation), `stats`. Xem `src/lib/export-json.ts` và `tests/export-json.test.ts`.

## SĐT lần đầu + OTP (đang chờ làm sau)

Sau khi đăng nhập lần đầu, user bắt buộc nhập SĐT mới dùng tiếp. Hiện tại chỉ nhập rồi cho qua tạm, **không gửi SMS**; SĐT lưu vào `user.phone`, `user.phoneVerified` luôn `false`. Chỗ cắm OTP sau này: `src/app/api/me/phone/route.ts` + cột `phoneVerified` + bảng `verification` của BetterAuth đã có sẵn.

## Deploy lên VPS + domain mm.genos.top (hướng A — đã chốt)

```bash
# Trên VPS (đã có Docker + nginx + file .env):
git clone https://github.com/colamacbook-ryan/Cola-Thinking.git /opt/cola-thinking
cd /opt/cola-thinking
cp .env.example .env   # điền giá trị thật, KHÔNG commit
docker compose up -d --build
docker compose exec app npx drizzle-kit migrate
# Nginx: vhost copy đúng mẫu vent.genos.top (proxy về 127.0.0.1:3000)
sudo cp deploy/nginx/mm.genos.top.conf /etc/nginx/sites-available/mm.genos.top
sudo ln -s /etc/nginx/sites-available/mm.genos.top /etc/nginx/sites-enabled/
sudo certbot --nginx -d mm.genos.top
sudo nginx -t && sudo systemctl reload nginx
```

Auto-update từ GitHub: `bash scripts/update.sh` (git pull + docker compose up -d --build + migrate), gắn cron nếu cần.

**Lưu ý DNS:** certbot chỉ cấp được chứng chỉ khi bản ghi A của mm.genos.top đã trỏ về VPS 34.87.113.70. Hiện domain vẫn trỏ qua Cloudflare proxy (trả 530) — cần người có quyền Cloudflare sửa bản ghi A rồi mới chạy certbot. Trước lúc đó, app vẫn chạy được qua `http://<IP-VPS>:3000` nội bộ và kiểm bằng `curl -H "Host: mm.genos.top" http://127.0.0.1:3000` trên VPS.

## Quyết định đã chốt

- Phương án A — làm từ đầu sạch theo app mindmap v3 (không clone repo sẵn).
- Auth: BetterAuth (Google + Email/pass). Đăng nhập Google dùng tài khoản công ty có sẵn.
- SĐT: chỉ nhập rồi cho qua tạm, không check SMS lúc này, nhưng bắt buộc nhập mới cho dùng tiếp.
- Repo public — cấm sao chép thương mại (PolyForm Noncommercial 1.0.0); không secret/key nào trong repo.
- Nhạc/clip: chỉ dùng Lyria 3 Clip, short clip 30s (không liên quan repo này — ghi để khỏi lẫn).

## Việc đang chờ Ryan

1. **Hướng sửa domain mm.genos.top — ĐÃ CHỐT HƯỚNG A (Ryan 04/12, bấm nút A qua Telegram):** bản ghi A proxy về VPS 34.87.113.70 + vhost nginx + certbot, theo mẫu vent.genos.top đang chạy tốt. KHÔNG làm hướng B (Cloudflare Tunnel). Vhost mẫu đã có trong `deploy/nginx/` (copy đúng mẫu vent: proxy về 127.0.0.1:3000, certbot quản TLS). Còn cần: ai có quyền Cloudflare sửa bản ghi A của mm.genos.top trỏ về 34.87.113.70 (hiện domain đang trỏ qua Cloudflare proxy về IP Cloudflare, trả 530) — xem mục Deploy bên dưới.
2. **Google OAuth thật:** Ryan sẽ đưa Google OAuth Client ID/Secret của tài khoản Google công ty sau — CHƯA CÓ lúc này. Code đã để sẵn chỗ cắm qua biến môi trường `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`; chưa điền thì app chạy bình thường bằng Email/mật khẩu, nút Google ẩn.
3. **Deploy lên VPS:** đang triển khai theo hướng A (thư mục `/opt/cola-thinking`, Postgres bằng Docker, script auto-update từ GitHub). Xem mục Deploy lên VPS + domain mm.genos.top bên dưới.
