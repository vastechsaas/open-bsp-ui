export type IncomingCall = {
  id: string;
  organization_id: string;
  organization_address: string;
  provider_call_id: string;
  contact_address: string;
  conversation_id: string | null;
  answering_agent_id: string | null;
  state:
    | "ringing"
    | "claimed"
    | "negotiating"
    | "active"
    | "ending"
    | "uncertain"
    | "ended";
  outcome: "completed" | "failed" | "rejected" | "unknown" | null;
  revision: number;
  created_at: string;
  ring_expires_at: string;
  accepted_at: string | null;
  ended_at: string | null;
};

export type CallPhase = "idle" | "microphone" | "connecting" | "active";
export type CallCommand = {
  operation: "claim" | "action" | "heartbeat";
  organization_id: string;
  call_id: string;
  session_id: string;
  revision?: number;
  request_id?: string;
  action?: "pre_accept" | "accept" | "reject" | "terminate";
  sdp?: string;
};
type Claim = { call: IncomingCall; offer: string; ice_servers: RTCIceServer[] };
type ActionResult = { call: IncomingCall; result: string };
export type CallTransport = (body: CallCommand) => Promise<unknown>;
type Dependencies = {
  request: CallTransport;
  getMedia: () => Promise<MediaStream>;
  createPeer: (iceServers: RTCIceServer[]) => RTCPeerConnection;
  phase: (phase: CallPhase) => void;
  remote: (stream: MediaStream | null) => void;
  changed: () => void;
};

/** One instance per signed-in tenant scope, outside individual chat routes.
 * No automatic retries of call-control actions. A lost peer is never restored
 * from database metadata: the server lease terminates an orphaned call.
 */
export class IncomingCallSession {
  private controller: AbortController | null = null;
  private peer: RTCPeerConnection | null = null;
  private stream: MediaStream | null = null;
  private current: IncomingCall | null = null;
  private claimed = false;
  private disposed = false;
  private readonly sessionId = crypto.randomUUID();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatPending = false;

  private readonly deps: Dependencies;
  constructor(deps: Dependencies) {
    this.deps = deps;
  }

  get callId() {
    return this.current?.id ?? null;
  }

  private assertCurrent(signal: AbortSignal) {
    signal.throwIfAborted();
    if (this.disposed) throw new DOMException("Call stopped", "AbortError");
  }

  private command(
    body: Omit<CallCommand, "organization_id" | "call_id" | "session_id">,
  ) {
    if (!this.current) throw new Error("No call");
    return this.deps.request({
      ...body,
      organization_id: this.current.organization_id,
      call_id: this.current.id,
      session_id: this.sessionId,
    });
  }

  private async action(
    action: NonNullable<CallCommand["action"]>,
    sdp?: string,
  ) {
    const result = (await this.command({
      operation: "action",
      action,
      sdp,
      request_id: crypto.randomUUID(),
    })) as ActionResult;
    if (result.result !== "succeeded" || result.call?.state === "uncertain")
      throw new Error("Call action was not confirmed");
    return result;
  }

  async answer(call: IncomingCall) {
    if (this.controller || this.disposed) return;
    const controller = new AbortController();
    const signal = controller.signal;
    this.controller = controller;
    this.current = call;
    this.deps.phase("microphone");
    try {
      // Permission prompt first: do not reserve the caller while the browser
      // waits indefinitely for a microphone decision.
      const stream = await this.deps.getMedia();
      if (signal.aborted || this.disposed) {
        stream.getTracks().forEach((track) => track.stop());
        this.assertCurrent(signal);
      }
      this.stream = stream;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
      const claim = (await this.command({
        operation: "claim",
        revision: call.revision,
      })) as Claim;
      if (signal.aborted || this.disposed) {
        // A claim can commit after Hang up/unmount. End that exact call, not
        // any newer call the same controller may now be handling.
        await this.deps
          .request({
            operation: "action",
            organization_id: call.organization_id,
            call_id: call.id,
            session_id: this.sessionId,
            request_id: crypto.randomUUID(),
            action: "terminate",
          })
          .catch(() => {});
        this.assertCurrent(signal);
      }
      this.claimed = true;
      this.assertCurrent(signal);
      this.deps.phase("connecting");
      this.startHeartbeat();
      const peer = this.deps.createPeer(claim.ice_servers);
      this.peer = peer;
      peer.ontrack = (event) => {
        if (!signal.aborted)
          this.deps.remote(event.streams[0] ?? new MediaStream([event.track]));
      };
      peer.onconnectionstatechange = () => {
        if (
          peer.connectionState === "failed" ||
          peer.connectionState === "closed"
        )
          void this.end();
      };
      stream.getAudioTracks().forEach((track) => peer.addTrack(track, stream));
      await peer.setRemoteDescription({ type: "offer", sdp: claim.offer });
      this.assertCurrent(signal);
      await peer.setLocalDescription(await peer.createAnswer());
      await waitForPeer(
        peer,
        "icegatheringstatechange",
        () => peer.iceGatheringState === "complete",
        signal,
        8000,
      );
      this.assertCurrent(signal);
      const answer = peer.localDescription?.sdp;
      if (!answer) throw new Error("No audio connection answer");
      await this.action("pre_accept", answer);
      this.assertCurrent(signal);
      await waitForPeer(
        peer,
        "connectionstatechange",
        () => peer.connectionState === "connected",
        signal,
        10000,
      );
      this.assertCurrent(signal);
      const accepted = await this.action("accept");
      this.assertCurrent(signal);
      if (accepted.call.state !== "active")
        throw new Error("Call ended before answer");
      // Neither microphone nor remote playback flows before provider acceptance.
      stream.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
      this.deps.phase("active");
      this.deps.changed();
    } catch (error) {
      if (this.controller === controller) await this.end();
      throw error;
    }
  }

  async reject(call: IncomingCall) {
    if (this.controller || this.disposed) return;
    this.controller = new AbortController();
    const signal = this.controller.signal;
    this.current = call;
    try {
      await this.command({ operation: "claim", revision: call.revision });
      this.claimed = true;
      this.assertCurrent(signal);
      await this.action("reject");
    } finally {
      this.stopLocal();
      this.current = null;
      this.claimed = false;
      this.deps.changed();
    }
  }

  mute(muted: boolean) {
    this.stream?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  private startHeartbeat() {
    this.heartbeatTimer = setInterval(() => {
      if (this.heartbeatPending || !this.current) return;
      this.heartbeatPending = true;
      void this.command({ operation: "heartbeat" })
        .then((result) => {
          if (!(result as { alive?: boolean }).alive) return this.end();
        })
        .catch(() => this.end())
        .finally(() => {
          this.heartbeatPending = false;
        });
    }, 10000);
  }

  remoteEnded() {
    this.stopLocal();
    this.current = null;
    this.claimed = false;
  }

  async end() {
    const call = this.current;
    const claimed = this.claimed;
    this.stopLocal();
    this.current = null;
    this.claimed = false;
    if (call && claimed) {
      try {
        await this.deps.request({
          operation: "action",
          organization_id: call.organization_id,
          call_id: call.id,
          session_id: this.sessionId,
          request_id: crypto.randomUUID(),
          action: "terminate",
        });
      } catch {
        /* Durable lease/cleanup handles lost or conflicting end actions. */
      }
    }
    this.deps.changed();
  }

  dispose() {
    this.disposed = true;
    void this.end();
  }

  private stopLocal() {
    this.controller?.abort();
    this.controller = null;
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.peer) {
      this.peer.ontrack = null;
      this.peer.onconnectionstatechange = null;
      this.peer.close();
      this.peer = null;
    }
    this.deps.remote(null);
    this.deps.phase("idle");
  }
}

export function waitForPeer(
  peer: RTCPeerConnection,
  event: "icegatheringstatechange" | "connectionstatechange",
  ready: () => boolean,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    if (ready()) return resolve();
    const cleanup = () => {
      clearTimeout(timer);
      peer.removeEventListener(event, check);
      signal.removeEventListener("abort", cancel);
    };
    const check = () => {
      if (ready()) {
        cleanup();
        resolve();
      }
    };
    const cancel = () => {
      cleanup();
      reject(new DOMException("Call stopped", "AbortError"));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Audio connection timed out"));
    }, timeoutMs);
    peer.addEventListener(event, check);
    signal.addEventListener("abort", cancel, { once: true });
    check();
  });
}
