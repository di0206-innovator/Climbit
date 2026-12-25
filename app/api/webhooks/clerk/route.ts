import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

const MAX_TIMESTAMP_DRIFT_SECONDS = 5 * 60;

// shortcut: minimal HMAC verification; switch to the `svix` SDK if retries or complex event parsing are needed.
function verifySvixSignature(
  secret: string,
  svixId: string,
  svixTimestamp: string,
  svixSignature: string,
  rawBody: string
): boolean {
  const keyBytes = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expected = createHmac("sha256", keyBytes)
    .update(signedContent)
    .digest("base64");
  const expectedBuf = Buffer.from(expected, "utf8");

  return svixSignature.split(" ").some((entry) => {
    const [version, sig] = entry.split(",");
    if (version !== "v1" || !sig) return false;
    const sigBuf = Buffer.from(sig, "utf8");
    return sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
  });
}

export async function POST(req: Request) {
  const secret = process.env.CLERK_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json(
      { error: "Missing Svix signature headers" },
      { status: 400 }
    );
  }

  const timestampSec = Number(svixTimestamp);
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    !Number.isFinite(timestampSec) ||
    Math.abs(nowSec - timestampSec) > MAX_TIMESTAMP_DRIFT_SECONDS
  ) {
    return NextResponse.json(
      { error: "Stale webhook timestamp" },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  if (!verifySvixSignature(secret, svixId, svixTimestamp, svixSignature, rawBody)) {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 401 }
    );
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
