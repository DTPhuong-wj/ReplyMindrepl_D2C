/** Keep the old integration URL usable. */
import { redirect } from "next/navigation";

export default function MarketplaceSyncPage() {
  redirect("/admin/integrations");
}
