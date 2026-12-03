export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import PhoneForm from "./PhoneForm";

export default async function PhonePage() {
  const user = await getSessionUser();
  if (!user) redirect("/dang-nhap");
  if (user.phone) redirect("/bang-dieu-khien");
  return <PhoneForm />;
}
