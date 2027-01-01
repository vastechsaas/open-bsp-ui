import { useQuery } from "@tanstack/react-query";
import { useCurrentAgent } from "@/queries/useAgents";
import useBoundStore from "@/stores/useBoundStore";
import { supabase } from "@/supabase/client";

export function useDeveloperAccess() {
  const org = useBoundStore((s) => s.ui.activeOrgId);
  const uid = useBoundStore((s) => s.ui.user?.id);
  const member = useCurrentAgent();
  const owner = Boolean(
    uid &&
      org &&
      member.data?.organization_id === org &&
      member.data.extra?.role === "owner",
  );
  const query = useQuery({
    queryKey: ["developer-access", uid, org],
    enabled: owner,
    staleTime: 30000,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data } = await supabase
        .rpc("developer_api_enabled", { p_organization_id: org! })
        .abortSignal(signal)
        .throwOnError();
      return data === true;
    },
  });
  return {
    org,
    uid,
    allowed: owner && query.isSuccess && query.data,
    loading: member.isLoading || query.isLoading,
    error: member.isError || query.isError,
    retry: () =>
      member.isError ? void member.refetch() : void query.refetch(),
  };
}
