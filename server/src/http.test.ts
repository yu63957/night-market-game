import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { Actions } from "./actions";

// http.ts starts on import and rejects PORT=0. Override only the bind port in
// a fresh process so each case gets its own SQLite connection and environment.
const bootstrap = `
  const serve = Bun.serve;
  Bun.serve = options => {
    const server = serve({ ...options, port: 0 });
    console.log(server.port);
    return server;
  };
  await import("./server/src/http.ts");
`;

async function withServer(run: (post: ReturnType<typeof client>, owner: string) => Promise<void>) {
  const owner = crypto.randomUUID();
  const child = Bun.spawn([process.execPath, "-e", bootstrap], {
    cwd: resolve(import.meta.dir, "../.."),
    env: {
      ...process.env, DATABASE_PATH: ":memory:", BACKUP_ON_BOOT: "0",
      HOST: "127.0.0.1", PORT: "3000", OWNER_PASSWORD: owner,
    },
    stdout: "pipe",
    stderr: "ignore",
  });
  try {
    const { value } = await child.stdout.getReader().read();
    const port = Number(new TextDecoder().decode(value).split("\n")[0]);
    if (!Number.isInteger(port) || port <= 0) throw new Error("HTTP test server failed to start");
    await run(client(port), owner);
  } finally {
    child.kill();
    await child.exited;
  }
}

function client(port: number) {
  return async function post(name: string, body: unknown, status = 200, owner?: string, prefix = "api") {
    const response = await fetch(`http://127.0.0.1:${port}/${prefix}/${name}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(owner && { "x-owner-password": owner }),
      },
      body: JSON.stringify(body),
      redirect: "error",
    });
    expect(response.status, `${prefix}/${name}`).toBe(status);
    return await response.json() as Record<string, any>;
  };
}

test("both HTTP prefixes dispatch every action to request validation", () =>
  withServer(async post => {
    for (const prefix of ["api", "actions"]) {
      await post("unknownAction", null, 404, undefined, prefix);
      for (const [name, action] of Object.entries(Actions)) {
        const parsed = action.request.safeParse(null);
        if (parsed.success) throw new Error(`${name} needs a different invalid fixture`);
        const result = await post(name, null, 400, undefined, prefix);
        expect(result.error, name).toBe(parsed.error.issues[0]!.message);
      }
    }
  }));

test("guest tutorial settlement persists exactly once across HTTP requests", () =>
  withServer(async post => {
    const guest = await post("guestPlay", {});
    expect(guest.ok).toBe(true);
    const auth = { accountId: guest.accountId, token: guest.token, today: new Date().toISOString().slice(0, 10) };
    const before = await post("getState", auth);
    expect(before.isGuest).toBe(true);
    expect(before.state.nightCount).toBe(0);
    const night = {
      ...auth, expectedNight: 1, prepPortions: 20, pricePcts: [], focus: "balanced", eventChoice: 0,
    };
    const { settlement } = await post("playNight", night);
    expect(settlement.night).toBe(1);
    expect(settlement.served).toBeGreaterThan(0);
    await post("playNight", night, 400);
    const { state } = await post("getState", auth);
    expect(state.nightCount).toBe(1);
    expect(state.totalCustomers).toBe(before.state.totalCustomers + settlement.served);
    expect(state.totalProfit).toBe(before.state.totalProfit + settlement.profit);
  }));

test("formal login can submit one daily challenge and read its leaderboard entry", () =>
  withServer(async post => {
    const credentials = { username: "marketTest", password: crypto.randomUUID().slice(0, 24) };
    const account = await post("createAccount", { ...credentials, stallName: "Test stall" });
    expect(account.ok).toBe(true);
    const login = await post("login", credentials);
    expect(login.ok).toBe(true);
    expect(login.accountId).toBe(account.accountId);
    const auth = { accountId: login.accountId, token: login.token, today: new Date().toISOString().slice(0, 10) };
    const before = await post("getLeaderboards", auth);
    expect(before.isGuest).toBe(false);
    expect(before.challenge.myEntry).toBeNull();
    const challenge = { ...auth, prep: 50, pricePct: 0, focus: "balanced" };
    const result = await post("playChallenge", challenge);
    expect(result.trial).toBe(false);
    expect(result.rank).toBe(1);
    expect(result.reward).toBeGreaterThan(0);
    await post("playChallenge", challenge, 400);
    const after = await post("getLeaderboards", auth);
    expect(after.challenge.myEntry.score).toBe(result.score);
    expect(after.boards.challenge.totalPlayers).toBe(1);
    expect(after.boards.challenge.rows[0]).toMatchObject({
      rank: 1, isMe: true, username: login.username, value: result.score,
    });
  }));

test("only the owner can persist donation and launch configuration", () =>
  withServer(async (post, owner) => {
    const configs = {
      Donate: { url: "", goal: 500, raised: 20, note: "Test goal" },
      LaunchInfo: { supportContact: "help@example.org", domainReady: true, backupChecked: true },
    };
    for (const [name, config] of Object.entries(configs)) {
      const before = await post(`get${name}`, {});
      expect(before.isOwner).toBe(false);
      expect((await post(`set${name}`, config)).ok).toBe(false);
      expect((await post(`set${name}`, config, 200, crypto.randomUUID())).ok).toBe(false);
      const unchanged = await post(`get${name}`, {}, 200, owner);
      expect(unchanged).not.toMatchObject(config);
      expect((await post(`set${name}`, config, 200, owner)).ok).toBe(true);
      expect(await post(`get${name}`, {}, 200, owner)).toMatchObject({ ...config, isOwner: true });
    }
  }));
