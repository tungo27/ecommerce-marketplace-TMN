# 🚀 Hướng Dẫn Deploy Production

Kiến trúc production: **Vercel** (2 frontend) + **Render** (backend NestJS, Docker) + **Neon** (PostgreSQL) + **Upstash** (Redis).

```
Người dùng
   │
   ├─► Storefront  (Next.js)  ──► Vercel   https://ecommerce-marketplace-tmn-tpfi.vercel.app
   └─► Backoffice  (Vite SPA) ──► Vercel   https://ecommerce-marketplace-tmn-frontend.vercel.app
                                        │
                                        ▼
                            Backend NestJS (Docker) ──► Render  https://<backend>.onrender.com
                                        │
                        ┌───────────────┴────────────────┐
                        ▼                                ▼
                 PostgreSQL (Neon)                 Redis (Upstash)
              DATABASE_URL / DIRECT_URL            REDIS_URL (rediss://)
```

### 🌐 Live Production URLs (Frontend)

| Ứng dụng | URL |
|---|---|
| **Storefront (Khách hàng)** | https://ecommerce-marketplace-tmn-tpfi.vercel.app |
| **Backoffice (Seller & Admin)** | https://ecommerce-marketplace-tmn-frontend.vercel.app |

> ℹ️ Toàn bộ config đã được chuẩn bị sẵn trong repo: `backend/Dockerfile`, `render.yaml`, `frontend-backoffice/vercel.json`, cập nhật `package.json`. Bạn chỉ cần làm theo các bước bên dưới.

---

## 0. Checklist tài khoản

| Dịch vụ | Dùng để | Gói |
|---|---|---|
| [GitHub](https://github.com) | Chứa source (repo hiện tại) | Free |
| [Vercel](https://vercel.com) | Host 2 frontend | Hobby (free) |
| [Render](https://render.com) | Host backend | Free (Docker) |
| [Neon](https://neon.tech) | PostgreSQL | Free |
| [Upstash](https://upstash.com) | Redis | Free |
| [Cloudinary](https://cloudinary.com) | Upload ảnh | Đang dùng key có sẵn |
| [Google Cloud Console](https://console.cloud.google.com) | OAuth login | Đang dùng key có sẵn |

---

## 1. Push code lên GitHub

Các thay đổi phục vụ deploy cần được commit và push lên nhánh mà Render/Vercel sẽ build (thường là `main`).

```bash
git add backend/Dockerfile backend/.dockerignore backend/.env.example \
        backend/package.json frontend-backoffice/package.json \
        render.yaml frontend-backoffice/vercel.json package-lock.json DEPLOYMENT.md
git commit -m "chore: add production deployment configs"
git push origin <nhánh-của-bạn>
```

---

## 2. Tạo PostgreSQL trên Neon

1. Đăng nhập [console.neon.tech](https://console.neon.tech) → **New Project**.
2. Chọn region gần Việt Nam nhất (Singapore / `ap-southeast-1`).
3. Vào **Dashboard → Connection Details**, lấy **2 chuỗi**:
   - **Pooled connection** → dùng cho `DATABASE_URL`
   - **Direct connection** → dùng cho `DIRECT_URL` (Prisma migrate cần kết nối trực tiếp)

Định dạng (thay `user`, `pass`, `ep-xxx`):

```env
# Pooled (có -pooler), thêm pgbouncer=true
DATABASE_URL="postgresql://USER:PASS@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&pgbouncer=true"

# Direct (KHÔNG có -pooler)
DIRECT_URL="postgresql://USER:PASS@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
```

> ⚠️ Nếu mật khẩu chứa ký tự đặc biệt (`@`, `#`, `%`...) phải URL-encode (ví dụ `@` → `%40`).
> ⚠️ Nếu chuỗi đã có `?` thì thêm tham số bằng `&`, không dùng `?` lần nữa.

Migrations sẽ **tự chạy** khi backend khởi động (xem `backend/Dockerfile`), nên chưa cần làm gì thêm ở bước này.

---

## 3. Tạo Redis trên Upstash

1. [console.upstash.com](https://console.upstash.com) → **Create Database** → Redis.
2. Region Singapore, bật **TLS** (mặc định).
3. Copy **`UPSTASH_REDIS_URL`** dạng:

```env
REDIS_URL="rediss://default:PASSWORD@xxx.upstash.io:6379"
```

> `rediss://` (có `s`) là TLS — backend đã hỗ trợ sẵn.

---

## 4. Deploy backend lên Render

### Cách A — Dùng Blueprint (khuyến nghị)

1. Render Dashboard → **New + → Blueprint**.
2. Chọn repo GitHub của bạn. Render tự đọc `render.yaml` ở thư mục gốc.
3. Điền các biến được hỏi (`sync: false`):

| Biến | Giá trị |
|---|---|
| `DATABASE_URL` | Chuỗi **pooled** của Neon (bước 2) |
| `DIRECT_URL` | Chuỗi **direct** của Neon (bước 2) |
| `REDIS_URL` | `rediss://...` của Upstash (bước 3) |
| `FRONTEND_URL` | `https://ecommerce-marketplace-tmn-tpfi.vercel.app` (tạm điền `http://localhost:3000` nếu chưa deploy frontend, cập nhật ở bước 7) |
| `BACKOFFICE_URL` | `https://ecommerce-marketplace-tmn-frontend.vercel.app` (tạm điền `http://localhost:3001` nếu chưa deploy frontend, cập nhật ở bước 7) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Key hiện có của bạn |
| `GOOGLE_CALLBACK_URL` | `https://<backend>.onrender.com/api/auth/google/callback` |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Key hiện có |
| `SENTRY_DSN` | Để trống nếu không dùng |

`JWT_SECRET` được Render **tự sinh ngẫu nhiên** (`generateValue: true`).

> `NODE_ENV=production` được set sẵn trong `render.yaml`. Ở chế độ này:
> - Backend **từ chối khởi động** nếu thiếu `DATABASE_URL` hoặc `JWT_SECRET` (fail-fast, không dùng secret mặc định).
> - Swagger `/api/docs` **tự tắt**. Muốn bật lại (không khuyến nghị khi public) thêm biến `ENABLE_SWAGGER=true`.
> - Log chỉ ghi ra stdout (Render thu thập), không ghi file.
> - Ngưỡng health check RAM mặc định 450MB, đổi bằng `HEALTH_MEMORY_HEAP_MB` / `HEALTH_MEMORY_RSS_MB`.

4. Nhấn **Apply** → Render build Docker image và deploy.

> Health check dùng `GET /api/health` (đã cấu hình). Khi container start, lệnh `prisma migrate deploy` chạy trước — nếu DB sai, service sẽ báo lỗi trong **Logs**.

### Cách B — Tạo Web Service thủ công

- **New + → Web Service** → chọn repo.
- **Runtime**: Docker
- **Dockerfile Path**: `backend/Dockerfile`
- **Docker Context**: `backend`
- **Health Check Path**: `/api/health`
- Thêm các biến môi trường như bảng trên.

Sau khi deploy xong, ghi lại URL backend, ví dụ:

```
https://ecommerce-backend-abcd.onrender.com
```

Kiểm tra nhanh:

```bash
curl https://ecommerce-backend-abcd.onrender.com/api/health
# {"status":"ok","info":{...},"error":{},"details":{...}}
```

Swagger (chỉ bật khi `ENABLE_SWAGGER=true`): `https://ecommerce-backend-abcd.onrender.com/api/docs`

---

## 5. (Tùy chọn) Seed dữ liệu mẫu lên Neon

Seed **không** chạy tự động (tránh ghi đè dữ liệu thật). Chạy **một lần từ máy local**, trỏ vào Neon:

**PowerShell (Windows):**

```powershell
cd backend
$env:DATABASE_URL="postgresql://USER:PASS@ep-xxx-pooler.../neondb?sslmode=require&pgbouncer=true"
$env:DIRECT_URL="postgresql://USER:PASS@ep-xxx.../neondb?sslmode=require"
npx prisma db seed
```

**Bash / macOS / Linux:**

```bash
cd backend
DATABASE_URL="..." DIRECT_URL="..." npx prisma db seed
```

> Chỉ chạy khi database còn trống.
>
> Seed tạo sẵn tài khoản admin:
> - **Email**: `admin@tmn.com`
> - **Mật khẩu**: `Admin@123456`
>
> ⚠️ **Đổi mật khẩu này ngay** sau khi deploy nếu hệ thống mở công khai.

---

## 6. Deploy 2 frontend lên Vercel

### 6.1 Storefront (Next.js)

1. Vercel → **Add New → Project** → import repo.
2. **Root Directory**: `frontend-storefront`
3. **Framework Preset**: Next.js (tự nhận)
4. **Environment Variables**:
   ```
   NEXT_PUBLIC_API_URL = https://ecommerce-backend-abcd.onrender.com
   ```
   > ⚠️ Không thêm `/api` (code tự nối `/api`). Biến này là **build-time** — phải set trước khi bấm Deploy; đổi sau phải **Redeploy**.
5. **Deploy**. URL hiện tại: `https://ecommerce-marketplace-tmn-tpfi.vercel.app`.

### 6.2 Backoffice (Vite + React)

1. Vercel → **Add New → Project** → import repo.
2. **Root Directory**: `frontend-backoffice`
3. **Framework Preset**: Vite (tự nhận; Build `npm run build`, Output `dist`)
4. **Environment Variables**:
   ```
   VITE_API_URL = https://ecommerce-backend-abcd.onrender.com/api
   ```
   > ⚠️ Ở đây **có** `/api` ở cuối. Cũng là biến build-time.
5. **Deploy**. URL hiện tại: `https://ecommerce-marketplace-tmn-frontend.vercel.app`.

`frontend-backoffice/vercel.json` đã cấu hình SPA rewrite để React Router không bị 404 khi refresh trang con.

> 💡 **Monorepo npm workspaces**: Vercel tự nhận lockfile ở thư mục gốc. Nếu build báo thiếu dependency, kiểm tra lại **Root Directory** đúng thư mục con và đã push `package-lock.json` mới nhất.

---

## 7. Nối CORS + Google OAuth (bắt buộc)

### 7.1 Cập nhật CORS trên Render

Render → service backend → **Environment** → sửa:

```env
FRONTEND_URL = https://ecommerce-marketplace-tmn-tpfi.vercel.app
BACKOFFICE_URL = https://ecommerce-marketplace-tmn-frontend.vercel.app
GOOGLE_CALLBACK_URL = https://ecommerce-backend-abcd.onrender.com/api/auth/google/callback
```

- Không có dấu `/` ở cuối.
- Lưu → Render tự redeploy.

> Nếu dùng Preview Deployment của Vercel (URL đổi mỗi lần), CORS sẽ chặn. Hãy dùng **Production domain** ổn định.

### 7.2 Google OAuth

Google Cloud Console → **APIs & Services → Credentials** → OAuth 2.0 Client của bạn:

- **Authorized redirect URIs** → thêm:
  ```
  https://ecommerce-backend-abcd.onrender.com/api/auth/google/callback
  ```
- **Authorized JavaScript origins** → thêm domain 2 frontend:
  ```
  https://ecommerce-marketplace-tmn-tpfi.vercel.app
  https://ecommerce-marketplace-tmn-frontend.vercel.app
  ```

Lưu lại (Google có thể mất vài phút để áp dụng).

---

## 8. Kiểm tra sau deploy

- [ ] `GET https://<backend>.onrender.com/api/health` → `200 OK`
- [ ] (Tùy chọn) `https://<backend>.onrender.com/api/docs` — mặc định đã tắt ở production; bật bằng `ENABLE_SWAGGER=true` nếu cần
- [ ] Storefront mở trang chủ, danh sách sản phẩm load (có thể trống nếu chưa seed)
- [ ] Đăng ký / đăng nhập ở storefront thành công
- [ ] Đăng nhập backoffice bằng tài khoản SELLER/ADMIN
- [ ] Upload ảnh sản phẩm (kiểm tra Cloudinary)
- [ ] Đăng nhập Google (nếu cấu hình OAuth)
- [ ] Trong DevTools không có lỗi CORS

---

## 9. Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân / Cách xử lý |
|---|---|
| Browser báo **CORS** | `FRONTEND_URL`/`BACKOFFICE_URL` sai, có `/` cuối, hoặc dùng preview URL. Sửa env → redeploy backend. |
| Render log `P1001: Can't reach database` | `DIRECT_URL`/`DATABASE_URL` sai, thiếu `sslmode=require`, hoặc Neon project bị suspend. |
| Render log `P1012` / migration lỗi | DB đã có schema khác; kiểm tra migration. Có thể cần reset DB Neon (chỉ khi chưa có dữ liệu thật). |
| Redis `ECONNREFUSED` / timeout | Dùng `rediss://` cho Upstash (TLS), không phải `redis://`. |
| Trang chủ storefront trống vài chục giây | Next.js cache kết quả build khi backend chưa sẵn sàng; đợi `revalidate` (30–60s) rồi refresh. |
| Đổi `NEXT_PUBLIC_API_URL`/`VITE_API_URL` không có tác dụng | Đây là biến build-time → phải **Redeploy** frontend. |
| Render free "ngủ" sau ~15 phút | Request đầu tiên chậm 30–60s (cold start). Nâng plan hoặc dùng uptime ping. |
| Build Vercel thiếu package | Đảm bảo đã push `package-lock.json` mới; kiểm tra Root Directory. |
| Health check fail do RAM | `/api/health` kiểm tra heap/RSS < 300MB. Nếu service chạm ngưỡng, tăng ngưỡng trong `backend/src/health/health.controller.ts` hoặc nâng RAM Render. |
| WebSocket chat bị chặn | `chats.gateway.ts` đang để CORS `origin: '*'`. Hoạt động được, nhưng nên giới hạn theo domain trước khi mở công khai. |

---

## 10. Lưu ý bảo mật & vận hành

- **Không commit** `.env` / `.env.local` (đã nằm trong `.gitignore`). Chỉ commit `.env.example`.
- Các secret Cloudinary/Google đang dùng lại: nên **tạo key mới** khi có thời gian và thu hồi key cũ, vì file `backend/.env` từng nằm trên máy/đã từng chia sẻ.
- `JWT_SECRET` production phải là chuỗi ngẫu nhiên mạnh (Render đã tự sinh).
- Backend chạy sau proxy của Render; nếu rate-limit theo IP chưa chính xác, cân nhắc `app.set('trust proxy', 1)` trong `main.ts`.
- Gói free có giới hạn: Render sleep, Neon compute auto-suspend, Upstash quota lệnh. Đủ cho demo/đồ án, không đủ cho traffic thật lớn.
- Log backend: Render → **Logs**. Log frontend: Vercel → **Deployments → Functions/Runtime Logs**.

---

## 11. Cập nhật về sau

- Push lên nhánh đã kết nối → Render và Vercel **tự build lại** (`autoDeploy: true` / Git integration).
- Đổi schema Prisma: tạo migration ở local (`npx prisma migrate dev`) → commit thư mục `prisma/migrations` → push. Render sẽ tự chạy `migrate deploy` khi container khởi động.
