import { notFound } from "next/navigation";
import ModuleOverviewPage from "@/modules/shared/ModuleOverviewPage";
import ModuleScreenWorkspace from "@/modules/shared/ModuleScreenWorkspace";
import { resolveErpRouteSegments } from "@/modules/shared/registry";

export default async function MaterialManagementRoutePage({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments } = await params;
  const resolved = resolveErpRouteSegments("material-management", segments);
  if (!resolved) notFound();

  if (resolved.type === "overview") {
    return <ModuleOverviewPage moduleKey="material-management" />;
  }

  return (
    <ModuleScreenWorkspace
      moduleKey="material-management"
      category={resolved.category}
      slug={resolved.slug}
    />
  );
}
