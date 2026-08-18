import test from "node:test";
import assert from "node:assert/strict";
import { access, appendFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cliPath = join(repoRoot, "bin", "immersive-fiction-skills.mjs");
const skillNames = [
  "audit-fiction-continuity",
  "revise-fiction-prose",
  "write-immersive-fiction"
];

function runCli(args) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: repoRoot,
    encoding: "utf8",
    env: {
      ...process.env,
      NO_COLOR: "1"
    }
  });
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return false;
    }
    throw error;
  }
}

test("install, reject collision, update, list, and uninstall", async (context) => {
  const tempRoot = await mkdtemp(join(tmpdir(), "immersive-fiction-skills-test-"));
  const destRoot = join(tempRoot, "skills");
  context.after(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  const installResult = runCli(["install", "--dest", destRoot]);
  assert.equal(installResult.status, 0, installResult.stderr + installResult.stdout);

  for (const name of skillNames) {
    assert.equal(await exists(join(destRoot, name, "SKILL.md")), true);
  }

  const manifestPath = join(destRoot, ".immersive-fiction-skills.json");
  const installedManifest = JSON.parse(await readFile(manifestPath, "utf8"));
  assert.equal(installedManifest.packageVersion, "0.1.0");
  assert.deepEqual(Object.keys(installedManifest.skills).sort(), skillNames);

  const collisionResult = runCli(["install", "--dest", destRoot]);
  assert.equal(collisionResult.status, 1);
  assert.match(collisionResult.stderr, /Already present/);

  const installedMainSkill = join(destRoot, "write-immersive-fiction", "SKILL.md");
  await appendFile(installedMainSkill, "\nLOCAL EDIT THAT UPDATE MUST REPLACE\n", "utf8");

  const updateResult = runCli(["update", "--dest", destRoot]);
  assert.equal(updateResult.status, 0, updateResult.stderr + updateResult.stdout);
  const updatedMainSkill = await readFile(installedMainSkill, "utf8");
  assert.equal(updatedMainSkill.includes("LOCAL EDIT THAT UPDATE MUST REPLACE"), false);

  const listResult = runCli(["list", "--dest", destRoot]);
  assert.equal(listResult.status, 0, listResult.stderr + listResult.stdout);
  for (const name of skillNames) {
    assert.match(listResult.stdout, new RegExp(name + ": installed 0\\.1\\.0"));
  }

  const uninstallResult = runCli(["uninstall", "--dest", destRoot]);
  assert.equal(uninstallResult.status, 0, uninstallResult.stderr + uninstallResult.stdout);
  for (const name of skillNames) {
    assert.equal(await exists(join(destRoot, name)), false);
  }

  const uninstalledManifest = JSON.parse(await readFile(manifestPath, "utf8"));
  assert.deepEqual(uninstalledManifest.skills, {});
});

test("partial install updates only managed skills", async (context) => {
  const tempRoot = await mkdtemp(join(tmpdir(), "immersive-fiction-skills-partial-"));
  const destRoot = join(tempRoot, "skills");
  context.after(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  const installResult = runCli([
    "install",
    "write-immersive-fiction",
    "--dest",
    destRoot
  ]);
  assert.equal(installResult.status, 0, installResult.stderr + installResult.stdout);

  const updateResult = runCli(["update", "--dest", destRoot]);
  assert.equal(updateResult.status, 0, updateResult.stderr + updateResult.stdout);
  assert.match(updateResult.stdout, /Updated 1 skill/);

  assert.equal(await exists(join(destRoot, "write-immersive-fiction")), true);
  assert.equal(await exists(join(destRoot, "audit-fiction-continuity")), false);
  assert.equal(await exists(join(destRoot, "revise-fiction-prose")), false);
});

