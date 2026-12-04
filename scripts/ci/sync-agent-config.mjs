import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const errors = [];

function fail(message) {
  errors.push(message);
}

function readUtf8(relPath) {
  const absPath = path.join(ROOT, relPath);
  if (!existsSync(absPath)) {
    fail(`Missing required file: ${relPath}`);
    return null;
  }
  return readFileSync(absPath, 'utf8');
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    return null;
  }
  const block = match[1];
  const nameMatch = block.match(/^name:\s*(.+)$/m);
  const descMatch = block.match(/^description:\s*(.+)$/m);
  const modelMatch = block.match(/^model:\s*(.+)$/m);
  return {
    name: nameMatch ? nameMatch[1].trim().replace(/^['"]|['"]$/g, '') : '',
    hasDescription: Boolean(descMatch && descMatch[1].trim().length > 0),
    hasModel: Boolean(modelMatch),
  };
}

// 1. Check required governance files exist
for (const rel of ['AGENTS.md', 'GEMINI.md', 'CLAUDE.md', '.agents/COORDINATION.md']) {
  readUtf8(rel);
}

// 2. Check .agents/skills.json references .agents/skills
const skillsJsonRaw = readUtf8('.agents/skills.json');
if (skillsJsonRaw !== null) {
  try {
    const skillsJson = JSON.parse(skillsJsonRaw);
    const entries = Array.isArray(skillsJson.entries) ? skillsJson.entries : [];
    const hasSkillsPath = entries.some((entry) => entry && entry.path === '.agents/skills');
    if (!hasSkillsPath) {
      fail('.agents/skills.json must include an entry with path ".agents/skills".');
    }
  } catch (err) {
    fail(`.agents/skills.json is not valid JSON: ${err.message}`);
  }
}

// 3. Check every .agents/skills/<name>/SKILL.md has valid YAML frontmatter (name + description)
const skillsDir = path.join(ROOT, '.agents', 'skills');
if (!existsSync(skillsDir)) {
  fail('Missing directory: .agents/skills');
} else {
  const skillDirs = readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  if (skillDirs.length === 0) {
    fail('No skills found under .agents/skills/.');
  }

  for (const dir of skillDirs) {
    const relSkill = `.agents/skills/${dir.name}/SKILL.md`;
    const absSkill = path.join(ROOT, relSkill);
    if (!existsSync(absSkill) || !statSync(absSkill).isFile()) {
      fail(`Missing SKILL.md for skill directory: .agents/skills/${dir.name}`);
      continue;
    }
    const content = readFileSync(absSkill, 'utf8');
    const fm = parseFrontmatter(content);
    if (!fm) {
      fail(`${relSkill} is missing YAML frontmatter.`);
      continue;
    }
    if (!fm.name) {
      fail(`${relSkill} frontmatter is missing "name".`);
    } else if (fm.name !== dir.name) {
      fail(`${relSkill} frontmatter name "${fm.name}" does not match folder "${dir.name}".`);
    }
    if (!fm.hasDescription) {
      fail(`${relSkill} frontmatter is missing "description".`);
    }
  }
}

// 4. Check .gemini/agents/*.md do not hardcode a model: field
const agentsDir = path.join(ROOT, '.gemini', 'agents');
if (existsSync(agentsDir)) {
  const agentFiles = readdirSync(agentsDir).filter((name) => name.endsWith('.md')).sort();
  for (const file of agentFiles) {
    const rel = `.gemini/agents/${file}`;
    const content = readFileSync(path.join(ROOT, rel), 'utf8');
    const fm = parseFrontmatter(content);
    if (!fm || !fm.name || !fm.hasDescription) {
      fail(`${rel} must include YAML frontmatter with "name" and "description".`);
    } else if (fm.hasModel) {
      fail(`${rel} must not hardcode a "model:" field in frontmatter.`);
    }
  }
}

// 5. Check .gemini/settings.json contextFileName & MCP server parity with .codex/config.toml
const geminiSettingsRaw = readUtf8('.gemini/settings.json');
const codexConfigRaw = readUtf8('.codex/config.toml');

if (geminiSettingsRaw !== null) {
  try {
    const geminiSettings = JSON.parse(geminiSettingsRaw);
    const contextFiles = Array.isArray(geminiSettings.contextFileName)
      ? geminiSettings.contextFileName
      : [];
    for (const requiredContext of ['GEMINI.md', 'AGENTS.md']) {
      if (!contextFiles.includes(requiredContext)) {
        fail(`.gemini/settings.json contextFileName must include "${requiredContext}".`);
      }
    }

    const mcpServers =
      geminiSettings.mcpServers && typeof geminiSettings.mcpServers === 'object'
        ? Object.keys(geminiSettings.mcpServers)
        : [];
    if (codexConfigRaw !== null) {
      for (const serverName of mcpServers) {
        const escaped = serverName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const sectionRegex = new RegExp(`^\\[mcp_servers\\.${escaped}\\]`, 'm');
        if (!sectionRegex.test(codexConfigRaw)) {
          fail(
            `MCP server "${serverName}" in .gemini/settings.json is missing [mcp_servers.${serverName}] in .codex/config.toml.`,
          );
        }
      }
    }
  } catch (err) {
    fail(`.gemini/settings.json is not valid JSON: ${err.message}`);
  }
}

if (errors.length > 0) {
  console.error('[agents:check] Agent config verification failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('[agents:check] Gemini, Codex, Claude, and shared skills configuration passed.');
