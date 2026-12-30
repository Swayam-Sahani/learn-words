import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Goal = { id: string; text: string };
type BridgeResult = { goals?: Goal[]; goal?: Goal; ok?: boolean; error?: string };

const ownerPattern = /^[a-f0-9-]{36}$/i;
const goalIdPattern = /^[a-f0-9-]{36}$/i;

async function callBridge(action: string, payload: Record<string, unknown> = {}): Promise<BridgeResult> {
  const endpoint = process.env.GOOGLE_APPS_SCRIPT_URL;
  const token = process.env.GOOGLE_APPS_SCRIPT_TOKEN;
  if (!endpoint || !token) throw new Error("Goal server storage is not configured. Set GOOGLE_APPS_SCRIPT_URL and GOOGLE_APPS_SCRIPT_TOKEN in the server environment.");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, action, ...payload }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as BridgeResult;
  if (!response.ok || result.error) throw new Error(result.error || `Goal storage responded with ${response.status}.`);
  return result;
}

export async function GET(request: Request) {
  const ownerId = new URL(request.url).searchParams.get("ownerId") || "";
  if (!ownerPattern.test(ownerId)) return NextResponse.json({ error: "Invalid goal owner." }, { status: 400 });
  try {
    const result = await callBridge("listGoals", { ownerId });
    return NextResponse.json({ goals: Array.isArray(result.goals) ? result.goals : [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load saved goals." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { ownerId?: string; text?: string };
    const ownerId = body.ownerId || "";
    const text = body.text?.trim() || "";
    if (!ownerPattern.test(ownerId) || !text || text.length > 64) return NextResponse.json({ error: "Add a goal between 1 and 64 characters." }, { status: 400 });
    const goal = { id: crypto.randomUUID(), text };
    await callBridge("addGoal", { ownerId, goal });
    return NextResponse.json({ goal }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save this goal." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json() as { ownerId?: string; id?: string };
    const ownerId = body.ownerId || "";
    const id = body.id || "";
    if (!ownerPattern.test(ownerId) || !goalIdPattern.test(id)) return NextResponse.json({ error: "Invalid goal." }, { status: 400 });
    await callBridge("deleteGoal", { ownerId, id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete this goal." }, { status: 503 });
  }
}
