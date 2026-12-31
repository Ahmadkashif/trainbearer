import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WeddingScreen } from "@/client/wedding";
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
  return <WeddingScreen wedding={wedding} sampleStart={ws.sample ? SAMPLE_CLOCK : null} />;
}
