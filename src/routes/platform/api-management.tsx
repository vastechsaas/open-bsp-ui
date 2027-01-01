import { createFileRoute } from "@tanstack/react-router";
import PlatformApiManagement from "@/components/platform/PlatformApiManagement";
export const Route = createFileRoute("/platform/api-management")({
  component: PlatformApiManagement,
});
