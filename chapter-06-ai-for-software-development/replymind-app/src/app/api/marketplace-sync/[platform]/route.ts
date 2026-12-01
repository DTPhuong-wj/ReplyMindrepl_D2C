/** Mock-only API. It accepts consent and a clock anchor, never platform credentials. */
import { NextRequest, NextResponse } from "next/server";
import { marketplaceAdapters } from "@/services/marketplace/mock-adapter";
import { demoSessionTtlMs, marketplacePlatformSchema, marketplaceRequestSchema, marketplaceSnapshotSchema } from "@/types/marketplace";

interface RouteContext {
  params: { platform: string };
}

const noStore = { "Cache-Control": "no-store" };

function failure(error: string, message: string, status: number) {
  return NextResponse.json({ error, message }, { status, headers: noStore });
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const platform = marketplacePlatformSchema.safeParse(params.platform);
  if (!platform.success) return failure("INVALID_PLATFORM", "Sàn này chưa được hỗ trợ.", 400);
  const input = marketplaceRequestSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure("INVALID_CONSENT", "Chỉ chấp nhận năm quyền demo và thời điểm bắt đầu phiên khi đồng bộ.", 400);

  const now = new Date();
  const startedAt = input.data.action === "CONNECT" ? now : new Date(input.data.demoStartedAt);
  const age = now.getTime() - startedAt.getTime();
  if (!Number.isFinite(age) || age < 0 || age >= demoSessionTtlMs) {
    return failure("DEMO_SESSION_EXPIRED", "Phiên demo đã hết hạn. Hãy ngắt kết nối rồi ủy quyền lại.", 409);
  }

  const snapshot = marketplaceAdapters[platform.data].readSnapshot({ demoStartedAt: startedAt, syncedAt: now });
  const output = marketplaceSnapshotSchema.safeParse(snapshot);
  if (!output.success) {
    console.error("[Marketplace Sync] Mock adapter returned an invalid projection");
    return failure("INVALID_SNAPSHOT", "Dữ liệu mô phỏng chưa sẵn sàng.", 500);
  }
  return NextResponse.json(output.data, { headers: noStore });
}
