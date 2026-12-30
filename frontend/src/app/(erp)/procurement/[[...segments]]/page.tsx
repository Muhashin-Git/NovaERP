import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { resolveErpRouteSegments } from "@/modules/shared/registry";

const ModuleOverviewPage = dynamic(
  () => import("@/modules/shared/ModuleOverviewPage")
);
const ModuleScreenWorkspace = dynamic(
  () => import("@/modules/shared/ModuleScreenWorkspace")
);
const InvoiceOcrMatchWorkspace = dynamic(
  () => import("@/modules/ai-copilot/InvoiceOcrMatchWorkspace")
);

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

  if (resolved.category === "transaction" && resolved.slug === "invoice-entry") {
    return <InvoiceOcrMatchWorkspace />;
  }

  return (
    <ModuleScreenWorkspace
      moduleKey="procurement"
      category={resolved.category}
      slug={resolved.slug}
    />
  );
}
