"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");

const file = path.resolve(__dirname, "../flclash-adblock.js");
const script = new vm.Script(fs.readFileSync(file, "utf8") + "\nmain(input);");
const run = input => JSON.parse(JSON.stringify(script.runInNewContext({ input }, { timeout: 1500 })));
const fixture = () => ({
  mode: "rule",
  dns: { enable: false },
  proxies: [{ name: "Example", type: "http", server: "127.0.0.1", port: 18080 }],
  "proxy-groups": [
    { name: "Auto", type: "url-test", url: "https://check.example.org/", interval: 600, proxies: ["Example"] },
    { name: "Main", type: "select", proxies: ["Auto", "DIRECT"] }
  ],
  "rule-providers": {
    Existing: { type: "inline", behavior: "domain", payload: ["foo.example.org"] }
  },
  rules: [
    "GEOIP,LAN,DIRECT,no-resolve",
    "DOMAIN-SUFFIX,example.org,Auto",
    "RULE-SET,Existing,Main",
    "GEOIP,CN,DIRECT",
    "MATCH,Main"
  ]
});

test("only rules and rule-providers change; original order and settings survive", () => {
  const input = fixture();
  const out = run(input);
  assert.deepEqual(input, fixture());
  assert.equal(out.rules.length, input.rules.length + 2);
  assert.deepEqual(out.rules.splice(1, 2), ["AWAvenue", "anti-AD"].map(name =>
    "AND,((RULE-SET,FCAB-" + name + "),(NOT,((RULE-SET,FCAB-Preserve)))),REJECT"));
  for (const id of ["FCAB-AWAvenue", "FCAB-anti-AD", "FCAB-Preserve"]) delete out["rule-providers"][id];
  assert.deepEqual(out, input);
});

test("exactly two official domain feeds; no third-party mirrors or cache paths", () => {
  const out = run({ rules: ["MATCH,DIRECT"] });
  const providers = out["rule-providers"];
  const feeds = Object.values(providers).filter(p => p.type === "http");
  assert.deepEqual(feeds.map(p => p.url), [
    "https://raw.githubusercontent.com/TG-Twilight/AWAvenue-Ads-Rule/main/Filters/AWAvenue-Ads-Rule-Clash-No.Unwelcome.yaml",
    "https://raw.githubusercontent.com/privacy-protection-tools/anti-AD/master/anti-ad-clash.yaml"
  ]);
  for (const feed of feeds) {
    assert.deepEqual(feed, { type: "http", behavior: "domain", format: "yaml", url: feed.url, interval: 86400 });
  }
  assert.equal(out.rules[2], "MATCH,DIRECT");
  assert.equal(providers["FCAB-Preserve"].type, "inline");
  assert.ok(providers["FCAB-Preserve"].payload.includes("auth.wosms.cn"));
  assert.ok(providers["FCAB-Preserve"].payload.includes("ab.chatgpt.com"));
  assert.ok(out.rules.slice(0, 2).every(s => s.endsWith(",REJECT")));
});

test("reapplying the extension is idempotent", () => {
  const once = run(fixture());
  assert.deepEqual(run(run(once)), once);
});

test("colliding names are kept, including their existing references", () => {
  const input = fixture();
  for (const key of ["FCAB-AWAvenue", "FCAB-AWAvenue-2", "FCAB-anti-AD", "FCAB-Preserve"]) {
    input["rule-providers"][key] = { type: "inline", behavior: "domain", payload: ["test.example.org"] };
    input.rules.splice(-1, 0, "RULE-SET," + key + ",Main");
  }
  const out = run(input);
  assert.deepEqual(run(out), out);
  assert.match(out.rules[1], /FCAB-AWAvenue-3.*FCAB-Preserve-2/);
  assert.match(out.rules[2], /FCAB-anti-AD-2.*FCAB-Preserve-2/);
  for (const [name, def] of Object.entries(input["rule-providers"])) assert.deepEqual(out["rule-providers"][name], def);
  assert.deepEqual(out.rules.slice(3), input.rules.slice(1));
});

test("node-only, empty and malformed inputs are untouched", () => {
  for (const input of [null, {}, { proxies: [] }, { rules: [] }, { rules: "invalid" },
    { rules: ["MATCH,DIRECT"], "rule-providers": [] }]) assert.deepEqual(run(input), input);
});

test("insertion does not change an existing mode, fallback or original rejects", () => {
  const before = { mode: "global", rules: ["DOMAIN,deny.example,REJECT", "MATCH,Proxy"] };
  const out = run(before);
  assert.equal(out.mode, "global");
  assert.deepEqual(out.rules.slice(2), before.rules);
});

for (const android of [false, true]) {
  test("Concord offline -t: " + (android ? "Android loader" : "desktop loader"),
    { skip: !process.env.FLCLASH_CORE && "Set FLCLASH_CORE to run native checks" }, t => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fcab-"));
      t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
      const input = path.join(dir, "input.json");
      const recipe = path.join(dir, "recipe.json");
      fs.writeFileSync(input, JSON.stringify(fixture()));
      fs.writeFileSync(recipe, JSON.stringify({ compose: {
        source: { path: input, inbounds: false, system: false }, script: file
      } }));
      const args = ["-t", "-c", recipe, "--document"];
      if (android) args.push("--android");
      const result = spawnSync(process.env.FLCLASH_CORE, args, { cwd: dir, timeout: 15000, encoding: "utf8" });
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stderr + result.stdout);
      const { warnings, document } = JSON.parse(result.stdout);
      assert.deepEqual(warnings, []);
      for (const rule of run(fixture()).rules) assert.ok(document.includes(rule), rule);
    });
}
