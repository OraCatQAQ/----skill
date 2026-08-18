#!/usr/bin/env node

import { access, cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageInfo = JSON.parse(await readFile(join(packageRoot, "package.json"), "utf8"));
const sourceRoot = join(packageRoot, "skills");
const manifestName = ".immersive-fiction-skills.json";
const skillNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function usageError(message) {
  const error = new Error(message);
  error.isUsageError = true;
  return error;
}

function printUsage() {
  process.stdout.write([
    "Immersive Fiction Skills " + packageInfo.version,
    "",
    "Usage:",
    "  immersive-fiction-skills install [skill...] [--dest PATH] [--force]",
    "  immersive-fiction-skills update [skill...] [--dest PATH]",
    "  immersive-fiction-skills uninstall [skill...] [--dest PATH]",
    "  immersive-fiction-skills list [--dest PATH]",
    "  immersive-fiction-skills doctor",
    "  immersive-fiction-skills --version",
    "",
    "Without skill names, install selects all bundled skills, update selects all",
    "skills previously installed by this package, and uninstall removes all",
    "skills managed by this package.",
    "",
    "--dest points directly to a skills directory. By default the destination is",
    "CODEX_HOME/skills or the current user's .codex/skills directory.",
    ""
  ].join("\n"));
}

function parseArguments(argv) {
  const args = [...argv];
  let command = "help";
  const names = [];
  const options = {
    dest: null,
    force: false
  };

  if (args.length > 0 && !args[0].startsWith("-")) {
    command = args.shift();
  }

  while (args.length > 0) {
    const arg = args.shift();

    if (arg === "--dest") {
      if (args.length === 0) {
        throw usageError("--dest requires an absolute or relative path.");
      }
      options.dest = args.shift();
      continue;
    }

    if (arg.startsWith("--dest=")) {
      options.dest = arg.slice("--dest=".length);
      if (!options.dest) {
        throw usageError("--dest requires a path.");
      }
      continue;
    }

    if (arg === "--force") {
      options.force = true;
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      command = "help";
      continue;
    }

    if (arg === "--version" || arg === "-v") {
      command = "version";
      continue;
    }

    if (arg.startsWith("-")) {
      throw usageError("Unknown option: " + arg);
    }

    names.push(arg);
  }

  return { command, names, options };
}

async function pathExists(path) {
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

function assertSkillName(name) {
  if (!skillNamePattern.test(name)) {
    throw usageError("Invalid skill name: " + name);
  }
}

function safeChildPath(root, name) {
  assertSkillName(name);
  const rootPath = resolve(root);
  const targetPath = resolve(rootPath, name);
  const relation = relative(rootPath, targetPath);

  if (!relation || relation.startsWith("..") || isAbsolute(relation)) {
    throw new Error("Refusing unsafe destination path for skill: " + name);
  }

  return targetPath;
}

function destinationRoot(destOption) {
  if (destOption) {
    return resolve(destOption);
  }

  const configuredRoot = process.env.CODEX_HOME
    ? resolve(process.env.CODEX_HOME)
    : join(homedir(), ".codex");

  return join(configuredRoot, "skills");
}

async function discoverSourceSkills() {
  const entries = await readdir(sourceRoot, { withFileTypes: true });
  const names = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    assertSkillName(entry.name);
    const skillFile = join(sourceRoot, entry.name, "SKILL.md");
    if (!(await pathExists(skillFile))) {
      throw new Error("Bundled skill is missing SKILL.md: " + entry.name);
    }
    names.push(entry.name);
  }

  names.sort();
  if (names.length === 0) {
    throw new Error("No bundled skills were found in " + sourceRoot);
  }
  return names;
}

function emptyManifest() {
  return {
    schemaVersion: 1,
    packageName: packageInfo.name,
    packageVersion: null,
    updatedAt: null,
    skills: {}
  };
}

async function readManifest(destRoot) {
  const manifestPath = join(destRoot, manifestName);
  if (!(await pathExists(manifestPath))) {
    return emptyManifest();
  }

  let parsed;
  try {
    parsed = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    throw new Error("Cannot read installer manifest at " + manifestPath + ": " + error.message);
  }

  if (parsed.packageName !== packageInfo.name || !parsed.skills || typeof parsed.skills !== "object") {
    throw new Error("Installer manifest is not owned by " + packageInfo.name + ": " + manifestPath);
  }

  return parsed;
}

async function writeManifest(destRoot, manifest) {
  await mkdir(destRoot, { recursive: true });
  const manifestPath = join(destRoot, manifestName);
  const tempPath = join(
    destRoot,
    manifestName + "." + process.pid + "." + Date.now() + ".tmp"
  );

  try {
    await writeFile(tempPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    await rename(tempPath, manifestPath);
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }
}

function cloneManifest(manifest) {
  return JSON.parse(JSON.stringify(manifest));
}

function normalizeRequested(names, available) {
  if (names.includes("all")) {
    if (names.length !== 1) {
      throw usageError("Use either all or explicit skill names, not both.");
    }
    return [...available];
  }

  const selected = names.length > 0 ? [...new Set(names)] : [...available];
  for (const name of selected) {
    assertSkillName(name);
    if (!available.includes(name)) {
      throw usageError(
        "Unknown bundled skill: " + name + ". Available: " + available.join(", ")
      );
    }
  }
  return selected;
}

async function copySkillsToStage(stageRoot, selected) {
  for (const name of selected) {
    const sourcePath = join(sourceRoot, name);
    const stagePath = safeChildPath(stageRoot, name);
    await cp(sourcePath, stagePath, {
      recursive: true,
      force: false,
      errorOnExist: true,
      preserveTimestamps: true
    });

    if (!(await pathExists(join(stagePath, "SKILL.md")))) {
      throw new Error("Staged skill is incomplete: " + name);
    }
  }
}

async function rollbackReplacement(destRoot, newPaths, backups) {
  let failure = null;

  for (const name of [...newPaths].reverse()) {
    const targetPath = safeChildPath(destRoot, name);
    try {
      await rm(targetPath, { recursive: true, force: true });
    } catch (error) {
      failure = failure || error;
    }
  }

  for (const backup of [...backups].reverse()) {
    try {
      if (await pathExists(backup.backupPath)) {
        await rename(backup.backupPath, backup.targetPath);
      }
    } catch (error) {
      failure = failure || error;
    }
  }

  return failure;
}

async function installOrUpdate(command, requestedNames, options) {
  if (command === "update" && options.force) {
    throw usageError("--force is only valid with install.");
  }

  const available = await discoverSourceSkills();
  const destRoot = destinationRoot(options.dest);
  await mkdir(destRoot, { recursive: true });
  const manifest = await readManifest(destRoot);

  let selected;
  if (command === "update" && requestedNames.length === 0) {
    selected = Object.keys(manifest.skills)
      .filter((name) => available.includes(name))
      .sort();
    if (selected.length === 0) {
      throw usageError("No managed skills are installed. Run install first.");
    }
  } else {
    selected = normalizeRequested(requestedNames, available);
  }

  if (command === "update") {
    for (const name of selected) {
      if (!manifest.skills[name]) {
        throw usageError(name + " is not managed by this package. Run install " + name + " first.");
      }
    }
  }

  if (command === "install" && !options.force) {
    const collisions = [];
    for (const name of selected) {
      if (await pathExists(safeChildPath(destRoot, name))) {
        collisions.push(name);
      }
    }

    if (collisions.length > 0) {
      throw usageError(
        "Already present: " + collisions.join(", ") +
        ". Use update for managed skills or install --force to replace deliberately."
      );
    }
  }

  const stageRoot = await mkdtemp(join(destRoot, ".immersive-fiction-skills-stage-"));
  const backupRoot = await mkdtemp(join(destRoot, ".immersive-fiction-skills-backup-"));
  const newPaths = [];
  const backups = [];

  try {
    await copySkillsToStage(stageRoot, selected);

    for (const name of selected) {
      const targetPath = safeChildPath(destRoot, name);
      const stagePath = safeChildPath(stageRoot, name);

      if (await pathExists(targetPath)) {
        const backupPath = safeChildPath(backupRoot, name);
        await rename(targetPath, backupPath);
        backups.push({ name, targetPath, backupPath });
      }

      await rename(stagePath, targetPath);
      newPaths.push(name);
    }

    const now = new Date().toISOString();
    const nextManifest = cloneManifest(manifest);
    nextManifest.schemaVersion = 1;
    nextManifest.packageName = packageInfo.name;
    nextManifest.packageVersion = packageInfo.version;
    nextManifest.updatedAt = now;

    for (const name of selected) {
      const previous = manifest.skills[name];
      nextManifest.skills[name] = {
        version: packageInfo.version,
        installedAt: previous && previous.installedAt ? previous.installedAt : now,
        updatedAt: now
      };
    }

    await writeManifest(destRoot, nextManifest);
  } catch (error) {
    const rollbackError = await rollbackReplacement(destRoot, newPaths, backups);
    await rm(stageRoot, { recursive: true, force: true }).catch(() => {});

    if (!rollbackError) {
      await rm(backupRoot, { recursive: true, force: true }).catch(() => {});
      throw error;
    }

    throw new Error(
      error.message + ". Rollback also failed; recovery files remain in " + backupRoot +
      ". Rollback error: " + rollbackError.message
    );
  }

  await rm(stageRoot, { recursive: true, force: true });
  await rm(backupRoot, { recursive: true, force: true });

  const verb = command === "install" ? "Installed" : "Updated";
  process.stdout.write(
    verb + " " + selected.length + " skill(s) at package version " +
    packageInfo.version + ":\n- " + selected.join("\n- ") +
    "\nDestination: " + destRoot + "\n"
  );
}

async function uninstall(requestedNames, options) {
  if (options.force) {
    throw usageError("--force is not supported by uninstall.");
  }

  const destRoot = destinationRoot(options.dest);
  await mkdir(destRoot, { recursive: true });
  const manifest = await readManifest(destRoot);
  const managed = Object.keys(manifest.skills).sort();

  let selected;
  if (requestedNames.length === 0 || requestedNames.includes("all")) {
    if (requestedNames.length > 1) {
      throw usageError("Use either all or explicit skill names, not both.");
    }
    selected = managed;
  } else {
    selected = [...new Set(requestedNames)];
  }

  if (selected.length === 0) {
    throw usageError("No managed skills are installed.");
  }

  for (const name of selected) {
    assertSkillName(name);
    if (!manifest.skills[name]) {
      throw usageError(name + " is not managed by this package.");
    }
  }

  const backupRoot = await mkdtemp(join(destRoot, ".immersive-fiction-skills-uninstall-"));
  const moved = [];

  try {
    for (const name of selected) {
      const targetPath = safeChildPath(destRoot, name);
      if (await pathExists(targetPath)) {
        const backupPath = safeChildPath(backupRoot, name);
        await rename(targetPath, backupPath);
        moved.push({ name, targetPath, backupPath });
      }
    }

    const nextManifest = cloneManifest(manifest);
    for (const name of selected) {
      delete nextManifest.skills[name];
    }
    nextManifest.packageVersion = packageInfo.version;
    nextManifest.updatedAt = new Date().toISOString();
    await writeManifest(destRoot, nextManifest);
  } catch (error) {
    let rollbackError = null;
    for (const item of [...moved].reverse()) {
      try {
        if (await pathExists(item.backupPath)) {
          await rename(item.backupPath, item.targetPath);
        }
      } catch (restoreError) {
        rollbackError = rollbackError || restoreError;
      }
    }

    if (!rollbackError) {
      await rm(backupRoot, { recursive: true, force: true }).catch(() => {});
      throw error;
    }

    throw new Error(
      error.message + ". Rollback also failed; recovery files remain in " + backupRoot +
      ". Rollback error: " + rollbackError.message
    );
  }

  await rm(backupRoot, { recursive: true, force: true });
  process.stdout.write(
    "Uninstalled " + selected.length + " managed skill(s):\n- " +
    selected.join("\n- ") + "\nDestination: " + destRoot + "\n"
  );
}

async function listSkills(options) {
  const available = await discoverSourceSkills();
  const destRoot = destinationRoot(options.dest);
  const manifest = await readManifest(destRoot);
  const allNames = [...new Set([...available, ...Object.keys(manifest.skills)])].sort();
  const lines = [];

  for (const name of allNames) {
    const targetPath = safeChildPath(destRoot, name);
    const present = await pathExists(targetPath);
    const managed = manifest.skills[name];
    let state = "not installed";

    if (managed && present) {
      state = "installed " + managed.version;
    } else if (managed && !present) {
      state = "managed but missing";
    } else if (!managed && present) {
      state = "present but unmanaged";
    }

    lines.push("- " + name + ": " + state);
  }

  process.stdout.write(
    "Package version: " + packageInfo.version + "\n" +
    "Destination: " + destRoot + "\n" +
    lines.join("\n") + "\n"
  );
}

async function doctor() {
  const names = await discoverSourceSkills();
  for (const name of names) {
    const skillDir = join(sourceRoot, name);
    const skillText = await readFile(join(skillDir, "SKILL.md"), "utf8");
    const expectedName = "name: " + name;
    if (!skillText.startsWith("---\n") || !skillText.includes("\n" + expectedName + "\n")) {
      throw new Error("SKILL.md frontmatter name does not match directory: " + name);
    }
    if (!(await pathExists(join(skillDir, "agents", "openai.yaml")))) {
      throw new Error("Missing agents/openai.yaml: " + name);
    }
  }

  process.stdout.write(
    "Package " + packageInfo.name + " " + packageInfo.version +
    " contains " + names.length + " valid skill source directories.\n"
  );
}

async function main() {
  const parsed = parseArguments(process.argv.slice(2));

  switch (parsed.command) {
    case "help":
      printUsage();
      return;
    case "version":
      process.stdout.write(packageInfo.version + "\n");
      return;
    case "install":
    case "update":
      await installOrUpdate(parsed.command, parsed.names, parsed.options);
      return;
    case "uninstall":
      await uninstall(parsed.names, parsed.options);
      return;
    case "list":
      if (parsed.names.length > 0) {
        throw usageError("list does not accept skill names.");
      }
      await listSkills(parsed.options);
      return;
    case "doctor":
      if (parsed.names.length > 0 || parsed.options.dest || parsed.options.force) {
        throw usageError("doctor does not accept skill names or destination options.");
      }
      await doctor();
      return;
    default:
      throw usageError("Unknown command: " + parsed.command);
  }
}

main().catch((error) => {
  process.stderr.write("Error: " + error.message + "\n");
  if (error.isUsageError) {
    process.stderr.write("Run with --help for usage.\n");
  }
  process.exitCode = 1;
});

