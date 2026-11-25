import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const brand = await prisma.brand.findFirst({ where: { status: "ACTIVE" }, select: { id: true } });
    if (!brand) return NextResponse.json([]);

    const products = await prisma.product.findMany({
      where: { brandId: brand.id, isActive: true },
      select: {
        id: true,
        name: true,
        category: true,
        shortCode: true,
        price: true,
        stock: true,
        description: true,
        imageUrl: true,
        palette: true,
        packageColor: true,
        style: true,
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(products);
  } catch {
    console.error("[Products] Lookup failed");
    return NextResponse.json({ error: "Không tải được danh sách sản phẩm từ MySQL." }, { status: 500 });
  }
}

