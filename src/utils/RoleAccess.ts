import type { Database } from "../supabase/db_types";

export type OrganizationRole = Database["public"]["Enums"]["role"];

export type NavigationAccess =
  | "dashboard"
  | "conversations"
  | "quickReplies"
  | "contacts"
  | "agents"
  | "campaigns"
  | "chatbots"
  | "templates"
  | "teamMembers"
  | "integrations"
  | "stats"
  | "whatsappManager"
  | "settings";

const allNavigationAccess: readonly NavigationAccess[] = [
  "dashboard",
  "conversations",
  "quickReplies",
  "contacts",
  "agents",
  "campaigns",
  "chatbots",
  "templates",
  "teamMembers",
  "integrations",
  "stats",
  "whatsappManager",
  "settings",
];

export const roleAccess: Record<OrganizationRole, readonly NavigationAccess[]> =
  {
    owner: allNavigationAccess,
    admin: allNavigationAccess,
    member: allNavigationAccess.filter((access) => access !== "quickReplies"),
    supervisor: [
      "dashboard",
      "conversations",
      "quickReplies",
      "contacts",
      "teamMembers",
      "settings",
    ],
    agent: ["conversations", "quickReplies", "contacts", "settings"],
  };

const pathAccess: readonly [string, NavigationAccess][] = [
  ["/dashboard", "dashboard"],
  ["/conversations", "conversations"],
  ["/quick-replies", "quickReplies"],
  ["/contacts", "contacts"],
  ["/agents", "agents"],
  ["/campaigns", "campaigns"],
  ["/chatbots", "chatbots"],
  ["/templates", "templates"],
  ["/team-members", "teamMembers"],
  ["/integrations", "integrations"],
  ["/stats", "stats"],
  ["/whatsapp-manager", "whatsappManager"],
  ["/settings", "settings"],
];

export function canAccessNavigation(
  role: OrganizationRole | null | undefined,
  access: NavigationAccess,
) {
  return role ? roleAccess[role].includes(access) : false;
}

export function canAccessPath(
  role: OrganizationRole | null | undefined,
  pathname: string,
) {
  if (!role) return false;
  if (pathname === "/developer-api" || pathname.startsWith("/developer-api/"))
    return role === "owner";
  if (pathname === "/knowledge" || pathname.startsWith("/knowledge/")) {
    return role === "owner" || role === "admin";
  }
  if (pathname.startsWith("/settings/appearance")) {
    return role === "owner" || role === "admin" || role === "supervisor";
  }
  if (role === "agent" && pathname.startsWith("/settings")) {
    return (
      pathname === "/settings" ||
      pathname.startsWith("/settings/media-management")
    );
  }
  // Supervisors manage operational organization settings.
  if (role === "supervisor" && pathname.startsWith("/settings")) {
    return (
      pathname === "/settings" ||
      pathname.startsWith("/settings/routing-queues") ||
      pathname.startsWith("/settings/automation") ||
      pathname.startsWith("/settings/appearance") ||
      pathname.startsWith("/settings/media-management")
    );
  }
  const route = pathAccess.find(
    ([path]) => pathname === path || pathname.startsWith(`${path}/`),
  );
  return route ? canAccessNavigation(role, route[1]) : true;
}

export function getDefaultPathForRole(
  role: OrganizationRole | null | undefined,
) {
  return role === "agent" ? "/conversations" : "/dashboard";
}
