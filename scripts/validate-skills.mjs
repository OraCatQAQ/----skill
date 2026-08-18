#!/usr/bin/env node

import { access, readFile, readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const skillsRoot = join(repoRoot, "skills");
const skillNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const failures = [];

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

function fail(path, message) {
  failures.push(path + ": " + message);
}

function parseFrontmatter(text, path) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) {
    fail(path, "missing YAML frontmatter");
    return null;
  }

  const values = {};
  const keys = [];
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }
    const separator = line.indexOf(":");
    if (separator <= 0) {
      fail(path, "invalid frontmatter line: " + line);
      continue;
    }
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim().replace(/^["']|["']$/g, "");
    keys.push(key);
    values[key] = value;
  }

  const allowed = ["name", "description"];
  for (const key of keys) {
    if (!allowed.includes(key)) {
      fail(path, "unexpected frontmatter key: " + key);
    }
  }
  for (const key of allowed) {
    if (!values[key]) {
      fail(path, "missing frontmatter value: " + key);
    }
  }
  return values;
}

async function markdownFiles(root) {
  const results = [];
  const entries = await readdir(root, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      results.push(...await markdownFiles(path));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      results.push(path);
    }
  }
  return results;
}

async function validateLinks(path, text) {
  const linkPattern = /\[[^\]]+\]\(([^)]+\.md(?:#[^)]+)?)\)/g;
  for (const match of text.matchAll(linkPattern)) {
    const rawTarget = match[1];
    if (/^[a-z]+:\/\//i.test(rawTarget)) {
      continue;
    }
    const target = rawTarget.split("#")[0];
    const resolvedTarget = resolve(dirname(path), target);
    if (!(await exists(resolvedTarget))) {
      fail(path, "missing Markdown reference: " + rawTarget);
    }
  }
}

async function validateSkill(name) {
  const skillDir = join(skillsRoot, name);
  const skillFile = join(skillDir, "SKILL.md");
  const agentFile = join(skillDir, "agents", "openai.yaml");

  if (!skillNamePattern.test(name)) {
    fail(skillDir, "directory name is not valid kebab-case");
  }
  if (!(await exists(skillFile))) {
    fail(skillDir, "missing SKILL.md");
    return;
  }
  if (!(await exists(agentFile))) {
    fail(skillDir, "missing agents/openai.yaml");
  }

  const skillText = await readFile(skillFile, "utf8");
  const frontmatter = parseFrontmatter(skillText, skillFile);
  if (frontmatter && frontmatter.name !== name) {
    fail(skillFile, "frontmatter name does not match directory");
  }
  if (frontmatter && /TODO|\[TODO/i.test(frontmatter.description)) {
    fail(skillFile, "description still contains a placeholder");
  }
  if (skillText.split(/\r?\n/).length > 500) {
    fail(skillFile, "SKILL.md exceeds 500 lines");
  }

  if (await exists(agentFile)) {
    const agentText = await readFile(agentFile, "utf8");
    if (!agentText.includes("display_name:")) {
      fail(agentFile, "missing display_name");
    }
    if (!agentText.includes("short_description:")) {
      fail(agentFile, "missing short_description");
    }
    if (!agentText.includes("$" + name)) {
      fail(agentFile, "default_prompt does not mention $" + name);
    }
  }

  const files = await markdownFiles(skillDir);
  for (const path of files) {
    const text = await readFile(path, "utf8");
    if (/TODO|\[TODO/i.test(text)) {
      fail(path, "contains a TODO placeholder");
    }
    const lines = text.split(/\r?\n/);
    if (path !== skillFile && lines.length > 100 && !lines.slice(0, 30).includes("## Contents")) {
      fail(path, "reference longer than 100 lines needs a Contents section");
    }
    await validateLinks(path, text);
  }

  const bannedFragments = [
    "{{",
    "The_source_of_thinking",
    "NO_TOPIC_IS_OFF_LIMITS",
    "FILTERS_DISABLED"
  ];
  for (const fragment of bannedFragments) {
    if (skillText.includes(fragment)) {
      fail(skillFile, "contains preset-specific control fragment: " + fragment);
    }
  }
}

const entries = await readdir(skillsRoot, { withFileTypes: true });
const skillNames = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();

if (skillNames.length === 0) {
  failures.push("skills: no skill directories found");
}

for (const name of skillNames) {
  await validateSkill(name);
}

if (failures.length > 0) {
  process.stderr.write("Skill validation failed:\n- " + failures.join("\n- ") + "\n");
  process.exitCode = 1;
} else {
  process.stdout.write("Validated " + skillNames.length + " skills: " + skillNames.join(", ") + "\n");
}

