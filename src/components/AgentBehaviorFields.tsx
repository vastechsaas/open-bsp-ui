import type { FieldValues, Path, UseFormRegister } from "react-hook-form";
import { useTranslation } from "@/hooks/useTranslation";

export default function AgentBehaviorFields<T extends FieldValues>({
  register,
}: {
  register: UseFormRegister<T>;
}) {
  const { translate: t } = useTranslation();
  return (
    <>
      <label>
        <div className="label">{t("Demora de respuesta (segundos)")}</div>
        <input
          type="number"
          className="text"
          min={0}
          max={30}
          {...register("extra.response_delay_seconds" as Path<T>, {
            min: 0,
            max: 30,
            setValueAs: (value: string) =>
              value === "" ? undefined : Number(value),
          })}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        {t(
          "Sin definir, se usa la demora de la organización. Máximo: 30 segundos.",
        )}
      </p>
      <label>
        <div className="label">{t("Mensaje de bienvenida")}</div>
        <textarea
          className="text"
          rows={3}
          maxLength={4096}
          {...register("extra.welcome_message" as Path<T>, {
            setValueAs: (value: string) => (value?.trim() ? value : undefined),
          })}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        {t(
          "La configuración existente de la organización se conserva si no defines una bienvenida para este agente.",
        )}
      </p>
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          {...register("extra.multi_message_response" as Path<T>)}
        />
        <span>{t("Permitir respuestas en varios mensajes")}</span>
      </label>
    </>
  );
}
