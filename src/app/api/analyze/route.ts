import { NextRequest, NextResponse } from "next/server";
import { INITIAL_DATASET } from "@/data/anonymizedMarket";
import {
  isAnonymizedDataset,
  isFeedItem,
  sanitizeAnonymizedDataset,
  sanitizeFeedItem,
} from "@/lib/marketValidation";
import { runMultiAgentAnalysis } from "@/lib/quantEngine";
import type { FeedItem } from "@/types/market";

const MAX_REQUEST_SIZE_BYTES = 1_000_000;

async function readBoundedBody(request: NextRequest): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_REQUEST_SIZE_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

/** Validates and analyzes a bounded dataset and its optional live feed shocks. */
export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_REQUEST_SIZE_BYTES) {
    return NextResponse.json({ error: "Request body exceeds the 1 MB limit." }, { status: 413 });
  }

  const rawBody = await readBoundedBody(request);
  if (rawBody === null) {
    return NextResponse.json({ error: "Request body exceeds the 1 MB limit." }, { status: 413 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Request body must contain valid JSON." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  if (body.dataset !== undefined && !isAnonymizedDataset(body.dataset)) {
    return NextResponse.json({ error: "dataset must be a valid bounded anonymized dataset." }, { status: 400 });
  }
  if (
    body.extraFeedItems !== undefined &&
    (!Array.isArray(body.extraFeedItems) ||
      body.extraFeedItems.length > 100 ||
      !body.extraFeedItems.every(isFeedItem))
  ) {
    return NextResponse.json({ error: "extraFeedItems must contain at most 100 valid feed items." }, { status: 400 });
  }
  const dataset = body.dataset === undefined
    ? INITIAL_DATASET
    : sanitizeAnonymizedDataset(body.dataset);
  const extraFeedItems: FeedItem[] = Array.isArray(body.extraFeedItems)
    ? body.extraFeedItems.filter(isFeedItem).map(sanitizeFeedItem)
    : [];

  return NextResponse.json(runMultiAgentAnalysis(dataset, extraFeedItems));
}
