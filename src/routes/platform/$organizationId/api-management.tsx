import { createFileRoute } from "@tanstack/react-router";
import PlatformApiManagement from "@/components/platform/PlatformApiManagement";
export const Route = createFileRoute(
  "/platform/$organizationId/api-management",
)({ component: Scoped });
function Scoped() {
  const { organizationId } = Route.useParams();
  return (
    <PlatformApiManagement
      key={organizationId}
      organizationId={organizationId}
    />
  );
}
