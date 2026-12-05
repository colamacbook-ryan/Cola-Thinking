/**
 * Schema Postgres cho Cola-Thinking (Drizzle ORM).
 *
 * Chuẩn database chuyên nghiệp ngay từ đầu (§5 skill coder-chuyen-nghiep):
 * - Mỗi thực thể có bảng riêng, cột có kiểu rõ ràng — KHÔNG dùng bảng
 *   key-value lưu JSON thay cho bảng thực thể.
 * - Khóa ngoại thật ở tầng database (REFERENCES ... ON DELETE CASCADE).
 * - Index trên mọi khóa ngoại và cột hay lọc.
 * - Mọi thay đổi schema đi bằng migration có số thứ tự (drizzle/).
 *
 * Bảng user/session/account/verification là bảng chuẩn của BetterAuth —
 * tên bảng và cột theo đúng yêu cầu của better-auth/drizzle-adapter.
 * Cột mở rộng của user: phone, phoneVerified, role.
 */
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* BetterAuth                                                          */
/* ------------------------------------------------------------------ */

export const users = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    // Mở rộng Cola-Thinking:
    // - phone: SĐT người dùng nhập lần đầu sau khi đăng nhập (bắt buộc mới
    //   cho dùng tiếp). Chỉ lưu, KHÔNG kiểm chứng SMS ở giai đoạn này.
    // - phoneVerified: luôn false cho tới khi cắm OTP sau này.
    // - role: "admin" | "user". Admin quản lý user/dự án, user chỉ dự án mình.
    phone: text("phone"),
    phoneVerified: boolean("phone_verified").notNull().default(false),
    role: text("role").notNull().default("user"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_email_idx").on(t.email)],
);

export const sessions = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const accounts = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    // Mật khẩu tài khoản Email/pass do BetterAuth băm (scrypt) và lưu ở đây,
    // KHÔNG BAO GIỜ lưu plaintext.
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verifications = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Cola-Thinking: quên / đặt lại mật khẩu + chống brute-force (P0)    */
/* ------------------------------------------------------------------ */

/**
 * Token đặt lại mật khẩu (nhóm P0, 04/12/2026).
 *
 * KHÔNG dùng flow forget-password có sẵn của BetterAuth: BetterAuth lưu
 * token dạng plaintext trong cột identifier của bảng verification.
 * Bảng này lưu CHỈ SHA-256(token) — token gốc chỉ xuất hiện 1 lần trong
 * email/link gửi cho user, không bao giờ lưu lại hay ghi log.
 * - 1 token dùng đúng 1 lần (usedAt), hết hạn sau 1 giờ (expiresAt).
 * - Phát hành token mới thì hủy các token cũ chưa dùng của cùng user.
 */
export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("password_reset_tokens_user_id_idx").on(t.userId),
    uniqueIndex("password_reset_tokens_token_hash_idx").on(t.tokenHash),
  ],
);

/**
 * Đếm lần đăng nhập/đăng ký sai để chống brute-force (nhóm P0).
 * 1 dòng = 1 khóa (vd "sign-in:1.2.3.4:user@mail.com"): attempts đếm
 * trong cửa sổ windowStartedAt; đủ 5 lần sai thì lockedUntil = +15 phút.
 * Đăng nhập đúng thì xóa dòng (reset đếm). Khóa tạm, luôn có hết hạn —
 * không bao giờ khóa vĩnh viễn user thật.
 */
export const authRateLimits = pgTable("auth_rate_limits", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  windowStartedAt: timestamp("window_started_at").notNull().defaultNow(),
  lockedUntil: timestamp("locked_until"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Cola-Thinking: dự án / node / dây / chú thích                      */
/* ------------------------------------------------------------------ */

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("projects_owner_id_idx").on(t.ownerId)],
);

export const nodes = pgTable(
  "nodes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    // Loại node trong thư viện — xem src/lib/node-types.ts
    type: text("type").notNull(),
    label: text("label").notNull().default(""),
    positionX: doublePrecision("position_x").notNull().default(0),
    positionY: doublePrecision("position_y").notNull().default(0),
    // --- v2 (05/12/2026): phác thảo kiến trúc AI agent ---
    // Mô tả dài (vai trò, trách nhiệm, input/output của thành phần).
    description: text("description").notNull().default(""),
    // "idea" | "planned" | "building" | "done" | "risk"
    status: text("status").notNull().default("idea"),
    // Màu ghi đè màu theo loại (#RRGGBB) — null = theo loại.
    color: text("color"),
    // Kích thước — chỉ node khung (group) dùng.
    width: doublePrecision("width"),
    height: doublePrecision("height"),
    // Node khung chứa node này (vị trí khi đó tương đối với khung).
    parentId: uuid("parent_id").references((): AnyPgColumn => nodes.id, {
      onDelete: "set null",
    }),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    // Công nghệ / stack dự kiến (vd "Claude Sonnet 5.5", "pgvector").
    tech: text("tech").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("nodes_project_id_idx").on(t.projectId),
    index("nodes_parent_id_idx").on(t.parentId),
  ],
);

export const edges = pgTable(
  "edges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sourceNodeId: uuid("source_node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    targetNodeId: uuid("target_node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    // Phía nối: "top" | "right" | "bottom" | "left" ở mỗi đầu dây.
    sourceSide: text("source_side").notNull().default("right"),
    targetSide: text("target_side").notNull().default("left"),
    // Kiểu dây: "bezier" (cong) | "step" (góc vuông) | "straight" (thẳng).
    edgeStyle: text("edge_style").notNull().default("bezier"),
    // v2: loại liên kết — "flow" | "control" | "tool-call" | "async" |
    // "memory" | "depends" (xem EDGE_KINDS trong src/lib/node-types.ts).
    kind: text("kind").notNull().default("flow"),
    animated: boolean("animated").notNull().default(false),
    label: text("label").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("edges_project_id_idx").on(t.projectId),
    index("edges_source_node_id_idx").on(t.sourceNodeId),
    index("edges_target_node_id_idx").on(t.targetNodeId),
  ],
);

/** Chú thích của node — 1 node tối đa 1 chú thích (unique trên node_id). */
export const nodeAnnotations = pgTable(
  "node_annotations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nodeId: uuid("node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    content: text("content").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("node_annotations_node_id_idx").on(t.nodeId),
    uniqueIndex("node_annotations_node_id_unique").on(t.nodeId),
  ],
);

/** Chú thích của dây — 1 dây tối đa 1 chú thích (unique trên edge_id). */
export const edgeAnnotations = pgTable(
  "edge_annotations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    edgeId: uuid("edge_id")
      .notNull()
      .references(() => edges.id, { onDelete: "cascade" }),
    content: text("content").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("edge_annotations_edge_id_idx").on(t.edgeId),
    uniqueIndex("edge_annotations_edge_id_unique").on(t.edgeId),
  ],
);
