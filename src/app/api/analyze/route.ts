import { NextRequest, NextResponse } from "next/server";
import { INITIAL_DATASET } from "@/data/anonymizedMarket";
import { isAnonymizedDataset, isFeedItem } from "@/lib/marketValidation";
import { runMultiAgentAnalysis } from "@/lib/quantEngine";
import type { FeedItem } from "@/types/market";

export async function POST(request: NextRequest) {
  try {
    const payload: unknown = await request.json();
    if (!payload || typeof payload !== "object") {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }

    const body = payload as { dataset?: unknown; extraFeedItems?: unknown };
    const dataset = isAnonymizedDataset(body.dataset) ? body.dataset : INITIAL_DATASET;
    if (
      body.extraFeedItems !== undefined &&
      (!Array.isArray(body.extraFeedItems) || !body.extraFeedItems.every(isFeedItem))
    ) {
      return NextResponse.json({ error: "extraFeedItems must contain valid feed items." }, { status: 400 });
    }
    let extraFeedItems: FeedItem[] = [];
    if (body.extraFeedItems !== undefined) {
      extraFeedItems = body.extraFeedItems.filter(isFeedItem);
    }

    return NextResponse.json(runMultiAgentAnalysis(dataset, extraFeedItems));
  } catch {
    return NextResponse.json(
      { error: "Unable to analyze the request. Submit a valid anonymized dataset JSON." },
      { status: 400 },
    );
  }
}
