import { quiet } from "@/client/quiet";
import { SupplierPage } from "@/client/supplier-page";
import { supplierView, type SupplierRow } from "@/product/weddings";
import { pageShare } from "@/server/page";

export const metadata = quiet("Your times");

export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  return <SupplierPage token={token} first={supplierView(await pageShare<SupplierRow>("supplier", token))} />;
}
