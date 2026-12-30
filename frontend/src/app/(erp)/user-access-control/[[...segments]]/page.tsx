import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { resolveErpRouteSegments } from "@/modules/shared/registry";

const SecurityCommandCenter = dynamic(() =>
  import("@/modules/user-access-control/components/SecurityCommandCenter").then(
    (m) => m.SecurityCommandCenter
  )
);
const UserAccessControlScreen = dynamic(
  () => import("@/modules/user-access-control/UserAccessControlScreen")
);

export default async function UserAccessControlRoutePage({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments } = await params;
  const resolved = resolveErpRouteSegments("user-access-control", segments);
  if (!resolved) notFound();

  if (resolved.type === "overview") {
    return <SecurityCommandCenter />;
  }

  return (
    <UserAccessControlScreen
      category={resolved.category}
      slug={resolved.slug}
    />
  );
}
