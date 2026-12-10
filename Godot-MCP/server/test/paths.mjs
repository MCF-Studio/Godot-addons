// Unit tests of path containment and LSP host rules (no Godot needed): npm run test:unit
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { insideProject, isLoopbackHost } from "../dist/paths.js";

const base = mkdtempSync(path.join(os.tmpdir(), "godot-mcp-paths-"));
let failures = 0;
const check = (name, fn) => {
  try {
    fn();
    console.log(`ok     ${name}`);
  } catch (e) {
    failures++;
    console.log(`FAIL   ${name}: ${e.message}`);
  }
};

try {
  const project = path.join(base, "project");
  const outside = path.join(base, "secret");
  mkdirSync(path.join(project, "scripts"), { recursive: true });
  mkdirSync(outside);
  writeFileSync(path.join(project, "scripts", "a.gd"), "extends Node\n");
  writeFileSync(path.join(project, "..", "project-evil.gd"), "x\n"); // same prefix, outside the project
  writeFileSync(path.join(outside, "key.txt"), "secret\n");
  symlinkSync(outside, path.join(project, "link"), "junction");

  check("file inside the project", () => assert.equal(insideProject(project, path.join(project, "scripts", "a.gd")), path.join(project, "scripts", "a.gd")));
  check("file outside the project", () => assert.equal(insideProject(project, path.join(outside, "key.txt")), undefined));
  check("'..' escaping the project", () => assert.equal(insideProject(project, path.join(project, "scripts", "..", "..", "secret", "key.txt")), undefined));
  check("sibling with the same prefix", () => assert.equal(insideProject(project, path.join(base, "project-evil.gd")), undefined));
  check("link inside the project leading outside", () => assert.equal(insideProject(project, path.join(project, "link", "key.txt")), undefined));
  check("missing file", () => assert.equal(insideProject(project, path.join(project, "nope.gd")), undefined));
  if (process.platform === "win32") {
    check("case-insensitive on Windows", () => assert.ok(insideProject(project.toUpperCase(), path.join(project, "scripts", "a.gd"))));
  }
  check("loopback hosts only", () => {
    for (const h of ["127.0.0.1", "localhost", "::1"]) assert.ok(isLoopbackHost(h), h);
    for (const h of ["0.0.0.0", "192.168.1.10", "evil.example", "127.0.0.1.evil.example", ""]) assert.ok(!isLoopbackHost(h), h);
  });
} finally {
  rmSync(base, { recursive: true, force: true });
}
console.log(failures ? `== FAIL (${failures})` : "== OK");
process.exit(failures ? 1 : 0);
