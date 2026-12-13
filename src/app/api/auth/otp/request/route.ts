import type { NextRequest } from "next/server";
import { callApi, checkOrigin, forbiddenOrigin, json } from "@/lib/bff/http";

/** Demander un code SMS : relais vers POST /auth/otp/request (`{ phone, retryAfterSec, codeLength }`). */
export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return forbiddenOrigin();
  const body = (await req.json().catch(() => null)) as { country?: unknown; phone?: unknown } | null;
  if (!body || typeof body.country !== "string" || typeof body.phone !== "string") {
    return json({ statusCode: 400, message: "Saisissez votre numéro de téléphone." }, 400);
  }
  const { status, data } = await callApi(req, "auth/otp/request", {
    method: "POST",
    body: { country: body.country, phone: body.phone },
  });
  return json(data, status);
}
