import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  IncomingCallSession,
  waitForPeer,
  type IncomingCall,
  type CallCommand,
} from "../src/utils/IncomingCallSession.ts";

const call: IncomingCall = {
  id: "12800000-0000-4000-8000-000000000001",
  organization_id: "12800000-0000-4000-8000-000000000002",
  organization_address: "1234567890",
  provider_call_id: "wacid.test",
  contact_address: "15555550101",
  conversation_id: null,
  answering_agent_id: null,
  state: "ringing",
  outcome: null,
  revision: 0,
  created_at: new Date().toISOString(),
  ring_expires_at: new Date(Date.now() + 45000).toISOString(),
  accepted_at: null,
  ended_at: null,
};
function fixture(override?: (body: CallCommand) => Promise<unknown>) {
  const track = {
    enabled: true,
    stopped: false,
    stop() {
      this.stopped = true;
    },
  };
  const stream = {
    getTracks: () => [track],
    getAudioTracks: () => [track],
  } as unknown as MediaStream;
  const commands: CallCommand[] = [];
  const phases: string[] = [];
  class Peer extends EventTarget {
    iceGatheringState = "complete";
    connectionState = "connected";
    localDescription = { type: "answer", sdp: "v=0\r\n" };
    ontrack: unknown;
    onconnectionstatechange: unknown;
    closed = false;
    addTrack() {}
    setRemoteDescription(description: RTCSessionDescriptionInit) {
      assert.equal(description.type, "offer");
      return Promise.resolve();
    }
    createAnswer() {
      return Promise.resolve(this.localDescription);
    }
    setLocalDescription() {
      return Promise.resolve();
    }
    close() {
      this.closed = true;
    }
  }
  const peer = new Peer();
  const session = new IncomingCallSession({
    request: async (body) => {
      commands.push(body);
      if (override) return override(body);
      if (body.operation === "claim")
        return { call, offer: "v=0\r\n", ice_servers: [] };
      if (body.operation === "heartbeat") return { alive: true };
      if (body.action === "pre_accept" || body.action === "accept")
        assert.equal(
          track.enabled,
          false,
          "microphone remains muted until acceptance",
        );
      return {
        call: {
          ...call,
          state: body.action === "accept" ? "active" : "negotiating",
        },
        result: "succeeded",
      };
    },
    getMedia: () => Promise.resolve(stream),
    createPeer: () => peer as unknown as RTCPeerConnection,
    phase: (phase) => phases.push(phase),
    remote: () => {},
    changed: () => {},
  });
  return { session, track, stream, peer, commands, phases };
}

void test("answer gets a private claim, pre-accepts, waits for media, accepts then unmutes", async () => {
  const f = fixture();
  await f.session.answer(call);
  assert.deepEqual(
    f.commands.map((c) => (c.operation === "action" ? c.action : c.operation)),
    ["claim", "pre_accept", "accept"],
  );
  assert.equal(f.track.enabled, true);
  assert.deepEqual(f.phases, ["microphone", "connecting", "active"]);
  assert.equal(new Set(f.commands.map((c) => c.session_id)).size, 1);
  assert.ok(
    f.commands.every((c) => c.organization_id === call.organization_id),
  );
  f.session.mute(true);
  assert.equal(f.track.enabled, false);
  f.session.mute(false);
  assert.equal(f.track.enabled, true);
  await f.session.end();
  assert.equal(f.track.stopped, true);
  assert.equal(f.peer.closed, true);
  assert.equal(f.commands.at(-1)?.action, "terminate");
});
void test("duplicate answer submissions cannot create a second peer/claim", async () => {
  const f = fixture();
  await Promise.all([f.session.answer(call), f.session.answer(call)]);
  assert.equal(f.commands.filter((c) => c.operation === "claim").length, 1);
  await f.session.end();
});
void test("provider uncertainty stops capture and never proceeds to acceptance", async () => {
  const f = fixture((body) =>
    Promise.resolve(
      body.operation === "claim"
        ? { call, offer: "v=0\r\n", ice_servers: [] }
        : { result: "uncertain", call },
    ),
  );
  await assert.rejects(() => f.session.answer(call));
  assert.equal(f.track.stopped, true);
  assert.equal(f.peer.closed, true);
  assert.equal(f.commands.filter((c) => c.action === "accept").length, 0);
  assert.equal(f.commands.filter((c) => c.action === "pre_accept").length, 1);
});
void test("reject uses a claim without requesting microphone access", async () => {
  const f = fixture();
  await f.session.reject(call);
  assert.deepEqual(
    f.commands.map((c) => (c.operation === "action" ? c.action : c.operation)),
    ["claim", "reject"],
  );
  assert.equal(f.track.stopped, false);
});
void test("ending remotely closes locally without sending a second hangup", async () => {
  const f = fixture();
  await f.session.answer(call);
  f.session.remoteEnded();
  assert.equal(f.track.stopped, true);
  assert.equal(f.peer.closed, true);
  assert.equal(
    f.commands.some((c) => c.action === "terminate"),
    false,
  );
});
void test("dispose during a microphone prompt stops a late stream and never claims", async () => {
  let release!: (stream: MediaStream) => void;
  let stopped = false;
  const commands: CallCommand[] = [];
  const session = new IncomingCallSession({
    request: (body) => {
      commands.push(body);
      return Promise.resolve({});
    },
    getMedia: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
    createPeer: () => {
      throw new Error("Unexpected peer");
    },
    phase: () => {},
    remote: () => {},
    changed: () => {},
  });
  const pending = session.answer(call);
  session.dispose();
  release({
    getTracks: () => [
      {
        stop: () => {
          stopped = true;
        },
      },
    ],
  } as unknown as MediaStream);
  await assert.rejects(() => pending);
  assert.equal(stopped, true);
  assert.equal(commands.length, 0);
});
void test("connection waits are bounded, abortable and remove listeners", async () => {
  const peer = new EventTarget() as RTCPeerConnection;
  await assert.rejects(
    () =>
      waitForPeer(
        peer,
        "connectionstatechange",
        () => false,
        new AbortController().signal,
        5,
      ),
    /timed out/,
  );
  const abort = new AbortController();
  const pending = waitForPeer(
    peer,
    "connectionstatechange",
    () => false,
    abort.signal,
    5000,
  );
  abort.abort();
  await assert.rejects(() => pending, { name: "AbortError" });
  await waitForPeer(
    peer,
    "connectionstatechange",
    () => true,
    new AbortController().signal,
    5000,
  );
});
void test("a claim that commits after Hang up is terminated without starting media", async () => {
  let release!: (value: unknown) => void;
  let claiming!: () => void;
  const started = new Promise<void>((resolve) => {
    claiming = resolve;
  });
  const f = fixture((body) => {
    if (body.operation === "claim") {
      claiming();
      return new Promise((resolve) => {
        release = resolve;
      });
    }
    return Promise.resolve({
      result: "succeeded",
      call: { ...call, state: "ended" },
    });
  });
  const pending = f.session.answer(call);
  await started;
  await f.session.end();
  release({ call, offer: "v=0\r\n", ice_servers: [] });
  await assert.rejects(() => pending, { name: "AbortError" });
  assert.equal(
    f.commands.filter((body) => body.action === "terminate").length,
    1,
  );
  assert.equal(
    f.commands.some((body) => body.action === "pre_accept"),
    false,
  );
  assert.equal(f.track.stopped, true);
});
void test("a denied microphone never reserves a call or creates a connection", async () => {
  let requested = false;
  const session = new IncomingCallSession({
    request: () => {
      requested = true;
      return Promise.resolve({});
    },
    getMedia: () =>
      Promise.reject(new DOMException("Denied", "NotAllowedError")),
    createPeer: () => {
      throw new Error("Unexpected peer");
    },
    phase: () => {},
    remote: () => {},
    changed: () => {},
  });
  await assert.rejects(() => session.answer(call), { name: "NotAllowedError" });
  assert.equal(requested, false);
});
void test("UI stays opt-in, global, server-paginated and separate from outgoing chat messages", () => {
  const widget = readFileSync(
    new URL(
      "../src/components/calling/IncomingCallWidget.tsx",
      import.meta.url,
    ),
    "utf8",
  );
  const layout = readFileSync(
    new URL("../src/routes/_auth.tsx", import.meta.url),
    "utf8",
  );
  assert.match(widget, /VITE_WHATSAPP_CALLING_ENABLED/);
  assert.match(widget, /DataTablePagination/);
  assert.match(widget, /page_size: pageSize/);
  assert.match(widget, /postgres_changes/);
  assert.match(layout, /<IncomingCallWidget/);
  assert.doesNotMatch(widget, /\.from\("messages"\)/);
});
