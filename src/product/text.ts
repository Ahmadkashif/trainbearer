import { env } from "../server/env.ts";

const keys = () => {
  const [sid, token, from] = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM"].map((n) => env.named(n));
  return sid && token && from ? { sid, token, from } : null;
};
/** We send texts only when the owner has set all three keys. Otherwise the planner's own phone does. */
export const textsOn = () => keys() !== null;

export async function sendText(to: string, text: string): Promise<"sent" | "failed"> {
  const k = keys();
  if (!k) return "failed";
  try {
    const res = await fetch(`${env.named("TWILIO_API") ?? "https://api.twilio.com"}/2010-04-01/Accounts/${k.sid}/Messages.json`, {
      method: "POST",
      headers: { authorization: `Basic ${Buffer.from(`${k.sid}:${k.token}`).toString("base64")}` },
      body: new URLSearchParams({ To: to.replace(/(?!^\+)\D/g, ""), From: k.from, Body: text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("Text failed:", res.status);
    return res.ok ? "sent" : "failed";
  } catch (e) {
    console.error("Text failed:", (e as Error).message);
    return "failed";
  }
}
