import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const brand = await prisma.brand.findFirst();
    if (!brand) return NextResponse.json([]);

    const articles = await prisma.knowledgeBase.findMany({
      where: { brandId: brand.id, isActive: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(articles);
  } catch (error) {
    console.error("[KB GET]", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { category, title, content, keywords } = await req.json();
    if (!category || !title || !content) {
      return NextResponse.json({ error: "Thiếu thông tin bắt buộc" }, { status: 400 });
    }

    const brand = await prisma.brand.findFirst();
    if (!brand) return NextResponse.json({ error: "Chưa có brand" }, { status: 400 });

    const article = await prisma.knowledgeBase.create({
      data: {
        brandId: brand.id,
        category,
        title,
        content,
        keywords: keywords || [],
        isActive: true,
      },
    });
    return NextResponse.json(article, { status: 201 });
  } catch (error) {
    console.error("[KB POST]", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id, category, title, content, keywords } = await req.json();
    if (!id || !category || !title || !content) {
      return NextResponse.json({ error: "Thiếu thông tin bắt buộc" }, { status: 400 });
    }

    const updated = await prisma.knowledgeBase.update({
      where: { id },
      data: {
        category,
        title,
        content,
        keywords: keywords || [],
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("[KB PATCH]", error);
    return NextResponse.json({ error: "Lỗi cập nhật bài viết" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id là bắt buộc" }, { status: 400 });
    }

    await prisma.knowledgeBase.update({
      where: { id },
      data: { isActive: false },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[KB DELETE]", error);
    return NextResponse.json({ error: "Lỗi xóa bài viết" }, { status: 500 });
  }
}

