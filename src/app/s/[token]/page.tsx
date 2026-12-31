import type { Metadata } from "next";
import { SupplierPage } from "@/client/supplier-page";
import { supplierView, type SupplierRow } from "@/product/weddings";
import { pageShare } from "@/server/page";

export const metadata: Metadata = { title: "Your times", robots: "noindex, nofollow" };

export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  return <SupplierPage token={token} first={supplierView(await pageShare<SupplierRow>("supplier", token))} />;
}
