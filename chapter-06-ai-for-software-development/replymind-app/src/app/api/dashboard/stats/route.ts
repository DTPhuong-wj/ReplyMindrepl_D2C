import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const brand = await prisma.brand.findFirst();
    if (!brand) {
      return NextResponse.json({
        totalConversations: 0, openConversations: 0, totalMessages: 0,
        feedbackStats: { helpful: 0, notHelpful: 0, total: 0, helpfulRate: 0 },
        intentDistribution: [], sentimentDistribution: [],
      });
    }

    const [totalConversations, openConversations, totalMessages, helpfulCount, notHelpfulCount] = await Promise.all([
      prisma.conversation.count({ where: { brandId: brand.id } }),
      prisma.conversation.count({ where: { brandId: brand.id, status: "OPEN" } }),
      prisma.message.count({ where: { brandId: brand.id } }),
      prisma.aIFeedback.count({ where: { brandId: brand.id, rating: "HELPFUL" } }),
      prisma.aIFeedback.count({ where: { brandId: brand.id, rating: "NOT_HELPFUL" } }),
    ]);

    const totalFeedback = helpfulCount + notHelpfulCount;
    const helpfulRate = totalFeedback > 0 ? Math.round((helpfulCount / totalFeedback) * 100) : 0;

    // Intent distribution
    const intentGroups = await prisma.message.groupBy({
      by: ["intent"],
      where: { brandId: brand.id, intent: { not: null } },
      _count: { intent: true },
    });
    const intentDistribution = intentGroups.map((g) => ({ label: g.intent, count: g._count.intent }));

    // Sentiment distribution
    const sentimentGroups = await prisma.message.groupBy({
      by: ["sentiment"],
      where: { brandId: brand.id, sentiment: { not: null } },
      _count: { sentiment: true },
    });
    const sentimentDistribution = sentimentGroups.map((g) => ({ label: g.sentiment, count: g._count.sentiment }));

    return NextResponse.json({
      totalConversations,
      openConversations,
      totalMessages,
      feedbackStats: { helpful: helpfulCount, notHelpful: notHelpfulCount, total: totalFeedback, helpfulRate },
      intentDistribution,
      sentimentDistribution,
    });
  } catch (error) {
    console.error("[Dashboard Stats]", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

