import Integrations from "@/components/TemplateIntegrations";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Input, InputNumber, Modal, Switch, Alert, Select } from "antd";
import { supabase, type Database } from "@/supabase/client";
import DataTablePagination from "@/components/DataTablePagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useTranslation } from "@/hooks/useTranslation";
import useBoundStore from "@/stores/useBoundStore";

type Row =
  Database["public"]["Functions"]["list_platform_api_page"]["Returns"][number];
type Edit = { row: Row; action: "settings" | "top_up" };
const zones = Array.from(
  new Set(["UTC", ...(Intl.supportedValuesOf?.("timeZone") ?? [])]),
).map((value) => ({ value, label: value }));

export default function PlatformApiManagement({
  organizationId,
}: {
  organizationId?: string;
}) {
  const { translate: t } = useTranslation();
  const userId = useBoundStore((s) => s.ui.user?.id);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search.trim());
  const [edit, setEdit] = useState<Edit | null>(null);
  const query = useQuery({
    queryKey: ["platform-api", userId, organizationId, page, size, term],
    queryFn: async () => {
      const { data } = await supabase
        .rpc("list_platform_api_page", {
          p_page: page,
          p_page_size: size,
          p_search: term || undefined,
          p_organization_id: organizationId,
        })
        .throwOnError();
      return data;
    },
    retry: false,
  });
  const rows = query.data ?? [];
  return (
    <section className="space-y-5 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("API Management")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Template API only. Chat Center, campaigns and chatbots are unaffected.",
            )}
          </p>
        </div>
        {!organizationId && (
          <div className="w-full sm:w-72">
            <Input
              allowClear
              aria-label={t("Search organizations")}
              placeholder={t("Search organizations")}
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
        )}
      </header>
      {query.isError ? (
        <Alert
          type="error"
          message={t("Unable to load API access.")}
          action={
            <Button onClick={() => void query.refetch()}>{t("Retry")}</Button>
          }
        />
      ) : query.isPending ? (
        <p role="status">{t("Cargando...")}</p>
      ) : (
        <>
          {!rows.length && <p>{t("No active organizations found.")}</p>}
          {rows.map((row) => (
            <article
              key={row.organization_id}
              className="grid gap-4 rounded-xl border bg-card p-4 lg:grid-cols-[minmax(0,1.5fr)_1fr_1fr_auto] lg:items-center"
            >
              <div>
                <h2 className="break-words font-semibold">
                  {row.organization_name}
                </h2>
                <span
                  className={
                    row.enabled ? "text-emerald-600" : "text-muted-foreground"
                  }
                >
                  {row.enabled ? t("Enabled") : t("Disabled")}
                </span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {row.accounting_timezone}
                </span>
              </div>
              <div className="text-sm tabular-nums">
                {t("Today")}: {row.daily_used} / {row.daily_cap}
                <br />
                {t("This month")}: {row.monthly_used} / {row.monthly_cap}
              </div>
              <div className="text-sm tabular-nums">
                {t("Available credits")}: {row.available_credits}
                <br />
                {t("Reserved")}: {row.reserved_credits}
              </div>
              <div className="flex flex-wrap gap-2">
                <Integrations org={row.organization_id} />
                <Button onClick={() => setEdit({ row, action: "settings" })}>
                  {t("Access & limits")}
                </Button>
                <Button onClick={() => setEdit({ row, action: "top_up" })}>
                  {t("Top up")}
                </Button>
              </div>
            </article>
          ))}
          {!organizationId && (
            <DataTablePagination
              page={page}
              pageSize={size}
              total={rows[0]?.total_count ?? 0}
              onPageChange={setPage}
              onPageSizeChange={(n) => {
                setSize(n);
                setPage(1);
              }}
            />
          )}
        </>
      )}
      {edit && <Editor {...edit} close={() => setEdit(null)} />}
    </section>
  );
}
function Editor({ row, action, close }: Edit & { close: () => void }) {
  const { translate: t } = useTranslation();
  const cache = useQueryClient();
  const [enabled, setEnabled] = useState(row.enabled);
  const [daily, setDaily] = useState<number | null>(row.daily_cap);
  const [monthly, setMonthly] = useState<number | null>(row.monthly_cap);
  const [zone, setZone] = useState(row.accounting_timezone);
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [review, setReview] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  const top = action === "top_up";
  const invalid =
    !reason.trim() ||
    (top ? !amount || amount < 1 : daily === null || monthly === null);
  const change = useMutation({
    retry: false,
    mutationFn: async () => {
      await supabase
        .rpc("platform_api_change", {
          p_organization_id: row.organization_id,
          p_request_id: id,
          p_action: action,
          p_reason: reason.trim(),
          ...(top
            ? { p_amount: amount! }
            : {
                p_enabled: enabled,
                p_daily: daily!,
                p_monthly: monthly!,
                p_timezone: zone,
                p_revision: row.revision ?? undefined,
              }),
        })
        .throwOnError();
    },
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: ["platform-api"] });
    },
    onSuccess: close,
  });
  const submitting = change.isPending;
  return (
    <Modal
      open
      title={top ? t("Top up") : t("Access & limits")}
      onCancel={() => {
        if (!submitting) close();
      }}
      maskClosable={false}
      closable={!submitting}
      cancelButtonProps={{ disabled: submitting }}
      okText={review ? t("Confirm") : t("Review")}
      confirmLoading={submitting}
      okButtonProps={{ disabled: invalid }}
      onOk={() => {
        if (!submitting && !invalid) {
          if (review) change.mutate();
          else setReview(true);
        }
      }}
    >
      <div className="space-y-4 py-3">
        <div>
          <strong>{row.organization_name}</strong>
          <div className="break-all text-xs text-muted-foreground">
            {row.organization_id}
          </div>
        </div>
        {top ? (
          <>
            <p>
              {t("Available credits")}: {row.available_credits}
            </p>
            <label className="block">
              {t("Credits to add")}{" "}
              <InputNumber<number>
                disabled={review}
                value={amount}
                min={1}
                max={2147483647}
                precision={0}
                onChange={setAmount}
              />
            </label>
            {review && (
              <strong>
                {t("Top up")}: +{amount}
              </strong>
            )}
          </>
        ) : (
          <>
            <div className="flex justify-between">
              {t("API access")}
              <Switch
                aria-label={t("API access")}
                checked={enabled}
                disabled={review}
                onChange={setEnabled}
              />
            </div>
            <label className="flex justify-between">
              {t("Daily cap")}
              <InputNumber<number>
                disabled={review}
                min={0}
                max={2147483647}
                precision={0}
                value={daily}
                onChange={setDaily}
              />
            </label>
            <label className="flex justify-between">
              {t("Monthly cap")}
              <InputNumber<number>
                disabled={review}
                min={0}
                max={2147483647}
                precision={0}
                value={monthly}
                onChange={setMonthly}
              />
            </label>
            <Select
              className="w-full"
              showSearch
              aria-label={t("Accounting timezone")}
              disabled={review}
              value={zone}
              options={zones}
              onChange={setZone}
            />
            {(!enabled || !daily || !monthly) && (
              <Alert
                type="warning"
                message={
                  !enabled
                    ? t(
                        "Pending jobs will be held. Re-enabling does not resume them.",
                      )
                    : t("A zero limit blocks new messages.")
                }
              />
            )}
          </>
        )}
        <label className="block">
          {t("Reason")}
          <Input.TextArea
            maxLength={300}
            value={reason}
            disabled={review}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {change.isError ? (
          <Alert
            type="error"
            message={
              change.error.message === "stale_settings"
                ? t("Settings changed. Close and reopen to refresh.")
                : t("Not confirmed. Retry here with the same request ID.")
            }
          />
        ) : (
          review && (
            <Button disabled={submitting} onClick={() => setReview(false)}>
              {t("Edit")}
            </Button>
          )
        )}
      </div>
    </Modal>
  );
}
