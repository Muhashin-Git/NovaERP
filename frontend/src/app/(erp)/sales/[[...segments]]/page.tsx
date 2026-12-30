import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { resolveErpRouteSegments } from "@/modules/shared/registry";

const CommerceModuleView = dynamic(
  () => import("@/modules/shared/CommerceModuleView")
);
const PosWorkspace = dynamic(() => import("@/modules/pos/PosWorkspace"));
const ModuleScreenWorkspace = dynamic(
  () => import("@/modules/shared/ModuleScreenWorkspace")
);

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
