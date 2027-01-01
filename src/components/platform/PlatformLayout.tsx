import { Select } from "antd";
import {
  Building2,
  ArchiveRestore,
  FileSpreadsheet,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UsersRound,
  UserPlus,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
} from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useSignOut } from "@/hooks/useSignOut";
import { useTranslation } from "@/hooks/useTranslation";
import {
  usePlatformOrganizations,
  usePlatformTenantSummary,
} from "@/queries/usePlatformAdmin";
import { queryKeys } from "@/queries/queryKeys";
import useBoundStore from "@/stores/useBoundStore";
import {
  ALL_TENANTS_VALUE,
  getPlatformScopePath,
} from "@/utils/PlatformAdminUtils";
import Spinner from "@/components/Spinner";

type PlatformLayoutProps = {
  children: ReactNode;
};

export default function PlatformLayout({ children }: PlatformLayoutProps) {
  const signOut = useSignOut();
  const { translate: t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useBoundStore((state) => state.ui.user);
  const params = useParams({ strict: false }) as {
    organizationId?: string;
  };
  const organizationId = params.organizationId || null;
  const overviewActive =
    location.pathname === "/platform" || location.pathname === "/platform/";
  const organizationDetailsActive =
    !!organizationId &&
    location.pathname.startsWith(`/platform/${organizationId}`);
  const reportsActive = location.pathname.startsWith("/platform/reports/");
  const wabaHealthActive = location.pathname.includes("/waba-health");
  const automationActive = location.pathname.endsWith("/automation");
  const apiActive = location.pathname.endsWith("/api-management");
  const storageActive =
    location.pathname === "/platform/storage" ||
    location.pathname.endsWith("/storage");
  const lifecycleActive = location.pathname === "/platform/organizations";
  const onboardingActive = location.pathname === "/platform/onboarding";
  const [tenantSearch, setTenantSearch] = useState("");
  const [pendingScope, setPendingScope] = useState<string | null>(null);
  const debouncedTenantSearch = useDebouncedValue(tenantSearch.trim());
  const organizations = usePlatformOrganizations({
    page: 1,
    pageSize: 20,
    search: debouncedTenantSearch || undefined,
  });
  const tenant = usePlatformTenantSummary(organizationId || "");
  const tenantOptions = (organizations.data?.rows || []).map(
    (organization) => ({
      value: organization.organization_id,
      label: organization.organization_name,
    }),
  );

  if (
    organizationId &&
    tenant.data &&
    !tenantOptions.some((option) => option.value === organizationId)
  ) {
    tenantOptions.unshift({
      value: organizationId,
      label: tenant.data.organization_name,
    });
  }

  const scopeName = pendingScope
    ? t("Cargando...")
    : organizationId
      ? tenant.data?.organization_name || t("Tenant seleccionado")
      : t("Todos los tenants");

  useEffect(() => {
    if (!pendingScope) return;

    const pendingOrganizationId =
      pendingScope === ALL_TENANTS_VALUE ? null : pendingScope;

    if (pendingOrganizationId !== organizationId) return;

    const frame = requestAnimationFrame(() => setPendingScope(null));
    return () => cancelAnimationFrame(frame);
  }, [organizationId, pendingScope]);

  const selectTenant = async (value: string) => {
    setPendingScope(value);
    await queryClient.cancelQueries({
      queryKey: queryKeys.platform.tenant(organizationId),
    });

    try {
      if (value === ALL_TENANTS_VALUE) {
        await navigate({
          to: apiActive
            ? "/platform/api-management"
            : storageActive
              ? "/platform/storage"
              : "/platform",
        });
        return;
      }

      await navigate(
        apiActive
          ? {
              to: "/platform/$organizationId/api-management",
              params: { organizationId: value },
            }
          : reportsActive
            ? {
                to: "/platform/reports/$organizationId",
                params: { organizationId: value },
              }
            : wabaHealthActive
              ? {
                  to: "/platform/$organizationId/waba-health",
                  params: { organizationId: value },
                }
              : automationActive
                ? {
                    to: "/platform/$organizationId/automation",
                    params: { organizationId: value },
                  }
                : storageActive
                  ? {
                      to: "/platform/$organizationId/storage",
                      params: { organizationId: value },
                    }
                  : {
                      to: "/platform/$organizationId",
                      params: { organizationId: value },
                    },
      );
    } catch (error) {
      setPendingScope(null);
      throw error;
    }
  };

  return (
    <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="hidden min-h-dvh flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
          <img
            src="/SocialConnectSmall.png"
            alt="Social Connect"
            className="h-9 w-9 rounded-lg object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold">Social Connect</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {t("Administración de plataforma")}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-2 p-3">
          <Link
            to="/platform"
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium ${
              overviewActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            {t("Vista general")}
          </Link>
          <Link
            to="/platform/onboarding"
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium ${
              onboardingActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            }`}
          >
            <UserPlus className="h-5 w-5" />
            {t("Incorporar organización")}
          </Link>
          <Link
            to="/platform/organizations"
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium ${
              lifecycleActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            }`}
          >
            <ArchiveRestore className="h-5 w-5" />
            {t("Organizaciones")}
          </Link>
          {organizationId && (
            <Link
              to="/platform/$organizationId"
              params={{ organizationId }}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium ${
                organizationDetailsActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              }`}
            >
              <Building2 className="h-5 w-5" />
              {t("Detalles de la organización")}
            </Link>
          )}
          {organizationId && (
            <Link
              to="/platform/reports/$organizationId"
              params={{ organizationId }}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium ${
                reportsActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              }`}
            >
              <FileSpreadsheet className="h-5 w-5" />
              {t("Reportes")}
            </Link>
          )}
          <Link
            to="/platform/api-management"
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium ${apiActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
          >
            <KeyRound className="h-5 w-5" />
            {t("API Management")}
          </Link>
          <Link
            to="/platform/storage"
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium ${
              storageActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            }`}
          >
            <HardDrive className="h-5 w-5" />
            {t("Almacenamiento")}
          </Link>
          <Link
            to="/dashboard"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <UsersRound className="h-5 w-5" />
            {t("Abrir espacio de tenant")}
          </Link>
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <p className="truncate px-3 text-[12px] text-muted-foreground">
            {user?.email}
          </p>
          <button
            type="button"
            className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] hover:bg-sidebar-accent"
            onClick={() => {
              void signOut();
            }}
          >
            <LogOut className="h-4 w-4" />
            {t("Cerrar sesión")}
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
          <div className="flex min-h-16 flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-6">
            <div className="flex items-center gap-3 lg:hidden">
              <img
                src="/SocialConnectSmall.png"
                alt="Social Connect"
                className="h-8 w-8 rounded-lg"
              />
              <span className="font-semibold">
                {t("Administración de plataforma")}
              </span>
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
              <Select
                showSearch
                filterOption={false}
                value={organizationId || ALL_TENANTS_VALUE}
                loading={organizations.isFetching}
                onSearch={setTenantSearch}
                onChange={(value) => void selectTenant(value)}
                className="w-full max-w-[440px]"
                options={[
                  {
                    value: ALL_TENANTS_VALUE,
                    label: t("Todos los tenants"),
                  },
                  ...tenantOptions,
                ]}
                notFoundContent={
                  organizations.isFetching
                    ? t("Cargando...")
                    : t("No se encontraron tenants")
                }
                placeholder={t("Buscar un tenant")}
              />
            </div>
            <Link
              to="/dashboard"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-[12px] font-medium hover:bg-muted lg:hidden"
            >
              {t("Espacio de tenant")}
            </Link>
          </div>
          <div className="flex items-center gap-2 border-t border-primary/20 bg-primary/10 px-4 py-2 text-[12px] text-primary sm:px-6">
            <ShieldCheck className="h-4 w-4" />
            <span className="font-medium">{t("Modo plataforma")}</span>
            <span aria-hidden="true">&mdash;</span>
            <span className="truncate">
              {t("Viendo")}: {scopeName}
            </span>
          </div>
        </header>

        <main
          key={getPlatformScopePath(organizationId)}
          className="min-h-[calc(100dvh-104px)] bg-background text-foreground"
        >
          {pendingScope ? (
            <div className="flex min-h-[520px] items-center justify-center">
              <Spinner size={30} className="text-primary" />
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
