import { notFound } from "next/navigation";
import ModuleOverviewPage from "@/modules/shared/ModuleOverviewPage";
import ModuleScreenWorkspace from "@/modules/shared/ModuleScreenWorkspace";
import { resolveErpRouteSegments } from "@/modules/shared/registry";

export default async function ProcurementRoutePage({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments } = await params;
  const resolved = resolveErpRouteSegments("procurement", segments);
  if (!resolved) notFound();

  if (resolved.type === "overview") {
    return <ModuleOverviewPage moduleKey="procurement" />;
  }

  return (
    <ModuleScreenWorkspace
      moduleKey="procurement"
      category={resolved.category}
      slug={resolved.slug}
    />
  );
}
