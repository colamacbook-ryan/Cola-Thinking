"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { btnGhost, btnSecondary, cx } from "@/components/ui";

export default function SignOutButton({ compact }: { compact?: boolean }) {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await authClient.signOut();
        router.push("/login");
        router.refresh();
      }}
      className={cx(compact ? cx(btnGhost, "px-2.5 py-1.5") : cx(btnSecondary, "w-full"))}
    >
      Đăng xuất
    </button>
  );
}
