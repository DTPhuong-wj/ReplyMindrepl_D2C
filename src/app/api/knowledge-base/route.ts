import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

const articleSchema = z.object({
  category: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(255),
  content: z.string().trim().min(1).max(12000),
  keywords: z.array(z.string().trim().min(1).max(100)).max(40).default([]),
});
const articleId = z.string().min(1).max(36);
const editSchema = articleSchema.extend({ id: articleId });

export async function GET() {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  try {
    const articles = await prisma.knowledgeBase.findMany({
      where: { brandId: user.brandId, isActive: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(articles);
  } catch {
    console.error("[KB] Lookup failed");
    return NextResponse.json({ error: "Không tải được chính sách." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = articleSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thông tin bài viết không hợp lệ." }, { status: 400 });
  try {
    const article = await prisma.knowledgeBase.create({ data: { ...input.data, brandId: user.brandId, createdBy: user.id } });
    return NextResponse.json(article, { status: 201 });
  } catch {
    console.error("[KB] Creation failed");
    return NextResponse.json({ error: "Không lưu được bài viết." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = editSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Thông tin bài viết không hợp lệ." }, { status: 400 });
  try {
    const { id, ...data } = input.data;
    const where = { id, brandId: user.brandId, isActive: true };
    const result = await prisma.knowledgeBase.updateMany({ where, data });
    return result.count ? NextResponse.json(await prisma.knowledgeBase.findFirst({ where }))
      : NextResponse.json({ error: "Không tìm thấy bài viết." }, { status: 404 });
  } catch {
    console.error("[KB] Update failed");
    return NextResponse.json({ error: "Không cập nhật được bài viết." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const id = articleId.safeParse(req.nextUrl.searchParams.get("id"));
  if (!id.success) return NextResponse.json({ error: "Cần mã bài viết." }, { status: 400 });
  try {
    const result = await prisma.knowledgeBase.updateMany({ where: { id: id.data, brandId: user.brandId }, data: { isActive: false } });
    return result.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Không tìm thấy bài viết." }, { status: 404 });
  } catch {
    console.error("[KB] Removal failed");
    return NextResponse.json({ error: "Không xóa được bài viết." }, { status: 500 });
  }
}

