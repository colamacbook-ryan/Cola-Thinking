import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Component UI dùng chung — theo chuẩn shadcn/ui (button/input/card/badge),
 * màu + bo góc + shadow theo design system trong globals.css.
 * Không tự bịa variant ngoài danh sách này.
 */

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* --- Button ------------------------------------------------------- */

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

export const btnPrimary = cx(btnBase, "bg-accent text-white hover:bg-accent-hover");
export const btnSecondary = cx(
  btnBase,
  "border border-line bg-surface text-ink hover:bg-hover",
);
export const btnGhost = cx(btnBase, "text-ink-2 hover:bg-hover hover:text-ink");
export const btnDanger = cx(
  btnBase,
  "border border-danger/30 bg-surface text-danger hover:bg-danger-soft",
);
export const btnDangerSolid = cx(btnBase, "bg-danger text-white hover:bg-red-700");
export const btnSm = "px-2.5 py-1.5 text-xs";

/* --- Input / label / card / badge --------------------------------- */

export const inputCls =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 transition-colors duration-150 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-50";

export const labelCls = "flex flex-col gap-1.5 text-sm font-medium text-ink";

export const cardCls = "rounded-xl border border-line bg-surface";

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  children: ReactNode;
}) {
  const tones: Record<string, string> = {
    neutral: "bg-hover text-ink-2",
    accent: "bg-accent-soft text-accent-ink",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

/* --- Logo --------------------------------------------------------- */
/* Logo tạm bằng chữ "Cola-Thinking" — chưa có logo thật (chờ Ryan quyết). */

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-tight text-ink">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-[15px] font-bold text-white">
        C
      </span>
      Cola-Thinking
    </span>
  );
}

/* --- AuthShell ---------------------------------------------------- */
/* Mẫu chung cho /login, /register, /forgot-password, /reset-password,
 * /onboarding/phone, /auth/error: card giữa màn hình trên nền chấm nhẹ. */

export function AuthShell({
  title,
  subtitle,
  children,
  wide,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <main className="bg-dots flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-10">
      <Link href="/" aria-label="Cola-Thinking — về trang chủ" className="mb-6">
        <Logo />
      </Link>
      <div
        className={cx(
          "w-full rounded-xl border border-line bg-surface p-6 sm:p-8",
          wide ? "max-w-md" : "max-w-sm",
        )}
      >
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {subtitle ? <div className="mt-1 text-sm text-ink-2">{subtitle}</div> : null}
        <div className="mt-6">{children}</div>
      </div>
      <p className="mt-6 text-center text-xs text-ink-3">
        Bằng việc tiếp tục, bạn đồng ý với{" "}
        <Link href="/terms" className="text-ink-2 underline underline-offset-2">
          Điều khoản sử dụng
        </Link>{" "}
        và{" "}
        <Link href="/privacy" className="text-ink-2 underline underline-offset-2">
          Chính sách bảo mật
        </Link>
        .
      </p>
    </main>
  );
}

/* --- ErrorBox ----------------------------------------------------- */

export function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger"
    >
      {children}
    </p>
  );
}

/* --- EmptyState --------------------------------------------------- */

export function EmptyState({
  icon,
  title,
  action,
}: {
  icon: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className={cx(cardCls, "flex flex-col items-center px-6 py-14 text-center")}>
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-2xl">
        {icon}
      </span>
      <p className="mt-4 text-sm font-medium text-ink">{title}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
