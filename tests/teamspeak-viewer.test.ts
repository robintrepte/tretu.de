/** /teamspeak channel tree: building it from ServerQuery rows, and reading it from a local ServerQuery stub. */
import assert from "node:assert/strict";
import net, { type AddressInfo } from "node:net";
import test, { after, before, beforeEach } from "node:test";

import { TeamSpeakQueryClient } from "../src/lib/teamspeak/query-client";
import { getViewerSnapshot, readViewerSnapshot, resetViewerCache } from "../src/lib/teamspeak/viewer";
import { buildViewerSnapshot, parseSpacer, type TsViewerChannel } from "../src/lib/teamspeak/viewer-tree";

const channel = (cid: number, pid: number, order: number, name: string, extra: Record<string, string> = {}) => ({
  cid: String(cid),
  pid: String(pid),
  channel_order: String(order),
  channel_name: name,
  channel_flag_maxclients_unlimited: "1",
  ...extra,
});

const client = (clid: number, cid: number, nickname: string, extra: Record<string, string> = {}) => ({
  clid: String(clid),
  cid: String(cid),
  client_type: "0",
  client_nickname: nickname,
  client_database_id: "99",
  client_unique_identifier: "secret-uid=",
  ...extra,
});

const names = (channels: TsViewerChannel[]) => channels.map((c) => c.name);

test("spacers: only at the top level, with TeamSpeak's alignments", () => {
  assert.deepEqual(parseSpacer("[cspacer0]Gaming", 0), { align: "center", text: "Gaming" });
  assert.deepEqual(parseSpacer("[rspacer]Right", 0), { align: "right", text: "Right" });
  assert.deepEqual(parseSpacer("[spacer3]Left", 0), { align: "left", text: "Left" });
  assert.deepEqual(parseSpacer("[*spacer1]-", 0), { align: "repeat", text: "-" });
  assert.equal(parseSpacer("[cspacer]Sub", 5), null);
  assert.equal(parseSpacer("Lobby", 0), null);
});

test("channels follow channel_order, nest by pid and carry their path", () => {
  const snapshot = buildViewerSnapshot({
    serverInfo: { virtualserver_name: "Tretu", virtualserver_clientsonline: "4", virtualserver_queryclientsonline: "1", virtualserver_maxclients: "32" },
    channels: [
      channel(3, 0, 1, "AFK"),
      channel(1, 0, 0, "Lobby", { channel_flag_default: "1" }),
      channel(4, 3, 0, "Sub B"),
      channel(5, 3, 4, "Sub C"),
      channel(9, 0, 3, "[cspacer]Games"),
      channel(6, 0, 9, "Locked", { channel_flag_password: "1", channel_flag_maxclients_unlimited: "0", channel_maxclients: "1", total_clients: "1" }),
    ],
    clients: [
      client(10, 1, "zoe"),
      client(11, 1, "Anna", { client_talk_power: "50", client_flag_talking: "1" }),
      client(12, 6, "bob", { client_away: "1", client_away_message: "brb", client_input_muted: "1" }),
      client(13, 1, "serveradmin", { client_type: "1" }),
    ],
    now: new Date("2026-11-30T12:00:00Z"),
  });

  assert.deepEqual(names(snapshot.channels), ["Lobby", "AFK", "[cspacer]Games", "Locked"]);
  assert.deepEqual(names(snapshot.channels[1].children), ["Sub B", "Sub C"]);
  assert.deepEqual(snapshot.channels[1].children[1].path, ["AFK", "Sub C"]);
  assert.deepEqual(snapshot.channels[2].spacer, { align: "center", text: "Games" });

  const lobby = snapshot.channels[0];
  assert.equal(lobby.isDefault, true);
  assert.deepEqual(lobby.clients.map((c) => c.nickname), ["Anna", "zoe"], "talk power first, then name; query clients hidden");
  assert.equal(lobby.clients[0].talking, true);

  const locked = snapshot.channels[3];
  assert.equal(locked.hasPassword, true);
  assert.equal(locked.isFull, true);
  assert.equal(locked.maxClients, 1);
  assert.deepEqual(locked.clients[0], {
    id: 12,
    nickname: "bob",
    away: true,
    awayMessage: "brb",
    talking: false,
    inputMuted: true,
    outputMuted: false,
    channelCommander: false,
    prioritySpeaker: false,
    recording: false,
    talkPower: 0,
  });

  assert.deepEqual(snapshot.server, { name: "Tretu", clientsOnline: 3, maxClients: 32, uptimeSec: null, platform: null, version: null });
  assert.equal(JSON.stringify(snapshot).includes("secret-uid"), false, "no unique ids in the public tree");
  assert.equal(snapshot.fetchedAt, "2026-11-30T12:00:00.000Z");
});

test("a broken order chain or a missing parent still shows every channel", () => {
  const snapshot = buildViewerSnapshot({
    serverInfo: undefined,
    channels: [channel(1, 0, 0, "A"), channel(2, 0, 77, "B"), channel(3, 42, 0, "Orphan")],
    clients: [client(1, 2, "x")],
  });
  assert.deepEqual(names(snapshot.channels), ["A", "B", "Orphan"]);
  assert.equal(snapshot.server.name, "TeamSpeak");
  assert.equal(snapshot.server.clientsOnline, 1);
});

/** ServerQuery stub: answers like a TeamSpeak 3 server (escaped values, "\n\r" line ends, "|" between rows). */
let stub: net.Server;
let stubPort = 0;
const commands: string[] = [];

before(async () => {
  const answers: Record<string, string> = {
    serverinfo: "virtualserver_name=Tretu\\sTeamSpeak virtualserver_clientsonline=3 virtualserver_queryclientsonline=1 virtualserver_maxclients=32 virtualserver_uptime=90061 virtualserver_version=3.13.7\\s[Build:\\s1655727713]",
    channellist:
      "cid=1 pid=0 channel_order=0 channel_name=Lobby channel_topic=Willkommen\\s\\p\\sHi channel_flag_default=1 channel_flag_password=0 channel_flag_maxclients_unlimited=1 channel_maxclients=-1 total_clients=2" +
      "|cid=2 pid=0 channel_order=1 channel_name=[cspacer]Games channel_flag_default=0 channel_flag_maxclients_unlimited=1" +
      "|cid=3 pid=2 channel_order=0 channel_name=CS\\s\\/\\sValorant channel_flag_default=0 channel_flag_maxclients_unlimited=1",
    clientlist:
      "clid=1 cid=1 client_database_id=5 client_nickname=iNibori\\s\\p\\sRobin client_type=0 client_away=0 client_away_message client_flag_talking=1 client_input_muted=0 client_output_muted=0 client_input_hardware=1 client_output_hardware=1 client_talk_power=75" +
      "|clid=2 cid=3 client_database_id=6 client_nickname=Ewrany client_type=0 client_away=0 client_flag_talking=0 client_input_muted=0 client_output_muted=1 client_input_hardware=1 client_output_hardware=1 client_talk_power=0" +
      "|clid=3 cid=1 client_database_id=1 client_nickname=serveradmin client_type=1",
  };
  stub = net.createServer((socket) => {
    socket.write("TS3\n\rWelcome to the TeamSpeak 3 ServerQuery interface.\n\r");
    let buffer = "";
    socket.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        commands.push(line);
        const name = line.split(" ")[0];
        if (name === "quit") {
          socket.end("error id=0 msg=ok\n\r");
          return;
        }
        const body = answers[name];
        // Split the status line across two packets, as a real connection may.
        socket.write(`${body ? `${body}\n\r` : ""}error id=0`);
        setTimeout(() => socket.write(" msg=ok\n\r"), 5);
      }
    });
  });
  await new Promise<void>((resolve) => stub.listen(0, "127.0.0.1", resolve));
  stubPort = (stub.address() as AddressInfo).port;
});

after(() => new Promise<void>((resolve) => stub.close(() => resolve())));
beforeEach(() => resetViewerCache());

const stubClient = () =>
  new TeamSpeakQueryClient({ host: "127.0.0.1", queryPort: stubPort, username: "u", password: "p", virtualServerPort: 9987, readyTimeoutMs: 2000 });

test("reads the tree over ServerQuery and unescapes names", async () => {
  commands.length = 0;
  const snapshot = await readViewerSnapshot(stubClient());

  assert.deepEqual(commands, [
    "login client_login_name=u client_login_password=p",
    "use port=9987",
    "serverinfo",
    "channellist -topic -flags -voice -limits",
    "clientlist -away -voice",
    "quit",
  ]);
  assert.deepEqual(snapshot.server, { name: "Tretu TeamSpeak", clientsOnline: 2, maxClients: 32, uptimeSec: 90061, platform: null, version: "3.13.7" });
  assert.equal(snapshot.channels[0].topic, "Willkommen | Hi");
  assert.deepEqual(snapshot.channels[0].clients.map((c) => [c.nickname, c.talking]), [["iNibori | Robin", true]]);
  assert.deepEqual(snapshot.channels[1].spacer, { align: "center", text: "Games" });
  assert.equal(snapshot.channels[1].children[0].name, "CS / Valorant");
  assert.equal(snapshot.channels[1].children[0].clients[0].outputMuted, true);
});

test("one read serves concurrent requests; failures fall back to the last tree, then back off", async () => {
  let created = 0;
  let clock = 1_000_000;
  const now = () => clock;
  const working = () => {
    created++;
    return stubClient();
  };

  const [a, b] = await Promise.all([getViewerSnapshot({ createClient: working, now }), getViewerSnapshot({ createClient: working, now })]);
  assert.equal(created, 1);
  assert.ok(a.ok && b.ok && !a.stale);

  clock += 10_000;
  await getViewerSnapshot({ createClient: working, now });
  assert.equal(created, 1, "cached for 20 s");

  const broken = () => {
    created++;
    return new TeamSpeakQueryClient({ host: "127.0.0.1", queryPort: 1, username: "u", password: "p", virtualServerPort: 9987, readyTimeoutMs: 500 });
  };
  clock += 30_000;
  const stale = await getViewerSnapshot({ createClient: broken, now });
  assert.ok(stale.ok && stale.stale, "last good tree, marked stale");
  assert.equal(created, 2);

  clock += 5_000;
  await getViewerSnapshot({ createClient: broken, now });
  assert.equal(created, 2, "no new login within 15 s of a failure");

  clock += 10 * 60_000;
  const gone = await getViewerSnapshot({ createClient: broken, now });
  assert.deepEqual(gone, { ok: false, error: "unavailable" });

  assert.deepEqual(await getViewerSnapshot({ createClient: () => null, now: () => clock + 60_000 }), { ok: false, error: "not_configured" });
});
