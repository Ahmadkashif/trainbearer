import type { Metadata } from "next";
import { NewWedding } from "@/client/new-wedding";
import { SAMPLE_SUPPLIERS, SAMPLE_TIMELINE } from "@/product/sample";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "New wedding" };

export default async function Page() {
  await pageWorkspace();
  return <><h1>New wedding</h1><NewWedding example={{ timeline: SAMPLE_TIMELINE, suppliers: SAMPLE_SUPPLIERS }} /></>;
}
