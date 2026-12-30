import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { resolveErpRouteSegments } from "@/modules/shared/registry";

const AllSetupWorkspace = dynamic(
  () => import("@/modules/material-management/all-setup/AllSetupWorkspace")
);
const StoreSetupWorkspace = dynamic(
  () => import("@/modules/material-management/store-setup/StoreSetupWorkspace")
);
const ModuleOverviewPage = dynamic(
  () => import("@/modules/shared/ModuleOverviewPage")
);
const ModuleScreenWorkspace = dynamic(
  () => import("@/modules/shared/ModuleScreenWorkspace")
);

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

  if (resolved.category === "setup" && resolved.slug === "all-setup") {
    return <AllSetupWorkspace />;
  }

  if (resolved.category === "setup" && resolved.slug === "store-setup") {
    return <StoreSetupWorkspace />;
  }

  return (
    <ModuleScreenWorkspace
      moduleKey="material-management"
      category={resolved.category}
      slug={resolved.slug}
    />
  );
}
