import {
  useCallback,
  useEffect,
  useMemo,
  type Dispatch,
  type SetStateAction,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import {
  createFileRoute,
  useBlocker,
  useNavigate,
} from "@tanstack/react-router";
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type NodeTypes,
  type XYPosition,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ArrowLeft,
  Braces,
  Boxes,
  CircleStop,
  FileClock,
  FlaskConical,
  GitBranch,
  Info,
  List,
  MessageSquareText,
  MousePointerClick,
  MousePointer2,
  PanelLeft,
  PanelRight,
  Play,
  RefreshCw,
  Rocket,
  RadioTower,
  Save,
  ShieldCheck,
  Copy,
  GripVertical,
  LockKeyhole,
  Plus,
  TextCursorInput,
  Trash2,
  UserRoundCheck,
  Webhook,
  X,
} from "lucide-react";
import { ChatbotFlowDeploymentDialog } from "@/components/chatbots/ChatbotFlowDeployment";
import { ChatbotFlowSimulator } from "@/components/chatbots/ChatbotFlowSimulator";
import {
  PublishChatbotDialog,
  ValidationResultsDialog,
  VersionHistoryPanel,
  VersionPreviewDialog,
} from "@/components/chatbots/ChatbotFlowPublication";
import ChatbotFlowNode from "@/components/chatbots/ChatbotFlowNode";
import ChatbotServingStatus from "@/components/chatbots/ChatbotServingStatus";
import { useChatbotServing } from "@/queries/useChatbotServing";
import { getChatbotServingStates } from "@/utils/ChatbotServingUtils";
import { ChatbotResponseMappings } from "@/components/chatbots/ChatbotResponseMappings";
import { ChatbotApiRequestFields } from "@/components/chatbots/ChatbotApiRequestFields";
import { ChatbotApiRoutes } from "@/components/chatbots/ChatbotApiRoutes";
import {
  ChatbotValidationField,
  ChatbotValidationFields,
  ChatbotValidationMessages,
} from "@/components/chatbots/ChatbotValidationField";
import {
  readApiRequestFields,
  buildApiCredentialHeaders,
  updateApiOutcomeRoute,
  type CredentialKind,
} from "@/utils/ChatbotApiEditor";
import Spinner from "@/components/Spinner";
import { useTranslation } from "@/hooks/useTranslation";
import { useChatbotPermissions } from "@/queries/useModulePermissions";
import { type RoutingQueueOption } from "@/queries/useRoutingQueues";
import {
  type ChatbotFlowEditorData,
  type ChatbotFlowVersion,
  type ChatbotWebhookCredential,
  useActivateChatbotFlow,
  useChatbotFlowDraft,
  useChatbotBuilderOptions,
  useChatbotFlowDeployments,
  useChatbotFlowVersions,
  useChatbotDeploymentAccounts,
  useDeactivateChatbotFlow,
  useChatbotWebhookCredentials,
  useCreateChatbotWebhookCredential,
  usePublishChatbotFlow,
  useSaveChatbotFlowDraft,
  useSimulateChatbotFlow,
  useValidateChatbotFlow,
} from "@/queries/useChatbotFlows";
import {
  appendChatbotSimulationInput,
  appendChatbotSimulationOption,
  applyChatbotSimulationStep,
  createChatbotSimulationSession,
  type ChatbotSimulationSession,
  type ChatbotSimulationOption,
} from "@/utils/ChatbotSimulationUtils";
import {
  addChatbotConditionBranch,
  ChatbotDraftConflictError,
  ChatbotPublishValidationError,
  CHATBOT_INPUT_MAX_LENGTH,
  CHATBOT_INTERACTIVE_BODY_MAX_LENGTH,
  CHATBOT_LIST_BUTTON_TEXT_MAX_LENGTH,
  CHATBOT_LIST_MAX_ROWS,
  CHATBOT_LIST_ROW_DESCRIPTION_MAX_LENGTH,
  CHATBOT_LIST_SECTION_TITLE_MAX_LENGTH,
  CHATBOT_MESSAGE_MAX_LENGTH,
  CHATBOT_NODE_LABEL_MAX_LENGTH,
  CHATBOT_REPLY_BUTTON_MAX_COUNT,
  CHATBOT_REPLY_BUTTON_TITLE_MAX_LENGTH,
  CHATBOT_TEXT_MENU_MAX_OPTIONS,
  chatbotConditionOperators,
  createChatbotNode,
  createChatbotListRow,
  createChatbotListSection,
  createChatbotReplyButton,
  createChatbotTextMenuOption,
  duplicateChatbotNode,
  ensureChatbotStartNode,
  getAvailableChatbotVariables,
  CHATBOT_SYSTEM_VARIABLES,
  getChatbotConditionEdgeLabel,
  getChatbotDraftSaveStatus,
  getChatbotEditorActionAvailability,
  getChatbotEditorGraphFingerprint,
  getChatbotEditorShortcut,
  getChatbotEditorValidationFingerprint,
  findChatbotValidationField,
  getChatbotValidationFieldPath,
  getChatbotListRowTitleLimit,
  getChatbotNodeOptionIds,
  isValidChatbotConnection,
  insertChatbotTemplateVariable,
  normalizeChatbotEditorGraph,
  removeChatbotConditionBranch,
  removeChatbotNode,
  type ChatbotConditionOperator,
  type ChatbotCoreNodeType,
  type ChatbotEditorGraph,
  type ChatbotFlowNode as ChatbotFlowNodeType,
  type ChatbotFlowCommands,
  type ChatbotListSection,
  type ChatbotNodeConfig,
  type ChatbotReplyButton,
  type ChatbotFlowValidationResult,
  type ChatbotFlowValidationIssue,
  getChatbotValidationFocusTarget,
  serializeChatbotEditorGraph,
  updateChatbotCollectInputConfig,
  updateChatbotTextMenuConfig,
  updateChatbotHandoffQueue,
  updateChatbotConditionBranch,
  updateChatbotConditionVariable,
  updateChatbotMessageText,
  updateChatbotNodeLabel,
  updateChatbotInteractiveConfig,
  updateChatbotWebhookConfig,
} from "@/utils/ChatbotFlowUtils";
import type { AgentRow } from "@/supabase/client";

export const Route = createFileRoute("/_auth/chatbots/$flowId")({
  component: ChatbotFlowEditor,
});

type MobilePanel = "library" | "inspector" | null;
const CHATBOT_NODE_DRAG_TYPE = "application/openbsp-chatbot-node";
const chatbotNodeTypes: NodeTypes = { chatbotNode: ChatbotFlowNode };
type ChatbotHandoffAgent = Pick<AgentRow, "id" | "name">;

function createWebhookSimulationMocks(nodes: ChatbotFlowNodeType[]) {
  return Object.fromEntries(
    nodes
      .filter((node) => node.data.node_type === "webhook")
      .map((node) => {
        const body: Record<string, unknown> = {};
        for (const mapping of node.data.config.response_mappings ?? []) {
          const parts = mapping.path.split(".");
          let target = body;
          parts.forEach((part, index) => {
            if (index === parts.length - 1) {
              target[part] = "sample";
            } else {
              const next = target[part];
              if (!next || typeof next !== "object" || Array.isArray(next)) {
                target[part] = {};
              }
              target = target[part] as Record<string, unknown>;
            }
          });
        }
        return [
          node.id,
          { outcome: "success" as const, status_code: 200, body },
        ];
      }),
  );
}

function ChatbotFlowEditor() {
  const { flowId } = Route.useParams();
  const navigate = useNavigate();
  const { translate: t } = useTranslation();
  const [workspaceRevision, setWorkspaceRevision] = useState(0);
  const [lastPublishedVersion, setLastPublishedVersion] = useState<
    number | null
  >(null);
  const permissions = useChatbotPermissions();
  const canView = permissions.isSuccess && permissions.data.can_view;
  const canManage = permissions.isSuccess && permissions.data.can_manage;
  const options = useChatbotBuilderOptions();
  const webhookCredentialsQuery = useChatbotWebhookCredentials();
  const draftQuery = useChatbotFlowDraft(flowId, canView);

  const goBack = () => navigate({ to: "/chatbots" });
  const reloadDraft = async () => {
    const result = await draftQuery.refetch();
    if (!result.error) {
      setWorkspaceRevision((current) => current + 1);
    }
  };

  if (permissions.isPending || (canView && options.isPending)) {
    return <EditorLoading label={t("Cargando editor")} />;
  }

  if (permissions.isError)
    return (
      <EditorState
        title={t("No se pudieron cargar los permisos.")}
        description=""
        actionLabel={t("Reintentar")}
        onAction={() => void permissions.refetch()}
      />
    );
  if (!permissions.data.enabled) {
    return (
      <EditorState
        title={t(
          "El constructor de chatbots no está disponible para esta organización.",
        )}
        description={t(
          "Los chatbots activos continúan funcionando. Los cambios sin guardar no se guardaron.",
        )}
        actionLabel={t("Volver al listado")}
        onAction={() => void goBack()}
      />
    );
  }
  if (!canView) {
    return (
      <EditorState
        title={t("No tenés acceso al constructor de chatbots.")}
        description=""
        actionLabel={t("Volver al listado")}
        onAction={() => void goBack()}
      />
    );
  }

  if (options.isError) {
    return (
      <EditorState
        title={t("No se pudo cargar")}
        description=""
        actionLabel={t("Reintentar")}
        onAction={() => void options.refetch()}
      />
    );
  }

  if (draftQuery.isLoading) {
    return <EditorLoading label={t("Cargando borrador")} />;
  }

  if (draftQuery.isError || !draftQuery.data) {
    return (
      <EditorState
        title={t("No se pudo cargar el borrador")}
        description={t(
          "Revisá el acceso al flujo e intentá cargarlo nuevamente.",
        )}
        actionLabel={t("Reintentar")}
        secondaryLabel={t("Volver al listado")}
        onAction={() => void draftQuery.refetch()}
        onSecondary={() => void goBack()}
      />
    );
  }

  return (
    <ReactFlowProvider>
      <FlowEditorWorkspace
        key={`${draftQuery.data.draft.id}:${workspaceRevision}`}
        canManage={canManage}
        editor={draftQuery.data}
        graph={normalizeChatbotEditorGraph(draftQuery.data.draft.editor_graph)}
        onBack={() => void goBack()}
        onRefresh={reloadDraft}
        refreshing={draftQuery.isFetching}
        lastPublishedVersion={lastPublishedVersion}
        onPublished={setLastPublishedVersion}
        onDismissPublished={() => setLastPublishedVersion(null)}
        handoffAgents={options.data?.agents ?? []}
        routingQueues={options.data?.queues ?? []}
        webhookCredentials={webhookCredentialsQuery.data ?? []}
      />
    </ReactFlowProvider>
  );
}

function FlowEditorWorkspace({
  canManage,
  editor,
  graph,
  onBack,
  onRefresh,
  refreshing,
  lastPublishedVersion,
  onPublished,
  onDismissPublished,
  handoffAgents,
  routingQueues,
  webhookCredentials,
}: {
  canManage: boolean;
  editor: ChatbotFlowEditorData;
  graph: ChatbotEditorGraph;
  onBack: () => void;
  onRefresh: () => Promise<void>;
  refreshing: boolean;
  lastPublishedVersion: number | null;
  onPublished: (version: number) => void;
  onDismissPublished: () => void;
  handoffAgents: ChatbotHandoffAgent[];
  routingQueues: RoutingQueueOption[];
  webhookCredentials: ChatbotWebhookCredential[];
}) {
  const { translate: t } = useTranslation();
  const initialGraph = ensureChatbotStartNode(graph);
  const initialSettings = graph.settings ?? {
    commands: {
      main_menu: {
        keyword: "M",
        target_node_id:
          initialGraph.nodes.find((node) => node.data.node_type === "start")
            ?.id ?? "",
      },
      close: { keyword: "C", message: "Chat closed." },
    },
  };
  const [nodes, setNodesState, onNodesChange] = useNodesState(
    initialGraph.nodes,
  );
  const [edges, setEdgesState, onEdgesChange] = useEdgesState(graph.edges);
  const setNodes = useCallback<Dispatch<SetStateAction<typeof nodes>>>(
    (change) => {
      if (canManage) setNodesState(change);
    },
    [canManage, setNodesState],
  );
  const setEdges = useCallback<Dispatch<SetStateAction<typeof edges>>>(
    (change) => {
      if (canManage) setEdgesState(change);
    },
    [canManage, setEdgesState],
  );
  const [viewport, setViewport] = useState(graph.viewport);
  const [settings, setSettings] = useState(initialSettings);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(
    editor.draft.updated_at,
  );
  const [savedFingerprint, setSavedFingerprint] = useState(() =>
    getChatbotEditorGraphFingerprint({ ...graph, settings: initialSettings }),
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [validationField, setValidationField] = useState<string | null>(null);
  const [validationFieldFingerprint, setValidationFieldFingerprint] = useState<
    string | null
  >(null);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>(null);
  const [pendingProtectedAction, setPendingProtectedAction] = useState<
    "back" | "reload" | null
  >(null);
  const [validationSnapshot, setValidationSnapshot] = useState<{
    fingerprint: string;
    result: ChatbotFlowValidationResult;
  } | null>(null);
  const [validationDialogOpen, setValidationDialogOpen] = useState(false);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [deploymentOpen, setDeploymentOpen] = useState(false);
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simulationSession, setSimulationSession] =
    useState<ChatbotSimulationSession>(createChatbotSimulationSession);
  const [previewVersion, setPreviewVersion] =
    useState<ChatbotFlowVersion | null>(null);
  const saveDraft = useSaveChatbotFlowDraft();
  const validateDraft = useValidateChatbotFlow();
  const publishDraft = usePublishChatbotFlow();
  const activateFlow = useActivateChatbotFlow();
  const deactivateFlow = useDeactivateChatbotFlow();
  const simulateFlow = useSimulateChatbotFlow();
  const createWebhookCredential = useCreateChatbotWebhookCredential();
  const versionsQuery = useChatbotFlowVersions(
    editor.flow.id,
    versionsOpen || deploymentOpen,
  );
  const deploymentsQuery = useChatbotFlowDeployments(editor.flow.id);
  const serving = useChatbotServing([editor.flow.id]);
  const addressesQuery = useChatbotDeploymentAccounts(deploymentOpen);
  const connectedWhatsAppAddresses = addressesQuery.data ?? [];
  const { fitView, screenToFlowPosition, setCenter } = useReactFlow();
  const selectedNode = nodes.find((node) => node.id === selectedNodeId) || null;
  const validationNodeLabels = useMemo(
    () =>
      Object.fromEntries(
        nodes.map((node) => [
          node.id,
          typeof node.data.label === "string" && node.data.label.trim()
            ? node.data.label
            : node.id,
        ]),
      ),
    [nodes],
  );
  const availableVariables = selectedNode
    ? getAvailableChatbotVariables(selectedNode.id, nodes, edges)
    : [];
  const editorGraph = useMemo(
    () => serializeChatbotEditorGraph({ nodes, edges, viewport, settings }),
    [edges, nodes, settings, viewport],
  );
  const currentFingerprint = useMemo(
    () => getChatbotEditorGraphFingerprint(editorGraph),
    [editorGraph],
  );
  const currentValidationFingerprint = useMemo(
    () => getChatbotEditorValidationFingerprint(editorGraph),
    [editorGraph],
  );
  const unsaved = currentFingerprint !== savedFingerprint;
  const dirty = canManage && unsaved;
  const [accessState, setAccessState] = useState({
    manage: canManage,
    revoked: false,
  });
  if (accessState.manage !== canManage) {
    setAccessState({ manage: canManage, revoked: !canManage });
  }
  const conflict =
    saveDraft.error instanceof ChatbotDraftConflictError ||
    publishDraft.error instanceof ChatbotDraftConflictError;
  const saveStatus = getChatbotDraftSaveStatus({
    dirty,
    saving: saveDraft.isPending,
    failed: saveDraft.isError,
    conflict,
  });

  const runSimulation = async (
    baseSession: ChatbotSimulationSession,
    input?: {
      freeTextInput?: string;
      option?: ChatbotSimulationOption;
    },
  ) => {
    const requestSession = input?.option
      ? appendChatbotSimulationOption(baseSession, input.option)
      : input?.freeTextInput === undefined
        ? baseSession
        : appendChatbotSimulationInput(baseSession, input.freeTextInput);
    setSimulationSession(requestSession);

    try {
      const step = await simulateFlow.mutateAsync({
        flowId: editor.flow.id,
        editorGraph,
        currentNodeId: requestSession.currentNodeId,
        variables: requestSession.variables,
        webhookMocks: createWebhookSimulationMocks(nodes),
        freeTextInput: input?.freeTextInput,
        optionInput: input?.option
          ? { kind: input.option.kind, id: input.option.id }
          : undefined,
      });
      setSimulationSession((current) =>
        applyChatbotSimulationStep(current, step),
      );
    } catch {
      // The mutation error is rendered in the simulator panel.
    }
  };

  const startSimulation = () => {
    const session = createChatbotSimulationSession();
    simulateFlow.reset();
    setSimulationSession(session);
    setSimulatorOpen(true);
    setMobilePanel(null);
    void runSimulation(session);
  };
  const shouldBlockNavigation = useCallback(() => dirty, [dirty]);
  const navigationBlocker = useBlocker({
    shouldBlockFn: shouldBlockNavigation,
    enableBeforeUnload: dirty,
    disabled: !dirty,
    withResolver: true,
  });
  const validationResult = validationSnapshot?.result ?? null;
  const validationIsStale =
    validationSnapshot !== null &&
    validationSnapshot.fingerprint !== currentValidationFingerprint;
  const actionAvailability = getChatbotEditorActionAvailability({
    dirty,
    saving: saveDraft.isPending,
    validating: validateDraft.isPending,
    publishing: publishDraft.isPending,
    conflict,
    archived: editor.flow.status === "archived",
    selectedNodeType: selectedNode?.data.node_type,
  });

  const saveEditorGraph = useCallback(async () => {
    if (!canManage || !actionAvailability.canSave) return;
    try {
      const savedDraft = await saveDraft.mutateAsync({
        flowId: editor.flow.id,
        versionId: editor.draft.id,
        expectedUpdatedAt,
        editorGraph,
      });
      setExpectedUpdatedAt(savedDraft.updated_at);
      setSavedFingerprint(currentFingerprint);
    } catch {
      // The mutation state renders the actionable save error.
    }
  }, [
    actionAvailability.canSave,
    canManage,
    currentFingerprint,
    editor.draft.id,
    editor.flow.id,
    editorGraph,
    expectedUpdatedAt,
    saveDraft,
  ]);

  const validateEditorGraph = async () => {
    try {
      const result = await validateDraft.mutateAsync({
        flowId: editor.flow.id,
        editorGraph,
      });
      setValidationSnapshot({
        fingerprint: currentValidationFingerprint,
        result,
      });
      setValidationDialogOpen(true);
    } catch {
      // The mutation state renders the validation request failure.
    }
  };

  const focusValidationIssue = (issue: ChatbotFlowValidationIssue) => {
    const fieldPath = getChatbotValidationFieldPath(issue);
    setValidationFieldFingerprint(currentValidationFingerprint);
    const target = getChatbotValidationFocusTarget(issue);
    if (target.kind === "node") {
      const node = nodes.find((candidate) => candidate.id === target.id);
      if (!node) return;
      setEdgesState((current) =>
        current.map((edge) => ({ ...edge, selected: false })),
      );
      setSelectedNodeId(target.id);
      setValidationField(
        validationIsStale
          ? null
          : fieldPath.length
            ? JSON.stringify(fieldPath)
            : (target.field ?? null),
      );
      setMobilePanel("inspector");
      void setCenter(node.position.x + 110, node.position.y + 48, {
        zoom: 1.15,
        duration: 300,
      });
      return;
    }
    if (target.kind === "edge") {
      const edge = edges.find((candidate) => candidate.id === target.id);
      if (!edge) return;
      const source = nodes.find((node) => node.id === edge.source);
      const destination = nodes.find((node) => node.id === edge.target);
      setSelectedNodeId(null);
      setValidationField(null);
      setMobilePanel(null);
      setEdgesState((current) =>
        current.map((candidate) => ({
          ...candidate,
          selected: candidate.id === target.id,
        })),
      );
      if (source && destination) {
        void setCenter(
          (source.position.x + destination.position.x) / 2 + 110,
          (source.position.y + destination.position.y) / 2 + 48,
          { zoom: 1.15, duration: 300 },
        );
      }
    }
  };

  const publishEditorDraft = async () => {
    try {
      const result = await publishDraft.mutateAsync({
        flowId: editor.flow.id,
        versionId: editor.draft.id,
        expectedUpdatedAt,
      });
      onPublished(result.published_version);
      setPublishDialogOpen(false);
      setValidationSnapshot(null);
    } catch (error) {
      setPublishDialogOpen(false);
      if (error instanceof ChatbotPublishValidationError) {
        setValidationSnapshot({
          fingerprint: currentValidationFingerprint,
          result: { valid: false, issues: error.issues },
        });
        setValidationDialogOpen(true);
      }
    }
  };

  const runProtectedAction = async (action: "back" | "reload") => {
    setPendingProtectedAction(null);
    if (action === "back") {
      if (navigationBlocker.status === "blocked") {
        navigationBlocker.proceed();
      } else {
        onBack();
      }
      return;
    }
    await onRefresh();
  };

  const requestProtectedAction = (action: "back" | "reload") => {
    if (action === "back") {
      onBack();
      return;
    }
    if (dirty) {
      setPendingProtectedAction(action);
      return;
    }
    void runProtectedAction(action);
  };

  const addNode = useCallback(
    (type: ChatbotCoreNodeType, position?: XYPosition) => {
      if (
        type === "start" &&
        nodes.some((node) => node.data.node_type === "start")
      ) {
        return;
      }

      const fallbackPosition = {
        x: 80 + nodes.length * 300,
        y: 160,
      };
      const newNode = createChatbotNode(type, position ?? fallbackPosition);
      setNodes((currentNodes) => [...currentNodes, newNode]);
      setSelectedNodeId(newNode.id);
      setMobilePanel(null);
      if (!position) {
        requestAnimationFrame(() => {
          void fitView({ padding: 0.2, duration: 250 });
        });
      }
    },
    [fitView, nodes, setNodes],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!isValidChatbotConnection(connection, nodes, edges)) return;
      const sourceNode = nodes.find((node) => node.id === connection.source);
      const conditionBranch =
        sourceNode?.data.node_type === "condition"
          ? sourceNode.data.branches?.find(
              (branch) => branch.id === connection.sourceHandle,
            )
          : undefined;
      const edgeData =
        sourceNode?.data.node_type === "condition" &&
        connection.sourceHandle !== "default" &&
        conditionBranch
          ? {
              kind: "condition" as const,
              operator: conditionBranch.operator,
              value: conditionBranch.value,
            }
          : (sourceNode?.data.node_type === "interactive_buttons" ||
                sourceNode?.data.node_type === "list_message" ||
                sourceNode?.data.node_type === "text_menu") &&
              connection.sourceHandle
            ? {
                kind: "option" as const,
                option_id: connection.sourceHandle,
              }
            : sourceNode?.data.node_type === "webhook" &&
                (connection.sourceHandle === "success" ||
                  connection.sourceHandle === "error")
              ? {
                  kind: "webhook" as const,
                  outcome: connection.sourceHandle as "success" | "error",
                }
              : { kind: "default" as const };
      const isConditionEdge = sourceNode?.data.node_type === "condition";

      setEdges((currentEdges) =>
        addEdge(
          {
            ...connection,
            id: `edge-${crypto.randomUUID()}`,
            type: "smoothstep",
            data: edgeData,
            ...(isConditionEdge
              ? {
                  label: getChatbotConditionEdgeLabel(
                    edgeData.kind,
                    "operator" in edgeData ? edgeData.operator : undefined,
                    "value" in edgeData ? edgeData.value : undefined,
                  ),
                  labelStyle: {
                    fontSize: 10,
                    fontWeight: 600,
                    fill: "var(--foreground)",
                  },
                  labelBgStyle: {
                    fill: "var(--card)",
                    stroke: "var(--border)",
                  },
                  labelBgPadding: [6, 4] as [number, number],
                  labelBgBorderRadius: 6,
                }
              : {}),
          },
          currentEdges,
        ),
      );
    },
    [edges, nodes, setEdges],
  );

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const type = event.dataTransfer.getData(CHATBOT_NODE_DRAG_TYPE);
      if (
        type !== "send_message" &&
        type !== "interactive_buttons" &&
        type !== "list_message" &&
        type !== "collect_input" &&
        type !== "text_menu" &&
        type !== "condition" &&
        type !== "assign_agent" &&
        type !== "webhook" &&
        type !== "end"
      ) {
        return;
      }

      addNode(
        type,
        screenToFlowPosition({ x: event.clientX, y: event.clientY }),
      );
    },
    [addNode, screenToFlowPosition],
  );

  const duplicateNode = useCallback(
    (nodeId: string) => {
      const sourceNode = nodes.find((node) => node.id === nodeId);
      if (!sourceNode) return;
      const duplicatedNode = duplicateChatbotNode(sourceNode);
      if (!duplicatedNode) return;

      setNodes((currentNodes) => [...currentNodes, duplicatedNode]);
      setSelectedNodeId(duplicatedNode.id);
    },
    [nodes, setNodes],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      const updatedGraph = removeChatbotNode({ nodes, edges }, nodeId);
      if (updatedGraph.nodes === nodes) return;

      setNodes(updatedGraph.nodes);
      setEdges(updatedGraph.edges);
      setSelectedNodeId((current) => (current === nodeId ? null : current));
    },
    [edges, nodes, setEdges, setNodes],
  );

  const updateMessageText = useCallback(
    (nodeId: string, text: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId ? updateChatbotMessageText(node, text) : node,
        ),
      );
    },
    [setNodes],
  );

  const updateNodeLabel = useCallback(
    (nodeId: string, label: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId ? updateChatbotNodeLabel(node, label) : node,
        ),
      );
    },
    [setNodes],
  );

  const updateCollectInput = useCallback(
    (nodeId: string, updates: Record<string, unknown>) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId
            ? updateChatbotCollectInputConfig(node, updates)
            : node,
        ),
      );
    },
    [setNodes],
  );

  const updateTextMenu = useCallback(
    (nodeId: string, updates: Partial<ChatbotNodeConfig>) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId
            ? updateChatbotTextMenuConfig(node, updates)
            : node,
        ),
      );
    },
    [setNodes],
  );

  const updateHandoffQueue = useCallback(
    (nodeId: string, routingQueueId: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId
            ? updateChatbotHandoffQueue(node, routingQueueId)
            : node,
        ),
      );
    },
    [setNodes],
  );

  const updateWebhook = useCallback(
    (nodeId: string, updates: Partial<ChatbotNodeConfig>) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId ? updateChatbotWebhookConfig(node, updates) : node,
        ),
      );
    },
    [setNodes],
  );

  const updateInteractive = useCallback(
    (nodeId: string, updates: Partial<ChatbotNodeConfig>) => {
      const sourceNode = nodes.find((node) => node.id === nodeId);
      if (!sourceNode) return;
      const updatedNode = updateChatbotInteractiveConfig(sourceNode, updates);
      const optionIds = new Set(getChatbotNodeOptionIds(updatedNode));

      setNodes((currentNodes) =>
        currentNodes.map((node) => (node.id === nodeId ? updatedNode : node)),
      );
      setEdges((currentEdges) =>
        currentEdges.filter(
          (edge) =>
            edge.source !== nodeId ||
            edge.data?.kind !== "option" ||
            (typeof edge.sourceHandle === "string" &&
              optionIds.has(edge.sourceHandle)),
        ),
      );
    },
    [nodes, setEdges, setNodes],
  );

  const updateConditionVariable = useCallback(
    (nodeId: string, variable: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId
            ? updateChatbotConditionVariable(node, variable)
            : node,
        ),
      );
    },
    [setNodes],
  );

  const addConditionBranch = useCallback(
    (nodeId: string) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId ? addChatbotConditionBranch(node) : node,
        ),
      );
    },
    [setNodes],
  );

  const updateConditionBranch = useCallback(
    (
      nodeId: string,
      branchId: string,
      updates: { operator?: ChatbotConditionOperator; value?: string },
    ) => {
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId
            ? updateChatbotConditionBranch(node, branchId, updates)
            : node,
        ),
      );
      setEdges((currentEdges) =>
        currentEdges.map((edge) => {
          if (edge.source !== nodeId || edge.sourceHandle !== branchId) {
            return edge;
          }
          const operator =
            updates.operator ??
            (typeof edge.data?.operator === "string"
              ? (edge.data.operator as ChatbotConditionOperator)
              : "equals");
          const value =
            updates.value ??
            (typeof edge.data?.value === "string" ? edge.data.value : "");
          return {
            ...edge,
            data: { ...edge.data, kind: "condition", operator, value },
            label: getChatbotConditionEdgeLabel("condition", operator, value),
          };
        }),
      );
    },
    [setEdges, setNodes],
  );

  const removeConditionBranch = useCallback(
    (nodeId: string, branchId: string) => {
      const conditionNode = nodes.find((node) => node.id === nodeId);
      if ((conditionNode?.data.branches?.length ?? 0) <= 1) return;
      setNodes((currentNodes) =>
        currentNodes.map((node) =>
          node.id === nodeId
            ? removeChatbotConditionBranch(node, branchId)
            : node,
        ),
      );
      setEdges((currentEdges) =>
        currentEdges.filter(
          (edge) => !(edge.source === nodeId && edge.sourceHandle === branchId),
        ),
      );
    },
    [nodes, setEdges, setNodes],
  );

  useEffect(() => {
    const handleEditorKeyDown = (event: KeyboardEvent) => {
      if (!canManage) return;
      const target = event.target instanceof Element ? event.target : null;
      const shortcut = getChatbotEditorShortcut({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        editableTarget: Boolean(
          target?.closest("input, textarea, select, [contenteditable='true']"),
        ),
        composing: event.isComposing,
      });

      if (shortcut === "save") {
        event.preventDefault();
        if (actionAvailability.canSave) void saveEditorGraph();
        return;
      }

      if (
        shortcut === "delete-selected" &&
        selectedNodeId &&
        actionAvailability.canDeleteSelected
      ) {
        event.preventDefault();
        deleteNode(selectedNodeId);
        return;
      }

      if (
        shortcut === "dismiss" &&
        (selectedNodeId ||
          mobilePanel ||
          validationDialogOpen ||
          publishDialogOpen ||
          versionsOpen ||
          simulatorOpen ||
          previewVersion)
      ) {
        event.preventDefault();
        setSelectedNodeId(null);
        setMobilePanel(null);
        setValidationDialogOpen(false);
        setPublishDialogOpen(false);
        setVersionsOpen(false);
        setSimulatorOpen(false);
        setPreviewVersion(null);
      }
    };

    window.addEventListener("keydown", handleEditorKeyDown);
    return () => window.removeEventListener("keydown", handleEditorKeyDown);
  }, [
    actionAvailability.canDeleteSelected,
    actionAvailability.canSave,
    deleteNode,
    mobilePanel,
    previewVersion,
    publishDialogOpen,
    saveEditorGraph,
    selectedNodeId,
    simulatorOpen,
    validationDialogOpen,
    versionsOpen,
    canManage,
  ]);

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-background text-foreground">
      <header className="flex shrink-0 flex-wrap items-center gap-[10px] border-b border-border px-[12px] py-[10px] md:px-[18px]">
        <button
          type="button"
          title={t("Volver a chatbots")}
          aria-label={t("Volver a chatbots")}
          className="flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-border hover:bg-muted"
          onClick={() => requestProtectedAction("back")}
        >
          <ArrowLeft className="h-[17px] w-[17px]" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold">
            {editor.flow.name}
          </div>
          <div className="mt-[1px] flex items-center gap-[7px] text-[11px] text-muted-foreground">
            <span>
              {t("Borrador")} v{editor.draft.version}
            </span>
            <span aria-hidden="true">•</span>
            {canManage ? (
              <SaveStatusLabel status={saveStatus} />
            ) : (
              <span className="rounded bg-primary/10 px-2 py-0.5 text-primary">
                {t("Solo lectura")}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-[7px]">
          {canManage && (
            <button
              type="button"
              title={t("Biblioteca de nodos")}
              aria-label={t("Biblioteca de nodos")}
              className={`flex h-[36px] w-[36px] items-center justify-center rounded-lg border lg:hidden ${
                mobilePanel === "library"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border hover:bg-muted"
              }`}
              onClick={() =>
                setMobilePanel((current) =>
                  current === "library" ? null : "library",
                )
              }
            >
              <PanelLeft className="h-[17px] w-[17px]" />
            </button>
          )}
          <button
            type="button"
            title={t("Inspector")}
            aria-label={t("Inspector")}
            className={`flex h-[36px] w-[36px] items-center justify-center rounded-lg border lg:hidden ${
              mobilePanel === "inspector"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border hover:bg-muted"
            }`}
            onClick={() =>
              setMobilePanel((current) =>
                current === "inspector" ? null : "inspector",
              )
            }
          >
            <PanelRight className="h-[17px] w-[17px]" />
          </button>
          <button
            type="button"
            title={t("Simular flujo")}
            aria-label={t("Simular flujo")}
            className={`flex h-[36px] items-center gap-[7px] rounded-lg border px-[10px] text-[12px] ${
              simulatorOpen
                ? "border-primary bg-primary/10 text-primary"
                : "border-border hover:bg-muted"
            }`}
            onClick={startSimulation}
          >
            <FlaskConical className="h-[15px] w-[15px]" />
            <span className="hidden xl:inline">{t("Simular")}</span>
          </button>
          <button
            type="button"
            title={t("Versiones")}
            aria-label={t("Versiones")}
            className="flex h-[36px] items-center gap-[7px] rounded-lg border border-border px-[10px] text-[12px] hover:bg-muted"
            onClick={() => setVersionsOpen(true)}
          >
            <FileClock className="h-[15px] w-[15px]" />
            <span className="hidden xl:inline">{t("Versiones")}</span>
          </button>
          <button
            type="button"
            title={t("Validar flujo")}
            aria-label={t("Validar flujo")}
            disabled={!actionAvailability.canValidate}
            className="flex h-[36px] items-center gap-[7px] rounded-lg border border-border px-[10px] text-[12px] hover:bg-muted disabled:opacity-50"
            onClick={() => void validateEditorGraph()}
          >
            {validateDraft.isPending ? (
              <RefreshCw className="h-[15px] w-[15px] animate-spin" />
            ) : (
              <ShieldCheck className="h-[15px] w-[15px]" />
            )}
            <span className="hidden xl:inline">
              {validateDraft.isPending ? t("Validando…") : t("Validar")}
            </span>
          </button>
          <button
            type="button"
            title={t("Recargar borrador")}
            aria-label={t("Recargar borrador")}
            disabled={refreshing}
            className="flex h-[36px] items-center gap-[7px] rounded-lg border border-border px-[10px] text-[12px] hover:bg-muted disabled:opacity-50"
            onClick={() => requestProtectedAction("reload")}
          >
            <RefreshCw
              className={`h-[15px] w-[15px] ${refreshing ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline">{t("Recargar")}</span>
          </button>
          {canManage && (
            <button
              type="button"
              title={`${t("Guardar borrador")} (Ctrl/⌘ S)`}
              aria-label={t("Guardar borrador")}
              disabled={!actionAvailability.canSave}
              className="primary flex h-[36px] min-w-[96px] items-center justify-center gap-[7px] px-[12px] text-[12px] disabled:cursor-not-allowed disabled:opacity-45"
              onClick={() => void saveEditorGraph()}
            >
              {saveDraft.isPending ? (
                <RefreshCw className="h-[15px] w-[15px] animate-spin" />
              ) : (
                <Save className="h-[15px] w-[15px]" />
              )}
              <span>
                {saveDraft.isPending ? t("Guardando…") : t("Guardar")}
              </span>
            </button>
          )}
          {canManage && (
            <button
              type="button"
              title={
                dirty
                  ? t("Guardá los cambios antes de publicar")
                  : t("Publicar flujo")
              }
              aria-label={t("Publicar flujo")}
              disabled={!actionAvailability.canPublish}
              className="primary flex h-[36px] min-w-[42px] items-center justify-center gap-[7px] px-[12px] text-[12px] disabled:cursor-not-allowed disabled:opacity-45"
              onClick={() => setPublishDialogOpen(true)}
            >
              {publishDraft.isPending ? (
                <RefreshCw className="h-[15px] w-[15px] animate-spin" />
              ) : (
                <Rocket className="h-[15px] w-[15px]" />
              )}
              <span className="hidden sm:inline">{t("Publicar")}</span>
            </button>
          )}
          {canManage && (
            <button
              type="button"
              title={t("Activar chatbot")}
              aria-label={t("Activar chatbot")}
              className="flex h-[36px] min-w-[42px] items-center justify-center gap-[7px] rounded-lg border border-primary/45 px-[12px] text-[12px] text-primary hover:bg-primary/10"
              onClick={() => setDeploymentOpen(true)}
            >
              <RadioTower className="h-[15px] w-[15px]" />
              <span className="hidden xl:inline">
                {deploymentsQuery.data?.length
                  ? `${t("Activo")} (${deploymentsQuery.data.length})`
                  : t("Activar")}
              </span>
            </button>
          )}
        </div>
      </header>

      {(saveStatus === "error" || saveStatus === "conflict") && (
        <div
          role="alert"
          className="flex shrink-0 flex-wrap items-center gap-[8px] border-b border-destructive/30 bg-destructive/8 px-[14px] py-[8px] text-[11px] text-destructive md:px-[18px]"
        >
          <span className="min-w-0 flex-1">
            {saveStatus === "conflict"
              ? t(
                  "Otra persona guardó cambios en este borrador. Recargalo antes de continuar.",
                )
              : t(
                  "No se pudo guardar el borrador. Revisá tu conexión e intentá nuevamente.",
                )}
          </span>
          {saveStatus === "conflict" && (
            <button
              type="button"
              className="rounded-full border border-destructive/35 px-[10px] py-[5px] font-medium hover:bg-destructive/10"
              onClick={() => requestProtectedAction("reload")}
            >
              {t("Recargar borrador del servidor")}
            </button>
          )}
        </div>
      )}

      {validateDraft.isError && (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-[8px] border-b border-destructive/30 bg-destructive/8 px-[14px] py-[8px] text-[11px] text-destructive md:px-[18px]"
        >
          <span className="min-w-0 flex-1">
            {t(
              "No se pudo validar el flujo. Revisá tu conexión e intentá nuevamente.",
            )}
          </span>
          <button
            type="button"
            className="rounded-full border border-destructive/35 px-[10px] py-[5px] font-medium hover:bg-destructive/10"
            onClick={() => void validateEditorGraph()}
          >
            {t("Reintentar")}
          </button>
        </div>
      )}

      {publishDraft.isError &&
        !(publishDraft.error instanceof ChatbotDraftConflictError) &&
        !(publishDraft.error instanceof ChatbotPublishValidationError) && (
          <div
            role="alert"
            className="shrink-0 border-b border-destructive/30 bg-destructive/8 px-[14px] py-[8px] text-[11px] text-destructive md:px-[18px]"
          >
            {t(
              "No se pudo publicar el flujo. Revisá tu conexión e intentá nuevamente.",
            )}
          </div>
        )}

      {lastPublishedVersion !== null && (
        <div className="flex shrink-0 items-center gap-[8px] border-b border-emerald-500/25 bg-emerald-500/8 px-[14px] py-[8px] text-[11px] text-emerald-600 dark:text-emerald-400 md:px-[18px]">
          <span className="min-w-0 flex-1">
            {t("La versión se publicó correctamente.")} v{lastPublishedVersion}.{" "}
            {t("Ya podés continuar editando el siguiente borrador.")}
          </span>
          <button
            type="button"
            title={t("Cerrar")}
            aria-label={t("Cerrar")}
            className="flex h-[24px] w-[24px] items-center justify-center rounded-md hover:bg-emerald-500/10"
            onClick={onDismissPublished}
          >
            <X className="h-[13px] w-[13px]" />
          </button>
        </div>
      )}

      {validationSnapshot && (
        <div
          className={`flex shrink-0 flex-wrap items-center gap-[8px] border-b px-[14px] py-[7px] text-[11px] md:px-[18px] ${
            validationSnapshot.result.valid
              ? "border-emerald-500/25 bg-emerald-500/8 text-emerald-600 dark:text-emerald-400"
              : "border-destructive/25 bg-destructive/8 text-destructive"
          }`}
        >
          <span className="min-w-0 flex-1">
            {validationSnapshot.result.valid
              ? validationIsStale
                ? t("El flujo cambió después de la última validación.")
                : t("El flujo está validado y listo para publicar.")
              : t("El flujo tiene problemas que deben corregirse.")}
          </span>
          <button
            type="button"
            className="rounded-full border border-current/25 px-[10px] py-[4px] font-medium hover:bg-background/25"
            onClick={() => setValidationDialogOpen(true)}
          >
            {t("Ver resultado")}
          </button>
        </div>
      )}

      {!canManage && accessState.revoked && (
        <p role="alert" className="border-b border-border bg-muted p-3 text-sm">
          {t("Tu acceso cambió. Los cambios sin guardar no se guardaron.")}
        </p>
      )}
      {!canManage && (
        <div className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
          <span>{t("Estado de activación")}</span>
          <ChatbotServingStatus
            states={
              serving.data
                ? getChatbotServingStates(
                    editor.flow.id,
                    editor.flow.status,
                    serving.data,
                  )
                : []
            }
            loading={serving.isPending}
            error={serving.isError}
            archived={editor.flow.status === "archived"}
            translate={t}
          />
        </div>
      )}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {mobilePanel && (
          <button
            type="button"
            aria-label={t("Cerrar panel")}
            className="absolute inset-0 z-20 bg-black/35 lg:hidden"
            onClick={() => setMobilePanel(null)}
          />
        )}

        {canManage && (
          <NodeLibrary
            open={mobilePanel === "library"}
            onClose={() => setMobilePanel(null)}
            onAddNode={addNode}
            commands={settings.commands}
            nodes={nodes}
            onCommandsChange={(commands) => setSettings({ commands })}
          />
        )}

        <main className="relative min-w-0 flex-1 bg-muted/20">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={chatbotNodeTypes}
            nodesDraggable={canManage}
            nodesConnectable={canManage}
            edgesReconnectable={canManage}
            onNodesChange={(changes) =>
              onNodesChange(
                canManage
                  ? changes
                  : changes.filter(
                      (change) =>
                        change.type === "select" ||
                        change.type === "dimensions",
                    ),
              )
            }
            onEdgesChange={(changes) =>
              onEdgesChange(
                canManage
                  ? changes
                  : changes.filter((change) => change.type === "select"),
              )
            }
            onConnect={onConnect}
            isValidConnection={(connection) =>
              isValidChatbotConnection(connection, nodes, edges)
            }
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
            }}
            onDrop={onDrop}
            onNodeClick={(_, node) => {
              setSimulatorOpen(false);
              setSelectedNodeId(node.id);
              setValidationField(null);
              setMobilePanel(null);
            }}
            onEdgeClick={(_, edge) => {
              setSelectedNodeId(null);
              setValidationField(null);
              setEdges((current) =>
                current.map((candidate) => ({
                  ...candidate,
                  selected: candidate.id === edge.id,
                })),
              );
            }}
            onNodesDelete={(deletedNodes) => {
              if (deletedNodes.some((node) => node.id === selectedNodeId)) {
                setSelectedNodeId(null);
              }
            }}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setValidationField(null);
            }}
            onMoveEnd={(_, nextViewport) => {
              if (canManage) setViewport(nextViewport);
            }}
            defaultViewport={graph.viewport}
            fitView={!graph.viewport && nodes.length > 0}
            minZoom={0.25}
            maxZoom={2}
            deleteKeyCode={null}
            colorMode={
              document.documentElement.classList.contains("dark")
                ? "dark"
                : "light"
            }
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={18}
              size={1.25}
              color="var(--border)"
            />
            <Controls position="bottom-left" />
            {nodes.length > 0 && (
              <MiniMap
                className="hidden md:block"
                position="bottom-right"
                pannable
                zoomable
                nodeColor="var(--primary)"
                maskColor="color-mix(in oklch, var(--background) 78%, transparent)"
              />
            )}
          </ReactFlow>

          {nodes.length === 1 &&
            nodes[0]?.data.node_type === "start" &&
            edges.length === 0 && (
              <div className="pointer-events-none absolute left-1/2 top-[18px] -translate-x-1/2 px-[16px]">
                <div className="w-[min(380px,calc(100vw-48px))] rounded-xl border border-dashed border-border bg-background/90 p-[16px] text-center shadow-sm backdrop-blur">
                  <div className="mx-auto flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <MousePointer2 className="h-[20px] w-[20px]" />
                  </div>
                  <h2 className="mt-[13px] text-[15px] font-semibold">
                    {t("Agregá tu primer paso")}
                  </h2>
                  <p className="mt-[5px] text-[12px] leading-relaxed text-muted-foreground">
                    {t(
                      "Arrastrá un nodo desde la biblioteca y conectalo con Inicio.",
                    )}
                  </p>
                </div>
              </div>
            )}
        </main>

        {simulatorOpen ? (
          <ChatbotFlowSimulator
            session={simulationSession}
            pending={simulateFlow.isPending}
            error={simulateFlow.isError}
            onSend={(text) =>
              void runSimulation(simulationSession, { freeTextInput: text })
            }
            onSelect={(option) =>
              void runSimulation(simulationSession, { option })
            }
            onReset={startSimulation}
            onClose={() => setSimulatorOpen(false)}
          />
        ) : (
          <ChatbotValidationFields
            translate={t}
            issues={
              !validationIsStale && validationResult && !validationResult.valid
                ? validationResult.issues.filter(
                    (issue) => issue.node_id === selectedNodeId,
                  )
                : []
            }
          >
            <NodeInspector
              readOnly={!canManage}
              node={selectedNode}
              apiRoutes={
                selectedNode?.data.node_type === "webhook" ? (
                  <ChatbotApiRoutes
                    nodeId={selectedNode.id}
                    nodes={nodes}
                    edges={edges}
                    onChange={(outcome, target) =>
                      setEdges((current) =>
                        updateApiOutcomeRoute(
                          nodes,
                          current,
                          selectedNode.id,
                          outcome,
                          target,
                          `edge-${crypto.randomUUID()}`,
                        ),
                      )
                    }
                  />
                ) : null
              }
              validationField={
                validationIsStale ||
                validationFieldFingerprint !== currentValidationFingerprint
                  ? null
                  : validationField
              }
              open={mobilePanel === "inspector"}
              onClose={() => setMobilePanel(null)}
              onNodeLabelChange={updateNodeLabel}
              onMessageTextChange={updateMessageText}
              onCollectInputChange={updateCollectInput}
              onTextMenuChange={updateTextMenu}
              onInteractiveChange={updateInteractive}
              handoffAgents={handoffAgents}
              routingQueues={routingQueues}
              onHandoffQueueChange={updateHandoffQueue}
              webhookCredentials={webhookCredentials}
              creatingWebhookCredential={createWebhookCredential.isPending}
              onWebhookChange={updateWebhook}
              onCreateWebhookCredential={async (name, headers) => {
                if (!canManage) throw new Error("Manage permission required");
                const result = await createWebhookCredential.mutateAsync({
                  name,
                  headers,
                });
                return result.credential;
              }}
              availableVariables={availableVariables}
              onConditionVariableChange={updateConditionVariable}
              onConditionBranchAdd={addConditionBranch}
              onConditionBranchChange={updateConditionBranch}
              onConditionBranchRemove={removeConditionBranch}
              onDuplicate={duplicateNode}
              onDelete={deleteNode}
            />
          </ChatbotValidationFields>
        )}
      </div>
      <UnsavedChangesDialog
        action={
          pendingProtectedAction ??
          (navigationBlocker.status === "blocked" ? "back" : null)
        }
        onClose={() => {
          setPendingProtectedAction(null);
          if (navigationBlocker.status === "blocked") {
            navigationBlocker.reset();
          }
        }}
        onConfirm={(action) => void runProtectedAction(action)}
      />
      <ValidationResultsDialog
        result={validationDialogOpen ? validationResult : null}
        stale={validationIsStale}
        onClose={() => setValidationDialogOpen(false)}
        nodeLabels={validationNodeLabels}
        onFocusIssue={focusValidationIssue}
      />
      <PublishChatbotDialog
        open={canManage && publishDialogOpen}
        draftVersion={editor.draft.version}
        pending={publishDraft.isPending}
        onClose={() => setPublishDialogOpen(false)}
        onConfirm={() => void publishEditorDraft()}
      />
      <VersionHistoryPanel
        open={versionsOpen}
        versions={versionsQuery.data ?? []}
        loading={versionsQuery.isLoading}
        error={versionsQuery.isError}
        onClose={() => setVersionsOpen(false)}
        onRetry={() => void versionsQuery.refetch()}
        onPreview={(version) => setPreviewVersion(version)}
      />
      <VersionPreviewDialog
        version={previewVersion}
        onClose={() => setPreviewVersion(null)}
      />
      <ChatbotFlowDeploymentDialog
        flowId={editor.flow.id}
        open={canManage && deploymentOpen}
        deployments={deploymentsQuery.data ?? []}
        versions={versionsQuery.data ?? []}
        addresses={connectedWhatsAppAddresses}
        loading={
          deploymentsQuery.isLoading ||
          versionsQuery.isLoading ||
          addressesQuery.isLoading
        }
        error={
          deploymentsQuery.isError ||
          versionsQuery.isError ||
          addressesQuery.isError
        }
        actionError={activateFlow.isError || deactivateFlow.isError}
        capabilityErrors={
          activateFlow.error instanceof ChatbotPublishValidationError
            ? activateFlow.error.issues
            : undefined
        }
        pending={activateFlow.isPending || deactivateFlow.isPending}
        onClose={() => {
          activateFlow.reset();
          deactivateFlow.reset();
          setDeploymentOpen(false);
        }}
        onRetry={() => {
          void Promise.all([
            deploymentsQuery.refetch(),
            versionsQuery.refetch(),
            addressesQuery.refetch(),
          ]);
        }}
        onActivate={(input) =>
          activateFlow.mutate({
            flowId: editor.flow.id,
            ...input,
          })
        }
        onDeactivate={(organizationAddress) =>
          deactivateFlow.mutate({
            flowId: editor.flow.id,
            organizationAddress,
          })
        }
      />
    </div>
  );
}

function NodeLibrary({
  open,
  onClose,
  onAddNode,
  commands,
  nodes,
  onCommandsChange,
}: {
  open: boolean;
  onClose: () => void;
  onAddNode: (type: ChatbotCoreNodeType) => void;
  commands?: ChatbotFlowCommands;
  nodes: ChatbotFlowNodeType[];
  onCommandsChange: (commands: ChatbotFlowCommands) => void;
}) {
  const { translate: t } = useTranslation();
  const items = [
    {
      type: "start" as const,
      label: t("Inicio"),
      description: t("Punto de entrada único"),
      icon: Play,
      locked: true,
    },
    {
      type: "send_message" as const,
      label: t("Enviar mensaje"),
      description: t("Envía un mensaje de texto"),
      icon: MessageSquareText,
      locked: false,
    },
    {
      type: "interactive_buttons" as const,
      label: t("Botones interactivos"),
      description: t("Ofrece hasta tres respuestas rápidas"),
      icon: MousePointerClick,
      locked: false,
    },
    {
      type: "list_message" as const,
      label: t("Mensaje de lista"),
      description: t("Ofrece un menú de hasta diez opciones"),
      icon: List,
      locked: false,
    },
    {
      type: "collect_input" as const,
      label: t("Recopilar respuesta"),
      description: t("Pregunta y guarda una variable"),
      icon: TextCursorInput,
      locked: false,
    },
    {
      type: "text_menu" as const,
      label: t("Menú de texto"),
      description: t("Muestra opciones numeradas escritas en el chat"),
      icon: List,
      locked: false,
    },
    {
      type: "condition" as const,
      label: t("Condición"),
      description: t("Divide el flujo según una variable"),
      icon: GitBranch,
      locked: false,
    },
    {
      type: "assign_agent" as const,
      label: t("Entrega humana"),
      description: t("Envía la conversación pendiente a una cola"),
      icon: UserRoundCheck,
      locked: false,
    },
    {
      type: "webhook" as const,
      label: t("Webhook / API"),
      description: t("Llama a una API segura y divide por resultado"),
      icon: Webhook,
      locked: false,
    },
    {
      type: "end" as const,
      label: t("Fin"),
      description: t("Finaliza la conversación"),
      icon: CircleStop,
      locked: false,
    },
  ];

  return (
    <aside
      className={`absolute inset-y-0 left-0 z-30 flex w-[260px] shrink-0 flex-col border-r border-border bg-card shadow-xl transition-transform lg:static lg:z-auto lg:translate-x-0 lg:shadow-none ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="flex items-start gap-[8px] border-b border-border p-[15px]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-[7px] text-[13px] font-semibold">
            <Boxes className="h-[16px] w-[16px] text-primary" />
            {t("Biblioteca de nodos")}
          </div>
          <p className="mt-[4px] text-[11px] leading-relaxed text-muted-foreground">
            {t("Arrastrá un nodo al lienzo o hacé clic para agregarlo.")}
          </p>
        </div>
        <button
          type="button"
          aria-label={t("Cerrar panel")}
          className="flex h-[28px] w-[28px] items-center justify-center rounded-md hover:bg-muted lg:hidden"
          onClick={onClose}
        >
          <X className="h-[15px] w-[15px]" />
        </button>
      </div>
      {commands && (
        <div className="space-y-[8px] border-t border-border p-[10px]">
          <div className="text-[11px] font-semibold">
            {t("Comandos globales")}
          </div>
          <div className="grid grid-cols-2 gap-[6px]">
            <label className="text-[9px] text-muted-foreground">
              {t("Menú")}
              <input
                value={commands.main_menu.keyword}
                maxLength={8}
                onChange={(event) =>
                  onCommandsChange({
                    ...commands,
                    main_menu: {
                      ...commands.main_menu,
                      keyword: event.target.value,
                    },
                  })
                }
                className="mt-[3px] h-[30px] w-full rounded border border-border bg-background px-[7px] text-[11px]"
              />
            </label>
            <label className="text-[9px] text-muted-foreground">
              {t("Cerrar")}
              <input
                value={commands.close.keyword}
                maxLength={8}
                onChange={(event) =>
                  onCommandsChange({
                    ...commands,
                    close: { ...commands.close, keyword: event.target.value },
                  })
                }
                className="mt-[3px] h-[30px] w-full rounded border border-border bg-background px-[7px] text-[11px]"
              />
            </label>
          </div>
          <label className="block text-[9px] text-muted-foreground">
            {t("Nodo del menú principal")}
            <select
              value={commands.main_menu.target_node_id}
              onChange={(event) =>
                onCommandsChange({
                  ...commands,
                  main_menu: {
                    ...commands.main_menu,
                    target_node_id: event.target.value,
                  },
                })
              }
              className="mt-[3px] h-[30px] w-full rounded border border-border bg-background px-[7px] text-[10px]"
            >
              {nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {String(node.data.label || node.id)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[9px] text-muted-foreground">
            {t("Mensaje al cerrar")}
            <input
              value={commands.close.message}
              maxLength={CHATBOT_MESSAGE_MAX_LENGTH}
              onChange={(event) =>
                onCommandsChange({
                  ...commands,
                  close: { ...commands.close, message: event.target.value },
                })
              }
              className="mt-[3px] h-[30px] w-full rounded border border-border bg-background px-[7px] text-[10px]"
            />
          </label>
        </div>
      )}
      <div className="space-y-[8px] overflow-y-auto p-[10px]">
        {items.map((item) => (
          <button
            type="button"
            key={item.type}
            draggable={!item.locked}
            disabled={item.locked}
            onDragStart={(event) => {
              event.dataTransfer.setData(CHATBOT_NODE_DRAG_TYPE, item.type);
              event.dataTransfer.effectAllowed = "move";
            }}
            onClick={() => onAddNode(item.type)}
            className="flex w-full items-center gap-[10px] rounded-lg border border-border bg-background/45 p-[10px] text-left transition hover:border-primary/50 hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-65"
          >
            <div className="flex h-[32px] w-[32px] items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <item.icon className="h-[16px] w-[16px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium">{item.label}</div>
              <div className="mt-[1px] text-[10px] text-muted-foreground">
                {item.description}
              </div>
            </div>
            {item.locked ? (
              <LockKeyhole className="h-[13px] w-[13px] text-muted-foreground" />
            ) : (
              <GripVertical className="h-[14px] w-[14px] text-muted-foreground" />
            )}
          </button>
        ))}
      </div>
      <div className="mt-auto space-y-[9px] border-t border-border p-[12px] text-[10px] leading-relaxed text-muted-foreground">
        <div className="flex gap-[7px]">
          <Info className="mt-[1px] h-[13px] w-[13px] shrink-0 text-primary" />
          {t(
            "Inicio es único y está protegido. Guardá el borrador para conservar los cambios.",
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[5px] border-t border-border/70 pt-[9px]">
          <span>
            <kbd className="rounded border border-border bg-muted px-[4px] py-[1px] font-mono">
              Ctrl/⌘ S
            </kbd>{" "}
            {t("Guardar")}
          </span>
          <span>
            <kbd className="rounded border border-border bg-muted px-[4px] py-[1px] font-mono">
              Del
            </kbd>{" "}
            {t("Eliminar")}
          </span>
          <span>
            <kbd className="rounded border border-border bg-muted px-[4px] py-[1px] font-mono">
              Esc
            </kbd>{" "}
            {t("Cerrar")}
          </span>
        </div>
      </div>
    </aside>
  );
}

function TemplateVariableControls({
  availableVariables,
  onInsert,
}: {
  availableVariables: string[];
  onInsert: (variable: string) => void;
}) {
  const { translate: t } = useTranslation();
  const collectedVariables = availableVariables.filter(
    (variable) =>
      !(CHATBOT_SYSTEM_VARIABLES as readonly string[]).includes(variable),
  );

  return (
    <div className="mt-[7px] rounded-lg border border-border bg-muted/25 p-[8px]">
      <div className="flex items-center gap-[5px] text-[10px] font-medium">
        <Braces className="h-[11px] w-[11px] text-primary" />
        {t("Insertar variable")}
      </div>
      <div className="mt-[6px] text-[9px] text-muted-foreground">
        {t("Variables del sistema (solo lectura)")}
      </div>
      <div className="mt-[4px] flex flex-wrap gap-[5px]">
        {CHATBOT_SYSTEM_VARIABLES.map((variable) => (
          <button
            key={variable}
            type="button"
            onClick={() => onInsert(variable)}
            title={t(
              variable === "conversation_id"
                ? "Identificador de la conversación actual, generado por el sistema."
                : "Número de WhatsApp del cliente en formato internacional. En simulación: +923001234567.",
            )}
            className="rounded-md border border-primary/30 bg-primary/5 px-[6px] py-[3px] text-[9px] text-primary hover:bg-primary/10"
          >
            {t(
              variable === "conversation_id"
                ? "ID de la conversación"
                : "Teléfono del cliente",
            )}{" "}
            <span className="font-mono">{`{{${variable}}}`}</span>
          </button>
        ))}
      </div>
      <div className="mt-[6px] text-[9px] text-muted-foreground">
        {t("Variables recopiladas")}
      </div>
      {collectedVariables.length > 0 ? (
        <div className="mt-[6px] flex flex-wrap gap-[5px]">
          {collectedVariables.map((variable) => (
            <button
              key={variable}
              type="button"
              onClick={() => onInsert(variable)}
              className="rounded-md border border-primary/30 bg-primary/5 px-[6px] py-[3px] font-mono text-[9px] text-primary hover:bg-primary/10"
            >
              {`{{${variable}}}`}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-[4px] text-[9px] text-muted-foreground">
          {t("No hay variables disponibles en este punto.")}
        </div>
      )}
      <div className="mt-[5px] text-[9px] leading-relaxed text-muted-foreground">
        {t("Usa variables recopiladas anteriormente con {{variable}}.")}
      </div>
    </div>
  );
}

function appendTemplateVariable(text: string, variable: string) {
  const prefix = text.length > 0 && !/\s$/.test(text) ? `${text} ` : text;
  return insertChatbotTemplateVariable(prefix, variable);
}

function NodeInspector({
  readOnly,
  node,
  validationField,
  open,
  onClose,
  onNodeLabelChange,
  onMessageTextChange,
  onCollectInputChange,
  onTextMenuChange,
  onInteractiveChange,
  handoffAgents,
  routingQueues,
  onHandoffQueueChange,
  webhookCredentials,
  creatingWebhookCredential,
  onWebhookChange,
  onCreateWebhookCredential,
  availableVariables,
  onConditionVariableChange,
  onConditionBranchAdd,
  onConditionBranchChange,
  onConditionBranchRemove,
  onDuplicate,
  onDelete,
  apiRoutes,
}: {
  readOnly: boolean;
  node: ChatbotFlowNodeType | null;
  apiRoutes: ReactNode;
  validationField: string | null;
  open: boolean;
  onClose: () => void;
  onNodeLabelChange: (nodeId: string, label: string) => void;
  onMessageTextChange: (nodeId: string, text: string) => void;
  onCollectInputChange: (
    nodeId: string,
    updates: Record<string, unknown>,
  ) => void;
  onTextMenuChange: (
    nodeId: string,
    updates: Partial<ChatbotNodeConfig>,
  ) => void;
  onInteractiveChange: (
    nodeId: string,
    updates: Partial<ChatbotNodeConfig>,
  ) => void;
  handoffAgents: ChatbotHandoffAgent[];
  routingQueues: RoutingQueueOption[];
  onHandoffQueueChange: (nodeId: string, routingQueueId: string) => void;
  webhookCredentials: ChatbotWebhookCredential[];
  creatingWebhookCredential: boolean;
  onWebhookChange: (
    nodeId: string,
    updates: Partial<ChatbotNodeConfig>,
  ) => void;
  onCreateWebhookCredential: (
    name: string,
    headers: Record<string, string>,
  ) => Promise<ChatbotWebhookCredential>;
  availableVariables: string[];
  onConditionVariableChange: (nodeId: string, variable: string) => void;
  onConditionBranchAdd: (nodeId: string) => void;
  onConditionBranchChange: (
    nodeId: string,
    branchId: string,
    updates: { operator?: ChatbotConditionOperator; value?: string },
  ) => void;
  onConditionBranchRemove: (nodeId: string, branchId: string) => void;
  onDuplicate: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}) {
  const { translate: t } = useTranslation();
  const nodeType = node?.data.node_type ?? t("Nodo");
  const isStart = nodeType === "start";
  const isMessage = nodeType === "send_message";
  const isButtons = nodeType === "interactive_buttons";
  const isListMessage = nodeType === "list_message";
  const isCollectInput = nodeType === "collect_input";
  const isTextMenu = nodeType === "text_menu";
  const isCondition = nodeType === "condition";
  const isAssignAgent = nodeType === "assign_agent";
  const isWebhook = nodeType === "webhook";
  const messageText =
    isMessage && typeof node?.data.config.text === "string"
      ? node.data.config.text
      : "";
  const messageIsEmpty = isMessage && !messageText.trim();

  useEffect(() => {
    if (!node || !validationField) return;
    const timer = window.setTimeout(() => {
      const elements = [
        ...document.querySelectorAll<HTMLElement>(
          "aside [data-validation-path], aside [data-validation-field]",
        ),
      ];
      const field = findChatbotValidationField(elements, validationField);
      field?.scrollIntoView({ behavior: "smooth", block: "center" });
      (
        field?.querySelector<HTMLElement>("input, textarea, select, button") ??
        field
      )?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [node, validationField]);

  return (
    <aside
      className={`absolute inset-y-0 right-0 z-30 flex w-[290px] shrink-0 flex-col border-l border-border bg-card shadow-xl transition-transform lg:static lg:z-auto lg:translate-x-0 lg:shadow-none ${
        open ? "translate-x-0" : "translate-x-full"
      }`}
    >
      <div className="flex items-center gap-[8px] border-b border-border p-[15px]">
        <PanelRight className="h-[16px] w-[16px] text-primary" />
        <div className="flex-1 text-[13px] font-semibold">{t("Inspector")}</div>
        <button
          type="button"
          aria-label={t("Cerrar panel")}
          className="flex h-[28px] w-[28px] items-center justify-center rounded-md hover:bg-muted lg:hidden"
          onClick={onClose}
        >
          <X className="h-[15px] w-[15px]" />
        </button>
      </div>
      {node ? (
        <fieldset
          disabled={readOnly}
          className="min-w-0 flex-1 space-y-[14px] overflow-y-auto p-[15px]"
        >
          <div>
            <label className="block">
              <span className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                {t("Nombre del nodo")}
              </span>
              <input
                value={
                  typeof node.data.label === "string" ? node.data.label : ""
                }
                maxLength={CHATBOT_NODE_LABEL_MAX_LENGTH}
                onChange={(event) =>
                  onNodeLabelChange(node.id, event.target.value)
                }
                placeholder={node.id}
                className="mt-[5px] w-full rounded-lg border border-border bg-background px-[10px] py-[8px] text-[13px] font-medium outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>
          </div>
          <dl className="grid grid-cols-2 gap-[8px] rounded-lg border border-border bg-background/45 p-[10px] text-[11px]">
            <div>
              <dt className="text-muted-foreground">{t("Tipo")}</dt>
              <dd className="mt-[2px] truncate font-medium">{nodeType}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("Posición")}</dt>
              <dd className="mt-[2px] font-medium">
                {Math.round(node.position.x)}, {Math.round(node.position.y)}
              </dd>
            </div>
          </dl>
          <div>
            {isMessage ? (
              <label className="block" data-validation-field="text">
                <span className="text-[11px] font-medium">
                  {t("Texto del mensaje")}
                </span>
                <ChatbotValidationField path={["text"]}>
                  <textarea
                    value={messageText}
                    maxLength={CHATBOT_MESSAGE_MAX_LENGTH}
                    rows={7}
                    aria-invalid={messageIsEmpty}
                    onChange={(event) =>
                      onMessageTextChange(node.id, event.target.value)
                    }
                    placeholder={t(
                      "Escribí el mensaje que recibirá el contacto",
                    )}
                    className={`mt-[6px] w-full resize-y rounded-lg border bg-background px-[10px] py-[9px] text-[12px] leading-relaxed outline-none transition focus:ring-2 focus:ring-primary/20 ${
                      messageIsEmpty
                        ? "border-destructive"
                        : "border-border focus:border-primary"
                    }`}
                  />
                </ChatbotValidationField>
                <TemplateVariableControls
                  availableVariables={availableVariables}
                  onInsert={(variable) =>
                    onMessageTextChange(
                      node.id,
                      appendTemplateVariable(messageText, variable),
                    )
                  }
                />
                <span className="mt-[4px] flex justify-between gap-[8px] text-[10px]">
                  <span
                    className={
                      messageIsEmpty
                        ? "text-destructive"
                        : "text-muted-foreground"
                    }
                  >
                    {messageIsEmpty
                      ? t("El mensaje es obligatorio")
                      : t("Mensaje listo")}
                  </span>
                  <span className="text-muted-foreground">
                    {messageText.length}/{CHATBOT_MESSAGE_MAX_LENGTH}
                  </span>
                </span>
              </label>
            ) : isCollectInput ? (
              <CollectInputInspector
                node={node}
                availableVariables={availableVariables}
                onChange={(updates) => onCollectInputChange(node.id, updates)}
              />
            ) : isTextMenu ? (
              <TextMenuInspector
                node={node}
                availableVariables={availableVariables}
                onChange={(updates) => onTextMenuChange(node.id, updates)}
              />
            ) : isButtons ? (
              <InteractiveButtonsInspector
                node={node}
                availableVariables={availableVariables}
                onChange={(updates) => onInteractiveChange(node.id, updates)}
              />
            ) : isListMessage ? (
              <ListMessageInspector
                node={node}
                availableVariables={availableVariables}
                onChange={(updates) => onInteractiveChange(node.id, updates)}
              />
            ) : isAssignAgent ? (
              <HumanHandoffInspector
                node={node}
                agents={handoffAgents}
                queues={routingQueues}
                onChange={(updates) => onInteractiveChange(node.id, updates)}
                onQueueChange={(routingQueueId) =>
                  onHandoffQueueChange(node.id, routingQueueId)
                }
              />
            ) : isWebhook ? (
              <WebhookInspector
                key={node.id}
                routes={apiRoutes}
                node={node}
                credentials={webhookCredentials}
                creatingCredential={creatingWebhookCredential}
                availableVariables={availableVariables}
                onChange={(updates) => onWebhookChange(node.id, updates)}
                onCreateCredential={onCreateWebhookCredential}
                readOnly={readOnly}
              />
            ) : isCondition ? (
              <ConditionInspector
                node={node}
                availableVariables={availableVariables}
                onVariableChange={(variable) =>
                  onConditionVariableChange(node.id, variable)
                }
                onBranchAdd={() => onConditionBranchAdd(node.id)}
                onBranchChange={(branchId, updates) =>
                  onConditionBranchChange(node.id, branchId, updates)
                }
                onBranchRemove={(branchId) =>
                  onConditionBranchRemove(node.id, branchId)
                }
              />
            ) : (
              <p className="rounded-lg bg-muted/45 p-[10px] text-[11px] leading-relaxed text-muted-foreground">
                {isStart
                  ? t(
                      "Inicio recibe la conversación y debe conectarse con un único paso siguiente.",
                    )
                  : t(
                      "Fin completa la conversación y no permite conexiones salientes.",
                    )}
              </p>
            )}
          </div>
          {!readOnly && !isStart && (
            <div className="grid grid-cols-2 gap-[8px] border-t border-border pt-[14px]">
              <button
                type="button"
                className="flex items-center justify-center gap-[6px] rounded-lg border border-border px-[9px] py-[8px] text-[11px] font-medium hover:bg-muted"
                onClick={() => onDuplicate(node.id)}
              >
                <Copy className="h-[13px] w-[13px]" />
                {t("Duplicar")}
              </button>
              <button
                type="button"
                className="flex items-center justify-center gap-[6px] rounded-lg border border-destructive/35 px-[9px] py-[8px] text-[11px] font-medium text-destructive hover:bg-destructive/10"
                onClick={() => onDelete(node.id)}
              >
                <Trash2 className="h-[13px] w-[13px]" />
                {t("Eliminar")}
              </button>
            </div>
          )}
        </fieldset>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center p-[24px] text-center">
          <MousePointer2 className="h-[24px] w-[24px] text-muted-foreground" />
          <div className="mt-[10px] text-[12px] font-medium">
            {t("Seleccioná un nodo")}
          </div>
          <p className="mt-[4px] text-[11px] leading-relaxed text-muted-foreground">
            {t("Sus datos básicos aparecerán en este panel.")}
          </p>
        </div>
      )}
    </aside>
  );
}

function HumanHandoffInspector({
  node,
  agents,
  queues,
  onQueueChange,
  onChange,
}: {
  node: ChatbotFlowNodeType;
  agents: ChatbotHandoffAgent[];
  queues: RoutingQueueOption[];
  onQueueChange: (routingQueueId: string) => void;
  onChange: (updates: Partial<ChatbotNodeConfig>) => void;
}) {
  const { translate: t } = useTranslation();
  const agentId =
    typeof node.data.config.agent_id === "string"
      ? node.data.config.agent_id
      : "";
  const routingQueueId =
    typeof node.data.config.routing_queue_id === "string"
      ? node.data.config.routing_queue_id
      : "";
  const selectedAgentAvailable = agents.some((agent) => agent.id === agentId);
  const selectedQueueAvailable = queues.some(
    (queue) => queue.id === routingQueueId,
  );
  const legacyAgent = agents.find((agent) => agent.id === agentId);

  return (
    <div className="space-y-[8px]">
      <label className="block">
        <span className="text-[11px] font-medium">{t("Cola de destino")}</span>
        <ChatbotValidationField path={["routing_queue_id"]} counter>
          <select
            value={selectedQueueAvailable ? routingQueueId : ""}
            aria-invalid={!selectedQueueAvailable}
            onChange={(event) => onQueueChange(event.target.value)}
            className={`mt-[6px] h-[38px] w-full rounded-lg border bg-background px-[9px] text-[11px] outline-none focus:ring-2 focus:ring-primary/20 ${
              selectedQueueAvailable
                ? "border-border focus:border-primary"
                : "border-destructive"
            }`}
          >
            <option value="">{t("Seleccioná una cola")}</option>
            {queues.map((queue) => (
              <option key={queue.id} value={queue.id}>
                {queue.name}
              </option>
            ))}
          </select>
        </ChatbotValidationField>
      </label>
      {agentId && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-[9px] text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
          {t("Destino heredado")}: {legacyAgent?.name ?? agentId}.{" "}
          {t("Seleccioná una cola para actualizar este nodo.")}
        </div>
      )}
      <label className="block" data-validation-field="acknowledgment_text">
        <span className="text-[11px] font-medium">
          {t("Mensaje personalizado de soporte (opcional)")}
        </span>
        <ChatbotValidationField path={["acknowledgment_text"]} counter>
          <textarea
            value={node.data.config.acknowledgment_text ?? ""}
            maxLength={4096}
            rows={3}
            placeholder={t("Usar el mensaje predeterminado de Configuración")}
            onChange={(event) =>
              onChange({
                acknowledgment_text: event.target.value.trim()
                  ? event.target.value
                  : undefined,
              })
            }
            className="mt-[6px] w-full rounded-lg border border-border bg-background p-[9px] text-[11px] outline-none focus:ring-2 focus:ring-primary/20"
          />
        </ChatbotValidationField>
        <span className="block text-[10px] text-muted-foreground">
          {t(
            "Dejalo vacío para usar Configuración. Fuera de horario o sin agentes disponibles se usa el mensaje correspondiente de soporte.",
          )}
        </span>
      </label>
      <p
        className={`text-[10px] leading-relaxed ${
          selectedQueueAvailable || selectedAgentAvailable
            ? "text-muted-foreground"
            : "text-destructive"
        }`}
      >
        {queues.length === 0
          ? t("Creá una cola activa en Configuración antes de publicar.")
          : selectedQueueAvailable
            ? t(
                "La automatización terminará y la conversación quedará pendiente y sin asignar en esta cola.",
              )
            : selectedAgentAvailable
              ? t(
                  "Este flujo publicado conserva temporalmente su asignación heredada.",
                )
              : t("Seleccioná una cola de destino activa.")}
      </p>
    </div>
  );
}

function WebhookInspector({
  node,
  credentials,
  creatingCredential,
  availableVariables,
  onChange,
  onCreateCredential,
  routes,
  readOnly,
}: {
  node: ChatbotFlowNodeType;
  routes: ReactNode;
  readOnly: boolean;
  credentials: ChatbotWebhookCredential[];
  creatingCredential: boolean;
  availableVariables: string[];
  onChange: (updates: Partial<ChatbotNodeConfig>) => void;
  onCreateCredential: (
    name: string,
    headers: Record<string, string>,
  ) => Promise<ChatbotWebhookCredential>;
}) {
  const { translate: t } = useTranslation();
  const config = node.data.config;
  const headers = config.headers ?? [];
  const mappings = config.response_mappings ?? [];
  const fields = readApiRequestFields(config.body_template);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const advanced = showAdvanced || fields === null;
  const [credentialName, setCredentialName] = useState("");
  const [credentialKind, setCredentialKind] =
    useState<CredentialKind>("api_key");
  const [credentialHeader, setCredentialHeader] = useState("X-Api-Key");
  const [credentialValue, setCredentialValue] = useState("");
  const [credentialError, setCredentialError] = useState(false);

  const createCredential = async () => {
    if (
      !credentialName.trim() ||
      (credentialKind !== "bearer" && !credentialHeader.trim()) ||
      !credentialValue
    ) {
      setCredentialError(true);
      return;
    }
    try {
      const credential = await onCreateCredential(
        credentialName.trim(),
        buildApiCredentialHeaders(
          credentialKind,
          credentialHeader,
          credentialValue,
        ),
      );
      onChange({ secret_id: credential.id });
      setCredentialName("");
      setCredentialValue("");
      setCredentialError(false);
    } catch {
      setCredentialError(true);
    }
  };

  return (
    <div className="space-y-[14px]">
      <div className="flex gap-2" aria-label={t("Modo del editor API")}>
        <button
          type="button"
          aria-pressed={!advanced}
          disabled={fields === null}
          onClick={() => setShowAdvanced(false)}
          className={`flex-1 rounded-lg border px-2 py-2 text-xs disabled:opacity-50 ${!advanced ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
        >
          {t("Guiado")}
        </button>
        <button
          type="button"
          aria-pressed={advanced}
          onClick={() => setShowAdvanced(true)}
          className={`flex-1 rounded-lg border px-2 py-2 text-xs ${advanced ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
        >
          {t("Avanzado")}
        </button>
      </div>
      {fields === null && (
        <p className="text-[11px] text-muted-foreground">
          {t(
            "Este cuerpo usa JSON avanzado. Se conserva sin cambios; editá los objetos anidados o expresiones en modo Avanzado.",
          )}
        </p>
      )}
      <h3 className="text-xs font-semibold">{t("1. Conexión API")}</h3>
      <div className="grid grid-cols-[90px_1fr] gap-[8px]">
        <label>
          <span className="text-[10px] font-medium">{t("Método")}</span>
          <ChatbotValidationField path={["method"]}>
            <select
              value={config.method ?? "POST"}
              onChange={(event) =>
                onChange({
                  method: event.target.value as ChatbotNodeConfig["method"],
                })
              }
              className="mt-[5px] h-[36px] w-full rounded-lg border border-border bg-background px-[8px] text-[11px]"
            >
              {["GET", "POST", "PUT", "PATCH", "DELETE"].map((method) => (
                <option key={method}>{method}</option>
              ))}
            </select>
          </ChatbotValidationField>
        </label>
        <label>
          <span className="text-[10px] font-medium">{t("URL HTTPS")}</span>
          <ChatbotValidationField path={["url"]}>
            <input
              value={config.url ?? ""}
              maxLength={2048}
              onChange={(event) => onChange({ url: event.target.value })}
              placeholder="https://api.example.com/..."
              className="mt-[5px] h-[36px] w-full rounded-lg border border-border bg-background px-[8px] text-[11px]"
            />
          </ChatbotValidationField>
        </label>
      </div>
      <TemplateVariableControls
        availableVariables={availableVariables}
        onInsert={(variable) =>
          onChange({
            url: appendTemplateVariable(config.url ?? "", variable),
          })
        }
      />

      <div className="space-y-[7px] rounded-lg border border-border p-[9px]">
        <label className="block">
          <span className="text-[10px] font-medium">
            {t("Credencial protegida")}
          </span>
          <ChatbotValidationField path={["secret_id"]}>
            <select
              value={config.secret_id ?? ""}
              onChange={(event) =>
                onChange({ secret_id: event.target.value || undefined })
              }
              className="mt-[5px] h-[34px] w-full rounded-md border border-border bg-background px-[7px] text-[10px]"
            >
              <option value="">{t("Sin credencial")}</option>
              {credentials.map((credential) => (
                <option key={credential.id} value={credential.id}>
                  {credential.name}
                </option>
              ))}
            </select>
          </ChatbotValidationField>
        </label>
        <p className="text-[11px] text-muted-foreground">
          {t(
            "La credencial guardada incluye cómo enviar la clave. Se agrega en el servidor y no se guarda en el flujo.",
          )}
        </p>
        {!readOnly && (
          <details>
            <summary className="cursor-pointer text-[10px] font-medium text-primary">
              {t("Crear credencial")}
            </summary>
            <div className="mt-[7px] space-y-[5px]">
              <input
                value={credentialName}
                aria-label={t("Nombre")}
                onChange={(event) => setCredentialName(event.target.value)}
                placeholder={t("Nombre")}
                className="h-[32px] w-full rounded-md border border-border bg-background px-[7px] text-[10px]"
              />
              <label className="block text-xs">
                {t("Enviar credencial como")}
                <select
                  value={credentialKind}
                  onChange={(event) =>
                    setCredentialKind(event.target.value as CredentialKind)
                  }
                  className="mt-1 h-[32px] w-full rounded-md border border-border bg-background px-[7px] text-[10px]"
                >
                  <option value="api_key">{t("Clave API")}</option>
                  <option value="bearer">{t("Token Bearer")}</option>
                  {(advanced || credentialKind === "custom") && (
                    <option value="custom">
                      {t("Encabezado personalizado")}
                    </option>
                  )}
                </select>
              </label>
              {credentialKind !== "bearer" && (
                <label className="block text-xs">
                  {t("Nombre del encabezado")}
                  <input
                    value={credentialHeader}
                    onChange={(event) =>
                      setCredentialHeader(event.target.value)
                    }
                    placeholder="X-Api-Key"
                    className="mt-1 h-[32px] w-full rounded-md border border-border bg-background px-[7px] text-[10px]"
                  />
                </label>
              )}
              <input
                type="password"
                autoComplete="new-password"
                value={credentialValue}
                aria-label={t("Valor secreto")}
                onChange={(event) => setCredentialValue(event.target.value)}
                placeholder={t("Valor secreto")}
                className="h-[32px] w-full rounded-md border border-border bg-background px-[7px] text-[10px]"
              />
              <button
                type="button"
                disabled={creatingCredential}
                onClick={() => void createCredential()}
                className="h-[32px] w-full rounded-md bg-primary text-[10px] font-semibold text-primary-foreground disabled:opacity-50"
              >
                {creatingCredential ? t("Guardando") : t("Guardar credencial")}
              </button>
              {credentialError && (
                <p className="text-[9px] text-destructive">
                  {t("No se pudo guardar la credencial.")}
                </p>
              )}
            </div>
          </details>
        )}
      </div>

      {advanced && (
        <div className="grid grid-cols-2 gap-[8px]">
          <label>
            <span className="text-[10px] font-medium">
              {t("Tiempo límite")}
            </span>
            <ChatbotValidationField path={["timeout_ms"]}>
              <select
                value={config.timeout_ms ?? 3000}
                onChange={(event) =>
                  onChange({ timeout_ms: Number(event.target.value) })
                }
                className="mt-[5px] h-[36px] w-full rounded-lg border border-border bg-background px-[8px] text-[11px]"
              >
                {[1000, 3000, 5000, 10000].map((timeout) => (
                  <option key={timeout} value={timeout}>
                    {timeout / 1000}s
                  </option>
                ))}
              </select>
            </ChatbotValidationField>
          </label>
          <label>
            <span className="text-[10px] font-medium">{t("Reintentos")}</span>
            <ChatbotValidationField path={["retry_count"]}>
              <select
                value={config.retry_count ?? 0}
                onChange={(event) =>
                  onChange({ retry_count: Number(event.target.value) })
                }
                className="mt-[5px] h-[36px] w-full rounded-lg border border-border bg-background px-[8px] text-[11px]"
              >
                {[0, 1, 2].map((retry) => (
                  <option key={retry} value={retry}>
                    {retry}
                  </option>
                ))}
              </select>
            </ChatbotValidationField>
          </label>
        </div>
      )}

      {!["GET", "DELETE"].includes(config.method ?? "POST") &&
        (advanced ? (
          <label className="block">
            <span className="text-[10px] font-medium">{t("Cuerpo JSON")}</span>
            <ChatbotValidationField path={["body_template"]} counter>
              <textarea
                value={config.body_template ?? ""}
                rows={4}
                maxLength={16384}
                onChange={(event) =>
                  onChange({ body_template: event.target.value })
                }
                className="mt-[5px] w-full rounded-lg border border-border bg-background px-[8px] py-[7px] font-mono text-[10px]"
              />
            </ChatbotValidationField>
            <TemplateVariableControls
              availableVariables={availableVariables}
              onInsert={(variable) =>
                onChange({
                  body_template: appendTemplateVariable(
                    config.body_template ?? "",
                    variable,
                  ),
                })
              }
            />
          </label>
        ) : (
          <ChatbotApiRequestFields
            fields={fields ?? []}
            variables={availableVariables}
            onChange={(body_template) => onChange({ body_template })}
          />
        ))}

      {advanced && (
        <div className="space-y-[7px]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium">
              {t("Encabezados públicos")}
            </span>
            <button
              type="button"
              className="text-[10px] font-medium text-primary"
              onClick={() =>
                onChange({
                  headers: [...headers, { name: "X-Header", value: "" }],
                })
              }
            >
              + {t("Agregar")}
            </button>
          </div>
          {headers.map((header, index) => (
            <div
              key={`${index}-${header.name}`}
              className="grid grid-cols-2 gap-[5px]"
            >
              <ChatbotValidationField path={["headers", index, "name"]}>
                <input
                  value={header.name}
                  onChange={(event) =>
                    onChange({
                      headers: headers.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, name: event.target.value }
                          : item,
                      ),
                    })
                  }
                  className="h-[32px] rounded-md border border-border bg-background px-[7px] text-[10px]"
                />
              </ChatbotValidationField>
              <div className="flex gap-[4px]">
                <ChatbotValidationField path={["headers", index, "value"]}>
                  <input
                    value={header.value}
                    onChange={(event) =>
                      onChange({
                        headers: headers.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, value: event.target.value }
                            : item,
                        ),
                      })
                    }
                    className="h-[32px] min-w-0 flex-1 rounded-md border border-border bg-background px-[7px] text-[10px]"
                  />
                </ChatbotValidationField>
                <button
                  type="button"
                  aria-label={t("Eliminar")}
                  onClick={() =>
                    onChange({
                      headers: headers.filter(
                        (_, itemIndex) => itemIndex !== index,
                      ),
                    })
                  }
                  className="text-destructive"
                >
                  <X className="h-[13px] w-[13px]" />
                </button>
              </div>
            </div>
          ))}
          <p className="text-[9px] leading-relaxed text-muted-foreground">
            {t(
              "Authorization, cookies y claves API deben guardarse como credenciales protegidas.",
            )}
          </p>
        </div>
      )}

      <h3 className="text-xs font-semibold">{t("3. Respuesta y mensaje")}</h3>
      <ChatbotResponseMappings
        key={node.id}
        mappings={mappings}
        guided={!advanced}
        onChange={(response_mappings) => onChange({ response_mappings })}
      />
      <p className="rounded-lg bg-muted p-2 text-[11px] text-muted-foreground">
        {t(
          "Guardá la respuesta en una variable y usala en el siguiente nodo Mensaje. Conectá las salidas Éxito y Error a los pasos correspondientes.",
        )}
      </p>
      {routes}

      <p className="rounded-lg bg-cyan-500/10 p-[8px] text-[9px] leading-relaxed text-cyan-700 dark:text-cyan-300">
        {t(
          "El simulador usa una respuesta falsa; nunca llama a esta URL. En producción se bloquean redes privadas, redirecciones inseguras y respuestas grandes.",
        )}
      </p>
    </div>
  );
}

function InteractiveButtonsInspector({
  node,
  availableVariables,
  onChange,
}: {
  node: ChatbotFlowNodeType;
  availableVariables: string[];
  onChange: (updates: Partial<ChatbotNodeConfig>) => void;
}) {
  const { translate: t } = useTranslation();
  const body =
    typeof node.data.config.body === "string" ? node.data.config.body : "";
  const buttons = node.data.config.buttons ?? [];

  const updateButton = (
    buttonId: string,
    updates: Partial<ChatbotReplyButton>,
  ) => {
    onChange({
      buttons: buttons.map((button) =>
        button.id === buttonId ? { ...button, ...updates } : button,
      ),
    });
  };

  return (
    <div className="space-y-[14px]">
      <label className="block">
        <span className="text-[11px] font-medium">
          {t("Texto del mensaje")}
        </span>
        <ChatbotValidationField path={["body"]}>
          <textarea
            value={body}
            rows={4}
            maxLength={CHATBOT_INTERACTIVE_BODY_MAX_LENGTH}
            aria-invalid={!body.trim()}
            onChange={(event) => onChange({ body: event.target.value })}
            placeholder={t("Elegí una opción para continuar")}
            className={`mt-[6px] w-full resize-y rounded-lg border bg-background px-[10px] py-[9px] text-[11px] leading-relaxed outline-none ${
              body.trim()
                ? "border-border focus:border-primary"
                : "border-destructive"
            }`}
          />
        </ChatbotValidationField>
        <TemplateVariableControls
          availableVariables={availableVariables}
          onInsert={(variable) =>
            onChange({ body: appendTemplateVariable(body, variable) })
          }
        />
        <span className="mt-[4px] flex justify-between text-[10px] text-muted-foreground">
          <span className={!body.trim() ? "text-destructive" : ""}>
            {!body.trim() ? t("El mensaje es obligatorio") : t("Mensaje listo")}
          </span>
          <span>
            {body.length}/{CHATBOT_INTERACTIVE_BODY_MAX_LENGTH}
          </span>
        </span>
      </label>

      <div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium">{t("Botones")}</span>
          <span className="text-[10px] text-muted-foreground">
            {buttons.length}/{CHATBOT_REPLY_BUTTON_MAX_COUNT}
          </span>
        </div>
        <div className="mt-[7px] space-y-[8px]">
          <ChatbotValidationMessages path={["buttons"]} />
          {buttons.map((button, index) => (
            <div
              key={button.id}
              className="rounded-lg border border-border bg-background/45 p-[8px]"
            >
              <div className="flex gap-[6px]">
                <ChatbotValidationField path={["buttons", index, "title"]}>
                  <input
                    value={button.title}
                    maxLength={CHATBOT_REPLY_BUTTON_TITLE_MAX_LENGTH}
                    aria-invalid={
                      !button.title.trim() ||
                      button.title.length >
                        CHATBOT_REPLY_BUTTON_TITLE_MAX_LENGTH
                    }
                    placeholder={`${t("Botón")} ${index + 1}`}
                    onChange={(event) =>
                      updateButton(button.id, { title: event.target.value })
                    }
                    className={`h-[34px] min-w-0 flex-1 rounded-lg border bg-background px-[9px] text-[11px] ${
                      button.title.trim() &&
                      button.title.length <=
                        CHATBOT_REPLY_BUTTON_TITLE_MAX_LENGTH
                        ? "border-border"
                        : "border-destructive"
                    }`}
                  />
                </ChatbotValidationField>
                <button
                  type="button"
                  title={t("Eliminar botón")}
                  aria-label={t("Eliminar botón")}
                  disabled={buttons.length <= 1}
                  onClick={() =>
                    onChange({
                      buttons: buttons.filter(
                        (candidate) => candidate.id !== button.id,
                      ),
                    })
                  }
                  className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/10 disabled:opacity-35"
                >
                  <Trash2 className="h-[13px] w-[13px]" />
                </button>
              </div>
              <div className="mt-[3px] text-right text-[9px] text-muted-foreground">
                {button.title.length}/{CHATBOT_REPLY_BUTTON_TITLE_MAX_LENGTH}
              </div>
              <ChatbotValidationMessages path={["buttons", index, "id"]} />
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={buttons.length >= CHATBOT_REPLY_BUTTON_MAX_COUNT}
          onClick={() =>
            onChange({
              buttons: [
                ...buttons,
                createChatbotReplyButton(`${t("Botón")} ${buttons.length + 1}`),
              ],
            })
          }
          className="mt-[8px] flex h-[34px] w-full items-center justify-center gap-[6px] rounded-lg border border-dashed border-primary/45 text-[11px] text-primary hover:bg-primary/8 disabled:opacity-40"
        >
          <Plus className="h-[13px] w-[13px]" />
          {t("Agregar botón")}
        </button>
      </div>
    </div>
  );
}

function ListMessageInspector({
  node,
  availableVariables,
  onChange,
}: {
  node: ChatbotFlowNodeType;
  availableVariables: string[];
  onChange: (updates: Partial<ChatbotNodeConfig>) => void;
}) {
  const { translate: t } = useTranslation();
  const body =
    typeof node.data.config.body === "string" ? node.data.config.body : "";
  const buttonText =
    typeof node.data.config.button_text === "string"
      ? node.data.config.button_text
      : "";
  const sections = node.data.config.sections ?? [];
  const rowTitleLimit = getChatbotListRowTitleLimit(
    node.data.config.render_as_buttons,
  );
  const rowCount = sections.reduce(
    (total, section) => total + section.rows.length,
    0,
  );

  const updateSections = (nextSections: ChatbotListSection[]) =>
    onChange({ sections: nextSections });
  const updateSection = (
    sectionId: string,
    updater: (section: ChatbotListSection) => ChatbotListSection,
  ) =>
    updateSections(
      sections.map((section) =>
        section.id === sectionId ? updater(section) : section,
      ),
    );

  return (
    <div className="space-y-[14px]">
      <label className="block">
        <span className="text-[11px] font-medium">
          {t("Texto del mensaje")}
        </span>
        <ChatbotValidationField path={["body"]}>
          <textarea
            value={body}
            rows={4}
            maxLength={CHATBOT_INTERACTIVE_BODY_MAX_LENGTH}
            aria-invalid={!body.trim()}
            onChange={(event) => onChange({ body: event.target.value })}
            placeholder={t("Elegí una opción de la lista")}
            className={`mt-[6px] w-full resize-y rounded-lg border bg-background px-[10px] py-[9px] text-[11px] leading-relaxed ${
              body.trim() ? "border-border" : "border-destructive"
            }`}
          />
        </ChatbotValidationField>
        <TemplateVariableControls
          availableVariables={availableVariables}
          onInsert={(variable) =>
            onChange({ body: appendTemplateVariable(body, variable) })
          }
        />
        <span className="mt-[3px] block text-right text-[9px] text-muted-foreground">
          {body.length}/{CHATBOT_INTERACTIVE_BODY_MAX_LENGTH}
        </span>
      </label>

      <label className="flex items-center gap-2 text-[11px]">
        <input
          type="checkbox"
          checked={node.data.config.render_as_buttons === true}
          onChange={(event) =>
            onChange({ render_as_buttons: event.target.checked })
          }
        />
        {t("Mostrar como botones")}
      </label>

      <label className="block">
        <span className="text-[11px] font-medium">
          {t("Texto del botón para abrir la lista")}
        </span>
        <span className="mb-2 block text-[10px] text-muted-foreground">
          {t(
            "Títulos: 20 caracteres como botones; 24 en una lista normal. El texto existente nunca se acorta automáticamente.",
          )}
        </span>
        <ChatbotValidationField path={["button_text"]}>
          <input
            value={buttonText}
            maxLength={CHATBOT_LIST_BUTTON_TEXT_MAX_LENGTH}
            aria-invalid={!buttonText.trim()}
            onChange={(event) => onChange({ button_text: event.target.value })}
            placeholder={t("Ver opciones")}
            className={`mt-[6px] h-[36px] w-full rounded-lg border bg-background px-[9px] text-[11px] ${
              buttonText.trim() ? "border-border" : "border-destructive"
            }`}
          />
        </ChatbotValidationField>
        <span className="mt-[3px] block text-right text-[9px] text-muted-foreground">
          {buttonText.length}/{CHATBOT_LIST_BUTTON_TEXT_MAX_LENGTH}
        </span>
      </label>

      <div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium">
            {t("Secciones y opciones")}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {rowCount}/{CHATBOT_LIST_MAX_ROWS}
          </span>
        </div>
        <div className="mt-[7px] space-y-[9px]">
          <ChatbotValidationMessages path={["sections"]} />
          {sections.map((section, sectionIndex) => (
            <div
              key={section.id}
              className="rounded-lg border border-border bg-background/45 p-[8px]"
            >
              <div className="flex gap-[6px]">
                <ChatbotValidationField
                  path={["sections", sectionIndex, "title"]}
                  counter
                >
                  <input
                    value={section.title}
                    maxLength={CHATBOT_LIST_SECTION_TITLE_MAX_LENGTH}
                    aria-invalid={!section.title.trim()}
                    placeholder={`${t("Sección")} ${sectionIndex + 1}`}
                    onChange={(event) =>
                      updateSection(section.id, (current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    className={`h-[32px] min-w-0 flex-1 rounded-md border bg-background px-[8px] text-[10px] font-medium ${
                      section.title.trim()
                        ? "border-border"
                        : "border-destructive"
                    }`}
                  />
                </ChatbotValidationField>
                <button
                  type="button"
                  title={t("Eliminar sección")}
                  aria-label={t("Eliminar sección")}
                  disabled={sections.length <= 1}
                  onClick={() =>
                    updateSections(
                      sections.filter(
                        (candidate) => candidate.id !== section.id,
                      ),
                    )
                  }
                  className="flex h-[32px] w-[32px] items-center justify-center rounded-md text-destructive hover:bg-destructive/10 disabled:opacity-35"
                >
                  <Trash2 className="h-[12px] w-[12px]" />
                </button>
              </div>

              <div className="mt-[7px] space-y-[7px]">
                <ChatbotValidationMessages
                  path={["sections", sectionIndex, "rows"]}
                />
                {section.rows.map((row, rowIndex) => (
                  <div
                    key={row.id}
                    className="rounded-md border border-dashed border-border p-[7px]"
                  >
                    <div className="flex gap-[5px]">
                      <ChatbotValidationField
                        path={[
                          "sections",
                          sectionIndex,
                          "rows",
                          rowIndex,
                          "title",
                        ]}
                      >
                        <input
                          value={row.title}
                          maxLength={rowTitleLimit}
                          aria-invalid={
                            !row.title.trim() ||
                            row.title.length > rowTitleLimit
                          }
                          placeholder={`${t("Opción")} ${rowIndex + 1}`}
                          onChange={(event) =>
                            updateSection(section.id, (current) => ({
                              ...current,
                              rows: current.rows.map((candidate) =>
                                candidate.id === row.id
                                  ? { ...candidate, title: event.target.value }
                                  : candidate,
                              ),
                            }))
                          }
                          className={`h-[31px] min-w-0 flex-1 rounded-md border bg-background px-[8px] text-[10px] ${
                            row.title.trim() &&
                            row.title.length <= rowTitleLimit
                              ? "border-border"
                              : "border-destructive"
                          }`}
                        />
                      </ChatbotValidationField>
                      <button
                        type="button"
                        title={t("Eliminar opción")}
                        aria-label={t("Eliminar opción")}
                        disabled={rowCount <= 1}
                        onClick={() => {
                          if (section.rows.length === 1) {
                            updateSections(
                              sections.filter(
                                (candidate) => candidate.id !== section.id,
                              ),
                            );
                          } else {
                            updateSection(section.id, (current) => ({
                              ...current,
                              rows: current.rows.filter(
                                (candidate) => candidate.id !== row.id,
                              ),
                            }));
                          }
                        }}
                        className="flex h-[31px] w-[31px] items-center justify-center rounded-md text-destructive hover:bg-destructive/10 disabled:opacity-35"
                      >
                        <Trash2 className="h-[12px] w-[12px]" />
                      </button>
                    </div>
                    <ChatbotValidationMessages
                      path={["sections", sectionIndex, "rows", rowIndex, "id"]}
                    />
                    <span
                      className={`mt-1 block text-right text-[9px] ${row.title.length > rowTitleLimit ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {row.title.length}/{rowTitleLimit}
                    </span>
                    <ChatbotValidationField
                      path={[
                        "sections",
                        sectionIndex,
                        "rows",
                        rowIndex,
                        "description",
                      ]}
                      counter
                    >
                      <input
                        value={row.description ?? ""}
                        maxLength={CHATBOT_LIST_ROW_DESCRIPTION_MAX_LENGTH}
                        placeholder={t("Descripción opcional")}
                        onChange={(event) =>
                          updateSection(section.id, (current) => ({
                            ...current,
                            rows: current.rows.map((candidate) =>
                              candidate.id === row.id
                                ? {
                                    ...candidate,
                                    description: event.target.value,
                                  }
                                : candidate,
                            ),
                          }))
                        }
                        className="mt-[5px] h-[29px] w-full rounded-md border border-border bg-background px-[8px] text-[9px]"
                      />
                    </ChatbotValidationField>
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={rowCount >= CHATBOT_LIST_MAX_ROWS}
                onClick={() =>
                  updateSection(section.id, (current) => ({
                    ...current,
                    rows: [...current.rows, createChatbotListRow()],
                  }))
                }
                className="mt-[7px] flex h-[30px] w-full items-center justify-center gap-[5px] rounded-md border border-dashed border-primary/40 text-[10px] text-primary disabled:opacity-40"
              >
                <Plus className="h-[12px] w-[12px]" />
                {t("Agregar opción")}
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={rowCount >= CHATBOT_LIST_MAX_ROWS}
          onClick={() =>
            updateSections([...sections, createChatbotListSection()])
          }
          className="mt-[8px] flex h-[34px] w-full items-center justify-center gap-[6px] rounded-lg border border-dashed border-primary/45 text-[11px] text-primary hover:bg-primary/8 disabled:opacity-40"
        >
          <Plus className="h-[13px] w-[13px]" />
          {t("Agregar sección")}
        </button>
      </div>
    </div>
  );
}

function TextMenuInspector({
  node,
  availableVariables,
  onChange,
}: {
  node: ChatbotFlowNodeType;
  availableVariables: string[];
  onChange: (updates: Partial<ChatbotNodeConfig>) => void;
}) {
  const { translate: t } = useTranslation();
  const prompt =
    typeof node.data.config.prompt === "string" ? node.data.config.prompt : "";
  const variable =
    typeof node.data.config.variable === "string"
      ? node.data.config.variable
      : "";
  const invalidResponse =
    typeof node.data.config.invalid_response === "string"
      ? node.data.config.invalid_response
      : "";
  const options = node.data.config.options ?? [];
  const updateOptions = (next: typeof options) => onChange({ options: next });
  return (
    <div className="space-y-[13px]">
      <label className="block">
        <span className="text-[11px] font-medium">
          {t("Pregunta y opciones")}
        </span>
        <ChatbotValidationField path={["prompt"]}>
          <textarea
            value={prompt}
            maxLength={CHATBOT_MESSAGE_MAX_LENGTH}
            rows={5}
            onChange={(event) => onChange({ prompt: event.target.value })}
            placeholder={t("Ejemplo: Escribí 1 para pagos o 2 para soporte")}
            className="mt-[6px] w-full resize-y rounded-lg border border-border bg-background px-[10px] py-[9px] text-[12px] outline-none focus:ring-2 focus:ring-primary/20"
          />
        </ChatbotValidationField>
        <TemplateVariableControls
          availableVariables={availableVariables}
          onInsert={(name) =>
            onChange({ prompt: appendTemplateVariable(prompt, name) })
          }
        />
      </label>
      <label className="block">
        <span className="text-[11px] font-medium">
          {t("Guardar en variable")}
        </span>
        <ChatbotValidationField path={["variable"]}>
          <input
            value={variable}
            maxLength={64}
            onChange={(event) => onChange({ variable: event.target.value })}
            placeholder="menu_choice"
            className="mt-[6px] h-[36px] w-full rounded-lg border border-border bg-background px-[10px] font-mono text-[12px]"
          />
        </ChatbotValidationField>
      </label>
      <div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium">{t("Opciones")}</span>
          <span className="text-[9px] text-muted-foreground">
            {options.length}/{CHATBOT_TEXT_MENU_MAX_OPTIONS}
          </span>
        </div>
        <div className="mt-[6px] space-y-[6px]">
          <ChatbotValidationMessages path={["options"]} />
          {options.map((option, index) => (
            <div
              key={option.id}
              className="grid grid-cols-[52px_1fr_28px] gap-[5px]"
            >
              <ChatbotValidationField
                path={["options", index, "value"]}
                counter
              >
                <input
                  value={option.value}
                  maxLength={32}
                  aria-label={t("Valor")}
                  onChange={(event) =>
                    updateOptions(
                      options.map((item) =>
                        item.id === option.id
                          ? { ...item, value: event.target.value }
                          : item,
                      ),
                    )
                  }
                  className="h-[32px] rounded border border-border bg-background px-[6px] font-mono text-[10px]"
                />
              </ChatbotValidationField>
              <ChatbotValidationField
                path={["options", index, "label"]}
                counter
              >
                <input
                  value={option.label}
                  maxLength={128}
                  aria-label={t("Etiqueta")}
                  onChange={(event) =>
                    updateOptions(
                      options.map((item) =>
                        item.id === option.id
                          ? { ...item, label: event.target.value }
                          : item,
                      ),
                    )
                  }
                  placeholder={`${t("Opción")} ${index + 1}`}
                  className="h-[32px] rounded border border-border bg-background px-[7px] text-[10px]"
                />
              </ChatbotValidationField>
              <button
                type="button"
                aria-label={t("Eliminar opción")}
                disabled={options.length <= 1}
                onClick={() =>
                  updateOptions(options.filter((item) => item.id !== option.id))
                }
                className="rounded border border-border text-destructive disabled:opacity-35"
              >
                <Trash2 className="mx-auto h-[12px] w-[12px]" />
              </button>
              <ChatbotValidationMessages path={["options", index, "id"]} />
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={options.length >= CHATBOT_TEXT_MENU_MAX_OPTIONS}
          onClick={() =>
            updateOptions([
              ...options,
              createChatbotTextMenuOption(String(options.length + 1), ""),
            ])
          }
          className="mt-[7px] flex h-[32px] w-full items-center justify-center gap-[5px] rounded border border-dashed border-primary/45 text-[10px] text-primary disabled:opacity-40"
        >
          <Plus className="h-[12px] w-[12px]" /> {t("Agregar opción")}
        </button>
      </div>
      <label className="block">
        <span className="text-[11px] font-medium">
          {t("Respuesta inválida")}
        </span>
        <ChatbotValidationField path={["invalid_response"]}>
          <textarea
            value={invalidResponse}
            maxLength={CHATBOT_MESSAGE_MAX_LENGTH}
            rows={3}
            onChange={(event) =>
              onChange({ invalid_response: event.target.value, max_retries: 3 })
            }
            className="mt-[6px] w-full resize-y rounded-lg border border-border bg-background px-[10px] py-[8px] text-[11px]"
          />
        </ChatbotValidationField>
        <span className="mt-[4px] block text-[9px] text-muted-foreground">
          {t("Después de 3 intentos inválidos, el chat se cierra.")}
        </span>
      </label>
    </div>
  );
}

function CollectInputInspector({
  node,
  availableVariables,
  onChange,
}: {
  node: ChatbotFlowNodeType;
  availableVariables: string[];
  onChange: (updates: Record<string, unknown>) => void;
}) {
  const { translate: t } = useTranslation();
  const prompt =
    typeof node.data.config.prompt === "string" ? node.data.config.prompt : "";
  const variable =
    typeof node.data.config.variable === "string"
      ? node.data.config.variable
      : "";
  const required = node.data.config.required !== false;
  const minLength =
    typeof node.data.config.min_length === "number"
      ? node.data.config.min_length
      : undefined;
  const maxLength =
    typeof node.data.config.max_length === "number"
      ? node.data.config.max_length
      : undefined;
  const variableIsValid = /^[a-z][a-z0-9_]*$/.test(variable);
  const lengthsAreValid =
    minLength === undefined ||
    maxLength === undefined ||
    minLength <= maxLength;

  return (
    <div className="space-y-[13px]">
      <label className="block">
        <span className="text-[11px] font-medium">{t("Pregunta")}</span>
        <ChatbotValidationField path={["prompt"]}>
          <textarea
            value={prompt}
            maxLength={CHATBOT_MESSAGE_MAX_LENGTH}
            rows={4}
            aria-invalid={!prompt.trim()}
            onChange={(event) => onChange({ prompt: event.target.value })}
            placeholder={t("Escribí la pregunta que recibirá el contacto")}
            className={`mt-[6px] w-full resize-y rounded-lg border bg-background px-[10px] py-[9px] text-[12px] outline-none focus:ring-2 focus:ring-primary/20 ${
              prompt.trim() ? "border-border" : "border-destructive"
            }`}
          />
        </ChatbotValidationField>
        <TemplateVariableControls
          availableVariables={availableVariables}
          onInsert={(templateVariable) =>
            onChange({
              prompt: appendTemplateVariable(prompt, templateVariable),
            })
          }
        />
        {!prompt.trim() && (
          <span className="mt-[4px] block text-[10px] text-destructive">
            {t("La pregunta es obligatoria")}
          </span>
        )}
      </label>

      <label className="block">
        <span className="flex items-center gap-[5px] text-[11px] font-medium">
          <Braces className="h-[12px] w-[12px] text-amber-500" />
          {t("Guardar en variable")}
        </span>
        <ChatbotValidationField path={["variable"]}>
          <input
            value={variable}
            maxLength={64}
            aria-invalid={!variableIsValid}
            onChange={(event) => onChange({ variable: event.target.value })}
            placeholder="customer_name"
            className={`mt-[6px] h-[36px] w-full rounded-lg border bg-background px-[10px] font-mono text-[12px] outline-none focus:ring-2 focus:ring-primary/20 ${
              variableIsValid ? "border-border" : "border-destructive"
            }`}
          />
        </ChatbotValidationField>
        {!variableIsValid && (
          <span className="mt-[4px] block text-[10px] leading-relaxed text-destructive">
            {t(
              "Usá minúsculas, números y guiones bajos; comenzá con una letra.",
            )}
          </span>
        )}
      </label>

      <label className="flex items-center justify-between gap-[12px] rounded-lg border border-border bg-background/45 p-[10px]">
        <span>
          <span className="block text-[11px] font-medium">
            {t("Respuesta obligatoria")}
          </span>
          <span className="mt-[2px] block text-[10px] text-muted-foreground">
            {t("El flujo espera una respuesta no vacía.")}
          </span>
        </span>
        <input
          type="checkbox"
          checked={required}
          onChange={(event) => onChange({ required: event.target.checked })}
          className="h-[16px] w-[16px] accent-primary"
        />
      </label>

      <div>
        <div className="text-[11px] font-medium">
          {t("Longitud de respuesta")}
        </div>
        <div className="mt-[6px] grid grid-cols-2 gap-[8px]">
          <label>
            <span className="text-[10px] text-muted-foreground">
              {t("Mínima")}
            </span>
            <ChatbotValidationField path={["min_length"]}>
              <input
                type="number"
                min={0}
                max={CHATBOT_INPUT_MAX_LENGTH}
                value={minLength ?? ""}
                onChange={(event) =>
                  onChange({
                    min_length:
                      event.target.value === ""
                        ? undefined
                        : Number(event.target.value),
                  })
                }
                className="mt-[4px] h-[34px] w-full rounded-lg border border-border bg-background px-[9px] text-[11px]"
              />
            </ChatbotValidationField>
          </label>
          <label>
            <span className="text-[10px] text-muted-foreground">
              {t("Máxima")}
            </span>
            <ChatbotValidationField path={["max_length"]}>
              <input
                type="number"
                min={0}
                max={CHATBOT_INPUT_MAX_LENGTH}
                value={maxLength ?? ""}
                onChange={(event) =>
                  onChange({
                    max_length:
                      event.target.value === ""
                        ? undefined
                        : Number(event.target.value),
                  })
                }
                className="mt-[4px] h-[34px] w-full rounded-lg border border-border bg-background px-[9px] text-[11px]"
              />
            </ChatbotValidationField>
          </label>
        </div>
        {!lengthsAreValid && (
          <span className="mt-[5px] block text-[10px] text-destructive">
            {t("La longitud máxima debe ser mayor o igual que la mínima.")}
          </span>
        )}
      </div>
    </div>
  );
}

function ConditionInspector({
  node,
  availableVariables,
  onVariableChange,
  onBranchAdd,
  onBranchChange,
  onBranchRemove,
}: {
  node: ChatbotFlowNodeType;
  availableVariables: string[];
  onVariableChange: (variable: string) => void;
  onBranchAdd: () => void;
  onBranchChange: (
    branchId: string,
    updates: { operator?: ChatbotConditionOperator; value?: string },
  ) => void;
  onBranchRemove: (branchId: string) => void;
}) {
  const { translate: t } = useTranslation();
  const variable =
    typeof node.data.config.variable === "string"
      ? node.data.config.variable
      : "";
  const variableIsAvailable = availableVariables.includes(variable);
  const branches = node.data.branches ?? [];

  return (
    <div className="space-y-[14px]">
      <label className="block">
        <span className="text-[11px] font-medium">
          {t("Variable a evaluar")}
        </span>
        <ChatbotValidationField path={["variable"]}>
          <select
            value={variableIsAvailable ? variable : ""}
            onChange={(event) => onVariableChange(event.target.value)}
            className={`mt-[6px] h-[36px] w-full rounded-lg border bg-background px-[9px] text-[11px] ${
              variableIsAvailable ? "border-border" : "border-destructive"
            }`}
          >
            <option value="">
              {availableVariables.length > 0
                ? t("Seleccioná una variable")
                : t("Conectá primero un nodo Recopilar respuesta")}
            </option>
            {availableVariables.map((availableVariable) => (
              <option key={availableVariable} value={availableVariable}>
                {availableVariable}
              </option>
            ))}
          </select>
        </ChatbotValidationField>
        {!variableIsAvailable && (
          <span className="mt-[4px] block text-[10px] leading-relaxed text-destructive">
            {t(
              "La condición solo puede usar variables recopiladas en todos los caminos anteriores.",
            )}
          </span>
        )}
      </label>

      <div>
        <div className="flex items-center justify-between gap-[8px]">
          <div>
            <div className="text-[11px] font-medium">
              {t("Ramas condicionales")}
            </div>
            <div className="mt-[2px] text-[10px] text-muted-foreground">
              {t("Conectá cada salida desde su punto en el nodo.")}
            </div>
          </div>
          <button
            type="button"
            title={t("Agregar rama")}
            aria-label={t("Agregar rama")}
            onClick={onBranchAdd}
            className="flex h-[28px] w-[28px] items-center justify-center rounded-md border border-border hover:bg-muted"
          >
            <Plus className="h-[13px] w-[13px]" />
          </button>
        </div>

        <div className="mt-[8px] space-y-[8px]">
          {branches.map((branch, index) => (
            <div
              key={branch.id}
              className="rounded-lg border border-border bg-background/45 p-[9px]"
            >
              <div className="flex items-center justify-between gap-[8px]">
                <span className="text-[10px] font-semibold text-orange-500">
                  {t("Rama")} {index + 1}
                </span>
                <button
                  type="button"
                  disabled={branches.length <= 1}
                  title={t("Eliminar rama")}
                  aria-label={`${t("Eliminar rama")} ${index + 1}`}
                  onClick={() => onBranchRemove(branch.id)}
                  className="flex h-[24px] w-[24px] items-center justify-center rounded text-destructive hover:bg-destructive/10 disabled:opacity-30"
                >
                  <Trash2 className="h-[12px] w-[12px]" />
                </button>
              </div>
              <select
                value={branch.operator}
                onChange={(event) =>
                  onBranchChange(branch.id, {
                    operator: event.target.value as ChatbotConditionOperator,
                  })
                }
                className="mt-[6px] h-[34px] w-full rounded-lg border border-border bg-background px-[8px] text-[11px]"
              >
                {chatbotConditionOperators.map((operator) => (
                  <option key={operator} value={operator}>
                    {getConditionOperatorLabel(operator, t)}
                  </option>
                ))}
              </select>
              <input
                value={branch.value}
                onChange={(event) =>
                  onBranchChange(branch.id, { value: event.target.value })
                }
                placeholder={t("Valor de comparación")}
                className="mt-[6px] h-[34px] w-full rounded-lg border border-border bg-background px-[8px] text-[11px]"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-dashed border-border bg-muted/35 p-[10px]">
        <div className="text-[10px] font-semibold">{t("Fallback")}</div>
        <div className="mt-[3px] text-[10px] leading-relaxed text-muted-foreground">
          {t("Esta salida se usa cuando ninguna rama condicional coincide.")}
        </div>
      </div>
    </div>
  );
}

function getConditionOperatorLabel(
  operator: ChatbotConditionOperator,
  t: (value: string) => string,
) {
  if (operator === "equals") return t("Igual a");
  if (operator === "not_equals") return t("Distinto de");
  if (operator === "contains") return t("Contiene");
  if (operator === "starts_with") return t("Comienza con");
  return t("Termina con");
}

function SaveStatusLabel({
  status,
}: {
  status: ReturnType<typeof getChatbotDraftSaveStatus>;
}) {
  const { translate: t } = useTranslation();
  const label =
    status === "saving"
      ? t("Guardando…")
      : status === "conflict"
        ? t("Conflicto de edición")
        : status === "error"
          ? t("Error al guardar")
          : status === "dirty"
            ? t("Cambios sin guardar")
            : t("Guardado");

  return (
    <span
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={
        status === "saved"
          ? "text-emerald-500"
          : status === "dirty"
            ? "text-amber-500"
            : status === "saving"
              ? "text-primary"
              : "text-destructive"
      }
    >
      {label}
    </span>
  );
}

function UnsavedChangesDialog({
  action,
  onClose,
  onConfirm,
}: {
  action: "back" | "reload" | null;
  onClose: () => void;
  onConfirm: (action: "back" | "reload") => void;
}) {
  const { translate: t } = useTranslation();
  if (!action) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-[16px] backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chatbot-unsaved-dialog-title"
        className="w-full max-w-[440px] rounded-2xl border border-border bg-popover p-[20px] text-popover-foreground shadow-2xl"
      >
        <h2 id="chatbot-unsaved-dialog-title" className="font-semibold">
          {action === "back"
            ? t("¿Salir sin guardar?")
            : t("¿Descartar cambios locales?")}
        </h2>
        <p className="mt-[6px] text-[13px] leading-relaxed text-muted-foreground">
          {action === "back"
            ? t("Los cambios sin guardar se perderán si salís del editor.")
            : t(
                "Se reemplazará el lienzo actual con el último borrador guardado en el servidor.",
              )}
        </p>
        <div className="mt-[20px] flex justify-end gap-[8px]">
          <button
            type="button"
            className="rounded-full border border-border px-[16px] py-[8px] text-[13px] hover:bg-muted"
            onClick={onClose}
          >
            {t("Seguir editando")}
          </button>
          <button
            type="button"
            className="destructive px-[16px] py-[8px] text-[13px]"
            onClick={() => onConfirm(action)}
          >
            {action === "back"
              ? t("Salir sin guardar")
              : t("Descartar y recargar")}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditorLoading({ label }: { label: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[12px] bg-background text-foreground">
      <Spinner />
      <span className="text-[12px] text-muted-foreground">{label}</span>
    </div>
  );
}

function EditorState({
  title,
  description,
  actionLabel,
  secondaryLabel,
  onAction,
  onSecondary,
}: {
  title: string;
  description: string;
  actionLabel: string;
  secondaryLabel?: string;
  onAction: () => void;
  onSecondary?: () => void;
}) {
  return (
    <div className="flex h-full items-center justify-center bg-background p-[24px] text-foreground">
      <div className="max-w-[430px] rounded-xl border border-border bg-card p-[24px] text-center">
        <div className="mx-auto flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Info className="h-[20px] w-[20px]" />
        </div>
        <h1 className="mt-[13px] text-[17px] font-semibold">{title}</h1>
        <p className="mt-[6px] text-[12px] leading-relaxed text-muted-foreground">
          {description}
        </p>
        <div className="mt-[18px] flex flex-col justify-center gap-[8px] sm:flex-row">
          <button
            type="button"
            className="primary px-[18px] py-[9px] text-[13px]"
            onClick={onAction}
          >
            {actionLabel}
          </button>
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              className="rounded-full border border-border px-[18px] py-[9px] text-[13px] hover:bg-muted"
              onClick={onSecondary}
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
