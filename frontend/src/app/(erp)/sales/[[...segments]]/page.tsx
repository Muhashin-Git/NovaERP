import { notFound } from "next/navigation";
import CommerceModuleView from "@/components/commerce/CommerceModuleView";
import PosWorkspace from "@/modules/pos/PosWorkspace";
import ModuleScreenWorkspace from "@/modules/shared/ModuleScreenWorkspace";
import { resolveErpRouteSegments } from "@/modules/shared/registry";

export default async function SalesRoutePage({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments } = await params;
  const resolved = resolveErpRouteSegments("sales", segments);
  if (!resolved) notFound();

  if (resolved.type === "overview") {
    return <CommerceModuleView moduleKey="sales" />;
  }

  if (resolved.category === "transaction" && resolved.slug === "point-of-sales") {
    return <PosWorkspace />;
  }

  return (
    <ModuleScreenWorkspace
      moduleKey="sales"
      category={resolved.category}
      slug={resolved.slug}
    />
  );
}
