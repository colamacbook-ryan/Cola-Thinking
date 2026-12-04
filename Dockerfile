FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
# next.config.ts PHẢI có trong image chạy thật: Next 16 đọc config lúc
# chạy (không chỉ lúc build) — thiếu file này thì `next start` dùng config
# mặc định (vd poweredByHeader lại thành true dù lúc build đã đặt false).
# headers()/redirects() thì đã nhúng sẵn vào .next lúc build nên vẫn chạy
# dù thiếu file — chỉ các giá trị đọc lúc chạy mới lộ (phát hiện 04/12:
# X-Powered-By vẫn hiện live dù required-server-files.json ghi false).
COPY --from=builder /app/next.config.ts ./next.config.ts
# File trong image copy từ host có thể ở mode 660 (không đọc được bởi user
# khác owner) — chown về app để user app đọc/chạy được (lỗi EACCES 04/12).
RUN chown -R app:app /app
USER app
EXPOSE 3000
CMD ["npm", "start"]
