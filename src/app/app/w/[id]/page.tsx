import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WeddingScreen } from "@/client/wedding";
import { dayNow } from "@/product/clock";
import { SAMPLE_CLOCK } from "@/product/sample";
import { readWedding } from "@/product/weddings";
import { Oops } from "@/server/errors";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Wedding" };

export default async function Page({ params }: PageProps<"/app/w/[id]">) {
  const ws = await pageWorkspace();
  const { id } = await params;
  let wedding;
  try { wedding = readWedding(ws, id); } catch (e) { if (e instanceof Oops && e.status === 404) notFound(); throw e; }
  // Minutes after midnight on the wedding day, by the sample's clock. Other days lie before or after that.
  const sampleStart = ws.sample ? SAMPLE_CLOCK + (Date.parse(dayNow(ws)) - Date.parse(wedding.date)) / 60_000 : null;
  return <WeddingScreen wedding={wedding} sampleStart={sampleStart} />;
}
