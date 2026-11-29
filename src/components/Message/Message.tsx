import {
  type MessageRow,
  type OutgoingStatus,
  type PrivateNotePart,
  type ToolInfo,
} from "@/supabase/client";
import AudioMessage from "./AudioMessage";
import DocumentMessage from "./DocumentMessage";
import ImageMessage from "./ImageMessage";
import VideoMessage from "./VideoMessage";
import AttachmentRecoveryNotice from "./AttachmentRecoveryNotice";
import { attachmentRecovery } from "@/utils/AttachmentRecovery";
import { mediaCategory } from "./media";
import StatusIcon from "./StatusIcon";
import dayjs from "dayjs";
import { renderChatMarkdown } from "@/utils/ChatMarkdown";
import { type FormEventHandler, type PropsWithChildren, useState } from "react";
import { prettyPrintJson } from "pretty-print-json";
import { useTranslation } from "@/hooks/useTranslation";
import AvatarComponent from "@/components/Avatar";
import { useMessageSender } from "@/queries/useAgents";
import { messageSenderLabel } from "@/utils/ReadRecoveryUtils";
import { AVATAR_BG_COLORS, AVATAR_TEXT_COLORS } from "@/utils/colors";
import type { Json } from "@/supabase/db_types";
import { ExternalLink, MessageCircleReply, Phone } from "lucide-react";
import { normalizeStructuredMessage } from "@/utils/MessageDisplayUtils";
import { isPrivateNote } from "@/utils/PrivateNoteUtils";
import { StructuredMessageRenderer } from "./interactive/StructuredMessageRenderer";
import { useTikTokReply } from "@/stores/useTikTokReply";
import useBoundStore from "@/stores/useBoundStore";

export type MessageActionButton = {
  text: string;
  type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER";
};

export function Markdown({
  content,
  direction,
  onInput,
  withoutEndingSpace,
}: {
  content: string;
  direction: MessageRow["direction"];
  onInput?: FormEventHandler<HTMLDivElement>;
  withoutEndingSpace?: boolean;
}) {
  // Hack to induce some space to not to overwrite the timestamp.
  if (!withoutEndingSpace) {
    content += "&emsp;&emsp;&emsp;";

    if (direction === "outgoing") {
      content += "&emsp;";
    }
  }

  const renderedHTML = renderChatMarkdown(content);

  return (
    <div
      className="markdown"
      dangerouslySetInnerHTML={{ __html: renderedHTML }}
      onInput={onInput}
    />
  );
}

export function TextMessage({
  header,
  body,
  footer,
  buttons,
  timestamp,
  status,
  onInput,
  direction,
  type,
  fixedWidth,
}: {
  header?: string;
  body: string | Json;
  footer?: string;
  buttons?: Array<string | MessageActionButton>;
  timestamp?: string;
  status?: OutgoingStatus;
  onInput?: FormEventHandler<HTMLDivElement>;
  direction: MessageRow["direction"];
  type?: "markdown" | "json";
  fixedWidth?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { translate: t } = useTranslation();
  const MAX_LENGTH = 500;

  // Calculate if content is "too long"
  const isTooLong =
    type === "json"
      ? JSON.stringify(body).length > MAX_LENGTH
      : (body as string).length > MAX_LENGTH;

  return (
    <>
      <div className="relative">
        {/* Content */}
        <div
          className={
            "pl-[6px] pt-[6px] pb-[5px] pr-[4px]" +
            (fixedWidth ? " w-[320px]" : "")
          }
        >
          {/* Header */}
          {header && (
            <div
              className="text-[15px] mb-3 font-semibold"
              dangerouslySetInnerHTML={{ __html: header }}
              onInput={onInput}
            />
          )}

          {/* Body */}
          {type === "json" ? (
            <>
              <div
                className={
                  "scrollbar-hide overflow-x-auto " +
                  (isTooLong && !expanded
                    ? "max-h-[150px] overflow-y-hidden"
                    : "")
                }
              >
                <pre
                  dangerouslySetInnerHTML={{
                    __html: prettyPrintJson.toHtml(body as Json, {
                      indent: 2,
                    }),
                  }}
                />
              </div>

              {/* This invisible inline element does not play well with Markdown block elements. */}
              {!!footer && (
                <span className="text-[11px] mx-[4px] invisible">
                  {dayjs(timestamp).format("HH:mm")}
                  {direction === "outgoing" && (
                    <span className="px-[8px] ml-[3px]"></span>
                  )}
                </span>
              )}
            </>
          ) : (
            <div
              className={
                "scrollbar-hide overflow-x-auto " +
                (isTooLong && !expanded
                  ? "max-h-[150px] overflow-y-hidden"
                  : "")
              }
            >
              <Markdown
                content={body as string}
                direction={direction}
                onInput={onInput}
                withoutEndingSpace={!!footer}
              />
            </div>
          )}

          {isTooLong && (
            <div
              className="text-primary cursor-pointer mt-1"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? t("message.show_less") : t("message.show_more")}
            </div>
          )}

          {/* Footer */}
          {footer && (
            <div className="text-[13px] text-muted-foreground mt-1">
              {footer}
              <span className="text-[11px] mx-[4px] invisible">
                {dayjs(timestamp).format("HH:mm")}
                {direction === "outgoing" && !!status && (
                  <span className="px-[8px] ml-[3px]"></span>
                )}
              </span>
            </div>
          )}
        </div>

        {/* Timestamp */}
        <div className="text-[11px] text-muted-foreground absolute bottom-[0px] right-[7px] flex items-center">
          {dayjs(timestamp).format("HH:mm")}
          {direction === "outgoing" && !!status && <StatusIcon {...status} />}
        </div>
      </div>

      {/* Actions */}
      {buttons?.map((button, idx) => {
        const action =
          typeof button === "string"
            ? { text: button, type: "QUICK_REPLY" as const }
            : button;
        return (
          <div
            key={idx}
            className="flex items-center justify-center gap-[7px] border-t border-border py-3 text-center text-primary"
          >
            {action.type === "URL" ? (
              <ExternalLink className="h-[14px] w-[14px]" />
            ) : action.type === "PHONE_NUMBER" ? (
              <Phone className="h-[14px] w-[14px]" />
            ) : (
              <MessageCircleReply className="h-[14px] w-[14px]" />
            )}
            {action.text}
          </div>
        );
      })}
    </>
  );
}

function Avatar({
  agentId,
  color,
  display,
}: {
  agentId: string;
  color: string;
  display: "name" | "picture-left" | "picture-right";
}) {
  const { data: agent } = useMessageSender(agentId);
  const { translate: t } = useTranslation();
  const label = messageSenderLabel(agent, t("Agente"));

  if (display === "picture-left" || display === "picture-right") {
    return (
      <AvatarComponent
        src={agent?.picture}
        fallback={label.charAt(0)}
        size={28}
        className={
          `${
            (color && AVATAR_BG_COLORS[color]) || ""
          } absolute text-foreground border border-border -top-[0.25px]` +
          (display === "picture-left" ? " -left-[38px]" : " -right-[38px]")
        }
      />
    );
  }

  if (display === "name") {
    return (
      <div
        className={`text-[12.8px] p-[6px] pb-0 ${
          (color && AVATAR_TEXT_COLORS[color]) || ""
        }`}
      >
        {label}
      </div>
    );
  }
}

// Shared in/out message classes. I could not find a better way to do it. - cabra 15/05/2024
const msgRowClasses = "lg:px-[63px] px-[24px] flex";
const avatarMsgRowClasses = "lg:px-[calc(63px+38px)] px-[calc(24px+33px)] flex";
const refinedRowClasses = "lg:px-[32px] px-[20px] flex";
const refinedAvatarRowClasses =
  "lg:px-[calc(32px+38px)] px-[calc(20px+33px)] flex";

const msgBubbleClasses =
  "relative rounded-lg shadow break-words text-[14.2px] leading-[19px] p-[3px]";
const refinedBubbleClasses =
  "relative rounded-xl border border-border/30 shadow-sm break-words text-[14px] leading-[21px] p-[5px]";

const textMsgMaxWidth = " max-w-[90%] lg:max-w-[65%]";
const refinedTextMaxWidth = " max-w-[90%] lg:max-w-[78%]";

const msgTailClasses = "w-[8px] h-[13px] absolute top-0";

export function InMessage({
  text,
  refined,
  first,
  last,
  avatar,
  children,
}: PropsWithChildren<UIMessage>) {
  return (
    <div
      className={
        (refined
          ? avatar
            ? refinedAvatarRowClasses
            : refinedRowClasses
          : avatar
            ? avatarMsgRowClasses
            : msgRowClasses) +
        " justify-start" +
        (last ? " mb-[12px]" : " mb-[2px]")
      }
    >
      <div
        className={
          // max-w-65% applies to text only but could not find a way to abstract it
          (refined ? refinedBubbleClasses : msgBubbleClasses) +
          " bg-incoming-chat-bubble text-foreground" +
          (first ? " rounded-tl-none" : "") +
          (text ? (refined ? refinedTextMaxWidth : textMsgMaxWidth) : "")
        }
      >
        {first && (
          <>
            {avatar && <Avatar {...avatar} display="picture-left" />}
            <svg
              className={
                msgTailClasses + " text-incoming-chat-bubble -left-[8px]"
              }
            >
              <use href="/icons.svg#tail-in" />
            </svg>
          </>
        )}
        {avatar && first && <Avatar {...avatar} display="name" />}
        {children}
      </div>
    </div>
  );
}

export function OutMessage({
  text,
  refined,
  first,
  last,
  children,
  avatar,
  internal,
  privateNote,
}: PropsWithChildren<UIMessage>) {
  return (
    <div
      className={
        (refined
          ? avatar
            ? refinedAvatarRowClasses
            : refinedRowClasses
          : avatar
            ? avatarMsgRowClasses
            : msgRowClasses) +
        " justify-end" +
        (last ? " mb-[12px]" : " mb-[2px]")
      }
    >
      <div
        className={
          // max-w-65% applies to text only but could not find a way to abstract it
          (refined ? refinedBubbleClasses : msgBubbleClasses) +
          " text-foreground" +
          (first ? " rounded-tr-none" : "") +
          (text ? (refined ? refinedTextMaxWidth : textMsgMaxWidth) : "") +
          (privateNote
            ? " border border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-50"
            : internal
              ? " bg-incoming-chat-bubble"
              : " bg-outgoing-chat-bubble")
        }
      >
        {first && (
          <>
            {!!avatar && <Avatar {...avatar} display="picture-right" />}
            {!privateNote && (
              <svg
                className={
                  msgTailClasses +
                  " -right-[8px]" +
                  (internal
                    ? " text-incoming-chat-bubble"
                    : " text-outgoing-chat-bubble")
                }
              >
                <use href="/icons.svg#tail-out" />
              </svg>
            )}
          </>
        )}
        {!!avatar && first && <Avatar {...avatar} display="name" />}
        {children}
      </div>
    </div>
  );
}

type UIMessage = {
  text?: boolean;
  refined?: boolean;
  first?: boolean;
  last?: boolean;
  orgName?: string;
  convName?: string;
  avatar?: { agentId: string; color: string };
  internal?: boolean;
  privateNote?: boolean;
  authorName?: string;
  transferTargetName?: string;
};

export default function Message(props: UIMessage & { message: MessageRow }) {
  const { translate: t } = useTranslation();
  let content;
  let text = false;
  let fixedWidth = false;
  const privateNote = isPrivateNote(props.message);
  const privateNoteContent = privateNote
    ? (props.message.content as PrivateNotePart)
    : undefined;
  const transfer = privateNoteContent?.transfer;
  const routingTransfer = privateNoteContent?.routing_transfer;
  const assignmentEvent =
    props.message.content.type === "text" &&
    props.message.content.kind === "assignment_event";

  const structuredDisplay =
    props.message.content.type === "data"
      ? normalizeStructuredMessage(props.message.content)
      : null;

  let headerText: string | undefined = undefined;

  if ("tool" in props.message.content && props.message.content.tool) {
    const toolInfo = (props.message.content.tool as ToolInfo["tool"])!;

    const toolName = [
      "label" in toolInfo && toolInfo.label,
      "name" in toolInfo && toolInfo.name,
    ]
      .filter(Boolean)
      .join("__");

    if (toolInfo.event === "use") {
      headerText = `${t("Uso")}: ${toolName}`;
    } else if (toolInfo.event === "result") {
      headerText = `${t("Resultado")}: ${toolName}`;
    }

    fixedWidth = true;
  }

  if (props.message.content.type === "text") {
    content = (
      <>
        {assignmentEvent && (
          <div className="px-[6px] pt-[5px] text-[12px] font-semibold text-primary">
            {t("Asignación automática")}
          </div>
        )}
        {privateNote && (
          <div className="px-[6px] pt-[5px] text-[12px] font-semibold text-amber-800 dark:text-amber-200">
            {routingTransfer ? (
              <>
                {props.authorName || t("Agente")}{" "}
                {t("transfirió esta conversación de")}{" "}
                {routingTransfer.from_queue_name || t("Sin cola")}{" "}
                {t("a la cola")} {routingTransfer.to_queue_name}
              </>
            ) : transfer ? (
              <>
                {props.authorName || t("Agente")}{" "}
                {t("transfiri\u00f3 esta conversaci\u00f3n a")}{" "}
                {props.transferTargetName || t("Agente")}
              </>
            ) : (
              <>
                {props.authorName || t("Agente")} · {t("Nota privada")}
              </>
            )}
          </div>
        )}
        <TextMessage
          header={headerText}
          body={props.message.content.text}
          type="markdown"
          direction={props.message.direction}
          timestamp={props.message.timestamp}
          status={
            props.message.direction === "outgoing"
              ? props.message.status
              : undefined
          }
          fixedWidth={fixedWidth}
        />
        {props.message.service === "tiktok" &&
          "tiktok_comment" in props.message.content &&
          props.message.content.tiktok_comment && (
            <div className="px-2 pb-2 text-xs text-muted-foreground">
              <span>{t("Comentario público de TikTok")}</span>
              {props.message.direction === "incoming" &&
                props.message.external_id && (
                  <button
                    className="ml-3 text-primary underline"
                    type="button"
                    onClick={() => {
                      const ui = useBoundStore.getState().ui;
                      if (ui.activeOrgId && ui.user?.id)
                        useTikTokReply.getState().setTarget({
                          organizationId: ui.activeOrgId,
                          userId: ui.user.id,
                          conversationId: props.message.conversation_id,
                          externalId: props.message.external_id!,
                        });
                    }}
                  >
                    {t("Responder públicamente")}
                  </button>
                )}
            </div>
          )}
      </>
    );
    text = true;
  } else if (structuredDisplay) {
    content = (
      <StructuredMessageRenderer
        display={structuredDisplay}
        agentHeader={headerText}
        direction={props.message.direction}
        timestamp={props.message.timestamp}
        status={
          props.message.direction === "outgoing"
            ? props.message.status
            : undefined
        }
        fixedWidth={fixedWidth}
      />
    );
    text = true;
  } else if (props.message.content.type === "file") {
    // Resolve the renderer by kind first, falling back to MIME (see
    // mediaCategory). This keeps the Instagram "native" kinds — a shared reel
    // (ig_reel/reel) is a video, a post/story is decided by MIME — rendering
    // correctly even when the stored MIME is wrong.
    const category = mediaCategory(
      props.message.content.kind,
      props.message.content.file.mime_type || "",
    );

    const recovery = attachmentRecovery(props.message);
    if (recovery) {
      content = (
        <div className="min-w-0 space-y-2">
          <AttachmentRecoveryNotice
            key={props.message.id}
            message={props.message}
            recovery={recovery}
          />
          {props.message.content.text && (
            <Markdown
              content={props.message.content.text}
              direction={props.message.direction}
            />
          )}
        </div>
      );
    } else if (category === "audio") {
      content = (
        <AudioMessage
          {...{
            message: props.message,
            orgName: props.orgName || "",
            convName: props.convName || "",
          }}
        />
      );
    } else if (category === "video") {
      content = <VideoMessage {...props.message} />;
    } else if (category === "image") {
      content = <ImageMessage {...props.message} />;
    } else {
      content = <DocumentMessage {...props.message} />;
    }
  }

  return (
    <>
      {props.message.direction === "incoming" && (
        <InMessage {...{ ...props, text, fixedWidth }}>{content}</InMessage>
      )}
      {(props.message.direction === "outgoing" ||
        props.message.direction === "internal") && (
        <OutMessage
          {...{
            ...props,
            text,
            internal: props.message.direction === "internal",
            privateNote,
            fixedWidth,
          }}
        >
          {props.refined &&
            props.first &&
            !privateNote &&
            props.authorName &&
            !props.avatar && (
              <div className="px-2 pt-1 text-[11px] font-medium text-muted-foreground">
                {props.authorName}
              </div>
            )}
          {content}
        </OutMessage>
      )}
    </>
  );
}
