#!/usr/bin/env node
/**
 * spec-harness CLI（零依赖 Node.js ESM）
 * 跨模型 AI 软件工程方法论、技能分发与确定性硬护栏命令行工具
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HARNESS_ROOT = path.resolve(__dirname, '..');
const HOME = os.homedir();

const GLOBAL_SKILL_DIRS = [
  { label: '通用标准 (.agents)', dir: path.join(HOME, '.agents', 'skills') },
  { label: 'Claude Code', dir: path.join(HOME, '.claude', 'skills') },
  { label: 'OpenAI Codex', dir: path.join(HOME, '.codex', 'skills') },
  { label: 'Cursor', dir: path.join(HOME, '.cursor', 'skills') },
];

const CONFIG_DIR = path.join(HOME, '.config', 'spec-harness');
const CONFIG_ROOT_FILE = path.join(CONFIG_DIR, 'root');
const CONFIG_PACKS_FILE = path.join(CONFIG_DIR, 'packs.json');
const LOCAL_BIN_DIR = path.join(HOME, '.local', 'bin');
const LOCAL_BIN_LINK = path.join(LOCAL_BIN_DIR, 'spec-harness');

const HOOK_START = '# >>> spec-harness pre-commit >>>';
const HOOK_END = '# <<< spec-harness pre-commit <<<';

const ECOSYSTEM_PACKS = {
  react: {
    label: 'React / Next.js（Vercel 官方 70+ 条性能与组件规则）',
    args: ['-y', 'skills', 'add', '-g', 'vercel-labs/agent-skills', '--skill', 'vercel-react-best-practices'],
  },
  vue: {
    label: 'Vue / Vite / TS（Anthony Fu 核心生态最佳实践）',
    args: ['-y', 'skills', 'add', '-g', 'antfu/skills', '--skill', 'antfu'],
  },
  nestjs: {
    label: 'NestJS（40 条企业级 DI、DTO 与安全守卫规则）',
    args: ['-y', 'skills', 'add', '-g', 'kadajett/agent-nestjs-skills', '--skill', 'nestjs-best-practices'],
  },
  python: {
    label: 'Python / FastAPI（生产级异步与接口最佳实践）',
    args: ['-y', 'skills', 'add', '-g', 'Mindrally/skills', '--skill', 'python', '--skill', 'fastapi-python'],
  },
  security: {
    label: '安全审计（Trail of Bits 漏洞与安全代码审查）',
    args: ['-y', 'skills', 'add', '-g', 'trailofbits/skills'],
  },
  superpowers: {
    label: '工程工作流（obra/superpowers 原版完整包）',
    args: ['-y', 'skills', 'add', '-g', 'obra/superpowers'],
  },
};

function readInstalledPacks() {
  try {
    if (fs.existsSync(CONFIG_PACKS_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_PACKS_FILE, 'utf8'));
    }
  } catch {
    // ignore corrupted cache
  }
  return {};
}

function saveInstalledPacks(packsObj) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PACKS_FILE, `${JSON.stringify(packsObj, null, 2)}\n`, 'utf8');
}

function detectTechStacks(targetRepo) {
  const detected = new Set();
  const ignoreDirs = new Set(['node_modules', '.git', '.ai-local', 'dist', 'build', 'target', '.venv', 'venv', '__pycache__']);

  function scanDir(dir, depth) {
    if (depth > 2 || !fs.existsSync(dir)) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isFile()) {
        if (entry.name === 'package.json') {
          try {
            const pkg = JSON.parse(fs.readFileSync(full, 'utf8'));
            const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
            if (deps.react || deps.next) detected.add('react');
            if (deps.vue || deps.nuxt) detected.add('vue');
            if (deps['@nestjs/core']) detected.add('nestjs');
          } catch {
            // 忽略非法 JSON
          }
        } else if (entry.name === 'nest-cli.json') {
          detected.add('nestjs');
        } else if (['pyproject.toml', 'requirements.txt', 'Pipfile', 'setup.py'].includes(entry.name)) {
          detected.add('python');
        } else if (['pom.xml', 'build.gradle', 'build.gradle.kts'].includes(entry.name)) {
          detected.add('java');
        }
      } else if (entry.isDirectory() && !ignoreDirs.has(entry.name) && depth < 2) {
        scanDir(full, depth + 1);
      }
    }
  }

  scanDir(targetRepo, 0);
  return Array.from(detected).sort();
}

function getSkills() {
  const skillsDir = path.join(HARNESS_ROOT, 'skills');
  if (!fs.existsSync(skillsDir)) return [];
  return fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsDir, entry.name, 'SKILL.md')))
    .map((entry) => ({
      name: entry.name,
      src: path.join(skillsDir, entry.name),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function safeResolveAsset(relPath) {
  const normalized = relPath.replace(/^\/+/, '');
  const resolved = path.resolve(HARNESS_ROOT, normalized);
  if (!resolved.startsWith(HARNESS_ROOT + path.sep) && resolved !== HARNESS_ROOT) {
    throw new Error(`非法路径，禁止访问 spec-harness 目录之外的文件：${relPath}`);
  }
  return resolved;
}

function listFilesRecursive(dir, base = HARNESS_ROOT) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full, base));
    } else {
      results.push(path.relative(base, full));
    }
  }
  return results.sort();
}

function createSymlink(target, linkPath) {
  fs.mkdirSync(path.dirname(linkPath), { recursive: true });
  try {
    const stat = fs.lstatSync(linkPath);
    if (stat.isSymbolicLink()) {
      fs.unlinkSync(linkPath);
    } else {
      return { status: 'skipped', reason: '目标位置已存在非软链文件或目录' };
    }
  } catch {
    // 目标尚不存在
  }
  fs.symlinkSync(target, linkPath);
  return { status: 'linked' };
}

function ensureGitRepo(targetRepo) {
  try {
    execFileSync('git', ['-C', targetRepo, 'rev-parse', '--is-inside-work-tree'], { stdio: 'ignore' });
  } catch {
    console.error(`[错误] '${targetRepo}' 不是有效的 Git 仓库。`);
    process.exit(2);
  }
}

function resolveGitPath(targetRepo, gitSubPath) {
  let resolved = execFileSync('git', ['-C', targetRepo, 'rev-parse', '--git-path', gitSubPath], {
    encoding: 'utf8',
  }).trim();
  if (!path.isAbsolute(resolved)) {
    resolved = path.join(targetRepo, resolved);
  }
  return resolved;
}

function cmdInstall() {
  const skills = getSkills();
  console.log(`spec-harness 源码根目录：${HARNESS_ROOT}`);
  console.log(`共发现 ${skills.length} 个技能：${skills.map((s) => s.name).join('、')}\n`);

  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_ROOT_FILE, `${HARNESS_ROOT}\n`, 'utf8');
  console.log(`[成功] 已记录全局根路径 -> ${CONFIG_ROOT_FILE}`);

  const binRes = createSymlink(path.join(HARNESS_ROOT, 'bin', 'spec-harness.mjs'), LOCAL_BIN_LINK);
  if (binRes.status === 'linked') {
    console.log(`[成功] 已注册全局 CLI 软链 -> ${LOCAL_BIN_LINK}`);
  } else {
    console.log(`[提示] 跳过 CLI 软链（${LOCAL_BIN_LINK}）：${binRes.reason}`);
  }

  console.log('\n正在将技能软链至主流 Coding Agent 全局发现目录（本机唯一真相源，零重复拷贝）：');
  for (const target of GLOBAL_SKILL_DIRS) {
    for (const skill of skills) {
      const dest = path.join(target.dir, skill.name);
      const res = createSymlink(skill.src, dest);
      if (res.status === 'linked') {
        console.log(`  [成功] ${target.label}：${skill.name}`);
      } else {
        console.log(`  [跳过] ${target.label}：${dest}（${res.reason}）`);
      }
    }
  }

  const inPath = (process.env.PATH || '').split(path.delimiter).includes(LOCAL_BIN_DIR);
  console.log('\n安装完成！你电脑上的 Claude Code、Codex、Cursor、Antigravity 等工具现在会在任意项目中自动发现上述技能。');
  if (!inPath) {
    console.log('\n[建议] 为了能在任意终端目录直接输入 `spec-harness`，任选以下一种方式即可：');
    console.log(`  方式 1（推荐）：在仓库根目录执行一次 npm link`);
    console.log(`  方式 2：将 ~/.local/bin 加入 ~/.zshrc：export PATH="$HOME/.local/bin:$PATH"`);
  }

  console.log('\n[可选] 如需在 Claude Desktop / Cursor / Antigravity 中按需检索知识库，可将以下 MCP 配置粘贴到客户端：');
  console.log(
    JSON.stringify(
      {
        mcpServers: {
          'spec-harness': {
            command: 'node',
            args: [path.join(HARNESS_ROOT, 'bin', 'spec-harness.mjs'), 'mcp'],
          },
        },
      },
      null,
      2
    )
  );
}

function cmdUninstall() {
  const skills = getSkills();
  let removed = 0;

  for (const target of GLOBAL_SKILL_DIRS) {
    for (const skill of skills) {
      const dest = path.join(target.dir, skill.name);
      try {
        const stat = fs.lstatSync(dest);
        if (stat.isSymbolicLink() && path.resolve(fs.readlinkSync(dest)) === skill.src) {
          fs.unlinkSync(dest);
          console.log(`[已移除] ${dest}`);
          removed++;
        }
      } catch {
        // 忽略不存在的软链
      }
    }
  }

  try {
    const stat = fs.lstatSync(LOCAL_BIN_LINK);
    if (stat.isSymbolicLink() && path.resolve(fs.readlinkSync(LOCAL_BIN_LINK)) === path.join(HARNESS_ROOT, 'bin', 'spec-harness.mjs')) {
      fs.unlinkSync(LOCAL_BIN_LINK);
      console.log(`[已移除] ${LOCAL_BIN_LINK}`);
      removed++;
    }
  } catch {
    // 忽略
  }

  if (fs.existsSync(CONFIG_ROOT_FILE)) {
    fs.unlinkSync(CONFIG_ROOT_FILE);
    console.log(`[已移除] ${CONFIG_ROOT_FILE}`);
  }

  console.log(`\n卸载完成（共清理 ${removed} 个软链），spec-harness 源码目录保持完好。`);
}

function cmdDoctor() {
  const skills = getSkills();
  console.log('=== spec-harness 环境自检 ===');
  console.log(`Node.js 版本：  ${process.version}`);
  console.log(`源码根目录：    ${HARNESS_ROOT}`);
  console.log(`可用技能 (${skills.length})：  ${skills.map((s) => s.name).join('、')}`);

  const pathDirs = (process.env.PATH || '').split(path.delimiter);
  const cliLinked = fs.existsSync(LOCAL_BIN_LINK);
  const inPath = pathDirs.includes(LOCAL_BIN_DIR);
  console.log(`全局 CLI 软链： ${cliLinked ? '正常 (' + LOCAL_BIN_LINK + ')' : '未安装（请执行 spec-harness install）'}`);
  console.log(`PATH 就绪状态： ${inPath ? '正常' : '提示（~/.local/bin 不在 PATH 中，可执行 npm link）'}`);

  console.log('\n各 Agent 工具全局技能发现状态：');
  for (const target of GLOBAL_SKILL_DIRS) {
    let okCount = 0;
    for (const skill of skills) {
      const dest = path.join(target.dir, skill.name);
      try {
        if (fs.lstatSync(dest).isSymbolicLink() && path.resolve(fs.readlinkSync(dest)) === skill.src) {
          okCount++;
        }
      } catch {
        // 未链接
      }
    }
    const status = okCount === skills.length ? '已就绪' : `部分缺失 (${okCount}/${skills.length})`;
    console.log(`  - ${target.label.padEnd(20)} [${status}] (${target.dir})`);
  }
}

function cmdInit(targetArg = '.') {
  const targetRepo = path.resolve(targetArg);
  ensureGitRepo(targetRepo);

  const excludeFile = resolveGitPath(targetRepo, 'info/exclude');
  fs.mkdirSync(path.dirname(excludeFile), { recursive: true });
  const existing = fs.existsSync(excludeFile) ? fs.readFileSync(excludeFile, 'utf8') : '';
  const lines = existing.split(/\r?\n/);
  if (!lines.includes('.ai-local/')) {
    const addition = `\n# spec-harness 本地工作目录（仅本机忽略，不污染团队仓库）\n.ai-local/\n`;
    fs.appendFileSync(excludeFile, addition, 'utf8');
    console.log(`[成功] 已将 '.ai-local/' 写入本地忽略文件：${excludeFile}`);
  } else {
    console.log(`[跳过] '.ai-local/' 已存在于本地忽略文件：${excludeFile}`);
  }

  const aiLocalDir = path.join(targetRepo, '.ai-local');
  fs.mkdirSync(aiLocalDir, { recursive: true });
  console.log(`[成功] 目标项目本地工作区已就绪：${aiLocalDir}（零源码拷贝，git status 保持干净）`);

  const stacks = detectTechStacks(targetRepo);
  if (stacks.length > 0) {
    console.log(`[自动识别技术栈] 检测到：${stacks.join('、')}（内置中文黄金 CR 清单已就绪，离线即用）`);
    const packable = stacks.filter((s) => ECOSYSTEM_PACKS[s]);
    if (packable.length > 0) {
      console.log(`[可选增强] 如需自动拉取对应大厂完整开源扩展包，执行：spec-harness pack auto .`);
    }
  } else {
    console.log('[自动识别技术栈] 暂未检测到常见配置文件，通用中文工程清单已就绪。');
  }

  console.log('\n下一步：直接在你的 Coding Agent 中说“帮我运行 adapt-project 扫描当前项目”即可。');
}

function cmdPack(args) {
  const dryRun = args.includes('--dry-run');
  const force = args.includes('--force');
  const positional = args.filter((a) => !a.startsWith('-'));
  const sub = positional[0] || 'auto';
  const installedCache = readInstalledPacks();

  if (sub === 'list') {
    console.log('可用精选开源扩展包（全局安装 1 次，跨项目永久复用）：');
    for (const [key, info] of Object.entries(ECOSYSTEM_PACKS)) {
      const tag = installedCache[key] ? ' [本机已安装]' : '';
      console.log(`  - ${key.padEnd(13)} ${info.label}${tag}`);
    }
    console.log('\n推荐使用自动识别模式（无需手选技术栈）：spec-harness pack auto [目标项目目录]');
    return;
  }

  let toInstall = [];
  if (sub === 'auto') {
    const targetDir = path.resolve(positional[1] || '.');
    const stacks = detectTechStacks(targetDir);
    console.log(`正在扫描项目技术栈：${targetDir}`);
    if (stacks.length === 0) {
      console.log('[提示] 未检测到 React/Vue/NestJS/Python/Java 配置文件。你可以先使用内置通用清单，或执行 `spec-harness pack list` 手动挑选。');
      return;
    }
    console.log(`[自动识别结果] 检测到技术栈：${stacks.join('、')}`);
    toInstall = stacks.filter((s) => ECOSYSTEM_PACKS[s]);
    const unsupported = stacks.filter((s) => !ECOSYSTEM_PACKS[s]);
    if (unsupported.length > 0) {
      console.log(`[说明] ${unsupported.join('、')} 已由内置中文深度规范完整覆盖，无需额外外挂包。`);
    }
    if (toInstall.length === 0) {
      console.log('[完成] 当前技术栈均已由 spec-harness 内置规范覆盖，直接可用。');
      return;
    }
  } else {
    for (const name of positional) {
      if (!ECOSYSTEM_PACKS[name]) {
        console.error(`[错误] 未知扩展包：${name}。请运行 spec-harness pack list 查看可用列表。`);
        process.exit(2);
      }
      toInstall.push(name);
    }
  }

  for (const name of toInstall) {
    const pack = ECOSYSTEM_PACKS[name];
    if (installedCache[name] && !force) {
      console.log(`[已安装，跳过重复拉取] ${name}（本机全局已有，跨项目直接复用；如需强制更新请加 --force）`);
      continue;
    }
    console.log(`\n>>> 准备全局安装扩展包 [${name}]：${pack.label}`);
    console.log(`    执行命令：npx ${pack.args.join(' ')}`);
    if (dryRun) {
      console.log('    [预览模式 --dry-run] 已跳过实际网络下载。');
      continue;
    }
    try {
      execFileSync('npx', pack.args, { stdio: 'inherit' });
      installedCache[name] = { installedAt: new Date().toISOString() };
      saveInstalledPacks(installedCache);
      console.log(`[成功] 扩展包 [${name}] 已全局安装，后续项目将自动跳过重复拉取。`);
    } catch {
      console.error(`[提示] 扩展包 [${name}] 网络拉取失败（可能受 GitHub 网络限制）。不影响正常使用，spec-harness 内置中文深度规范已完全离线就绪。`);
    }
  }

  console.log('\n[防冲突提醒] 所有外挂开源扩展包均自动受 AGENTS.md 约束：遇到风格偏好冲突时，无条件服从团队 Layer 1 规范。');
}

function cmdHook(subCmd, targetArg = '.') {
  if (!subCmd || !['install', 'uninstall'].includes(subCmd)) {
    console.error('用法：spec-harness hook <install|uninstall> [目标Git仓库目录]');
    process.exit(2);
  }
  const targetRepo = path.resolve(targetArg);
  ensureGitRepo(targetRepo);

  const hookFile = resolveGitPath(targetRepo, 'hooks/pre-commit');
  const antiCheatScript = path.join(HARNESS_ROOT, 'scripts', 'anti-cheat-diff-check.sh');

  if (subCmd === 'install') {
    fs.mkdirSync(path.dirname(hookFile), { recursive: true });
    let content = fs.existsSync(hookFile) ? fs.readFileSync(hookFile, 'utf8') : '#!/usr/bin/env bash\nset -e\n';
    if (content.includes(HOOK_START)) {
      console.log(`[跳过] pre-commit 硬护栏已安装：${hookFile}`);
      return;
    }
    const block = `\n${HOOK_START}\n"${antiCheatScript}" "$(git rev-parse --show-toplevel)"\n${HOOK_END}\n`;
    fs.writeFileSync(hookFile, content + block, 'utf8');
    fs.chmodSync(hookFile, 0o755);
    console.log(`[成功] 已为目标仓库安装本地 pre-commit 硬护栏：${hookFile}`);
    console.log('说明：每次 git commit 前将自动执行反作弊 Diff 扫描，不污染团队仓库任何受追踪文件。');
  } else {
    if (!fs.existsSync(hookFile)) {
      console.log('[跳过] 未发现 pre-commit 文件。');
      return;
    }
    const content = fs.readFileSync(hookFile, 'utf8');
    const regex = new RegExp(`\\n?${HOOK_START}[\\s\\S]*?${HOOK_END}\\n?`, 'g');
    const updated = content.replace(regex, '\n');
    fs.writeFileSync(hookFile, updated, 'utf8');
    console.log(`[成功] 已从 ${hookFile} 移除 spec-harness pre-commit 护栏。`);
  }
}

function cmdCheck(args) {
  let targetArg = '.';
  let diffRef = '';
  let strictRadius = false;
  let maxLines = '80';
  let maxFiles = '4';

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--strict-radius') {
      strictRadius = true;
    } else if (a === '--max-lines' && args[i + 1]) {
      maxLines = args[++i];
    } else if (a === '--max-files' && args[i + 1]) {
      maxFiles = args[++i];
    } else if (a === '--ref' && args[i + 1]) {
      diffRef = args[++i];
    } else if (targetArg === '.' && !a.startsWith('-')) {
      targetArg = a;
    } else if (!diffRef && !a.startsWith('-')) {
      diffRef = a;
    }
  }

  const targetPath = path.resolve(targetArg);
  const antiCheat = path.join(HARNESS_ROOT, 'scripts', 'anti-cheat-diff-check.sh');
  const antiCheatArgs = diffRef ? [targetPath, diffRef] : [targetPath];

  try {
    execFileSync(antiCheat, antiCheatArgs, { stdio: 'inherit' });
    if (strictRadius) {
      const blastScript = path.join(HARNESS_ROOT, 'scripts', 'blast-radius-check.sh');
      const blastArgs = diffRef ? [targetPath, maxLines, maxFiles, diffRef] : [targetPath, maxLines, maxFiles];
      execFileSync(blastScript, blastArgs, { stdio: 'inherit' });
    }
  } catch (err) {
    process.exit(err.status || 1);
  }
}

function cmdList() {
  console.log('技能（Skills）：');
  for (const s of getSkills()) console.log(`  - skills/${s.name}/SKILL.md`);
  console.log('\n知识库与清单（Knowledge）：');
  for (const f of listFilesRecursive(path.join(HARNESS_ROOT, 'knowledge'))) console.log(`  - ${f}`);
  console.log('\n硬护栏规则片段（Rules）：');
  for (const f of listFilesRecursive(path.join(HARNESS_ROOT, 'rules'))) console.log(`  - ${f}`);
  console.log('\n产物模板（Templates）：');
  for (const f of listFilesRecursive(path.join(HARNESS_ROOT, 'templates'))) console.log(`  - ${f}`);
}

function cmdRead(relPath) {
  if (!relPath) {
    console.error('用法：spec-harness read <相对路径>');
    process.exit(2);
  }
  const fullPath = safeResolveAsset(relPath);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    console.error(`[错误] 未找到文件：${relPath}`);
    process.exit(1);
  }
  process.stdout.write(fs.readFileSync(fullPath, 'utf8'));
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function cmdExportTeam(targetArg) {
  if (!targetArg) {
    console.error('用法：spec-harness export-team <目标团队仓库目录>');
    process.exit(2);
  }
  const targetRepo = path.resolve(targetArg);
  fs.mkdirSync(targetRepo, { recursive: true });

  copyDirRecursive(path.join(HARNESS_ROOT, 'skills'), path.join(targetRepo, '.agents', 'skills'));
  copyDirRecursive(path.join(HARNESS_ROOT, 'knowledge'), path.join(targetRepo, '.agents', 'knowledge'));
  copyDirRecursive(path.join(HARNESS_ROOT, 'templates'), path.join(targetRepo, '.agents', 'templates'));
  copyDirRecursive(path.join(HARNESS_ROOT, 'rules'), path.join(targetRepo, '.agents', 'rules'));

  const destScriptDir = path.join(targetRepo, 'scripts');
  fs.mkdirSync(destScriptDir, { recursive: true });
  for (const scriptName of ['anti-cheat-diff-check.sh', 'blast-radius-check.sh']) {
    const destFile = path.join(destScriptDir, scriptName);
    fs.copyFileSync(path.join(HARNESS_ROOT, 'scripts', scriptName), destFile);
    fs.chmodSync(destFile, 0o755);
  }

  const agentsDest = path.join(targetRepo, 'AGENTS.md');
  if (fs.existsSync(agentsDest)) {
    const altDest = path.join(targetRepo, 'AGENTS.spec-harness.md');
    fs.copyFileSync(path.join(HARNESS_ROOT, 'AGENTS.md'), altDest);
    console.log(`[提示] 目标仓库已有 AGENTS.md，已安全另存为 ${altDest}，便于你手动合并。`);
  } else {
    fs.copyFileSync(path.join(HARNESS_ROOT, 'AGENTS.md'), agentsDest);
    console.log(`[成功] 已导出 ${agentsDest}`);
  }

  console.log(`[成功] 已导出团队可提交资产（.agents/{skills,knowledge,templates,rules} 与 scripts/ 护栏脚本）至：${targetRepo}`);
}

function cmdMcp() {
  const serverPath = path.join(HARNESS_ROOT, 'mcp', 'server.mjs');
  const child = spawn(process.execPath, [serverPath], { stdio: 'inherit' });
  child.on('exit', (code) => process.exit(code ?? 0));
}

function cmdHelp() {
  console.log(`spec-harness — 跨模型 AI 软件工程方法论与确定性硬护栏工具

常用命令：
  spec-harness install                         本机全局安装技能软链与 CLI（只需执行 1 次）
  spec-harness uninstall                       卸载全局软链（不删源码）
  spec-harness doctor                          自检各 Agent 工具全局发现与环境状态
  spec-harness init [仓库目录]                  为目标仓库建立无痕 .ai-local/ 并自动识别技术栈
  spec-harness pack [auto|list|<栈>]           自动识别项目技术栈并按需安装大厂开源扩展包
  spec-harness hook <install|uninstall> [目录]  安装/卸载目标仓库本地 pre-commit 硬护栏
  spec-harness check [目录] [--strict-radius]   执行反作弊 Diff 扫描（可选开启爆炸半径熔断）
  spec-harness list                            列出所有技能、知识库、规则片段与模板
  spec-harness read <相对路径>                  读取 spec-harness 内部指定资产
  spec-harness export-team <目标目录>           导出团队可提交的标准化工程资产
  spec-harness mcp                             启动本地 MCP stdio 服务
`);
}

const [, , command, ...rest] = process.argv;

switch (command) {
  case 'install':
    cmdInstall();
    break;
  case 'uninstall':
    cmdUninstall();
    break;
  case 'doctor':
    cmdDoctor();
    break;
  case 'init':
    cmdInit(rest[0]);
    break;
  case 'pack':
    cmdPack(rest);
    break;
  case 'hook':
    cmdHook(rest[0], rest[1]);
    break;
  case 'check':
    cmdCheck(rest);
    break;
  case 'list':
    cmdList();
    break;
  case 'read':
    cmdRead(rest[0]);
    break;
  case 'export-team':
    cmdExportTeam(rest[0]);
    break;
  case 'mcp':
    cmdMcp();
    break;
  case 'help':
  case '--help':
  case '-h':
  case undefined:
    cmdHelp();
    break;
  default:
    console.error(`[错误] 未知命令：${command}\n`);
    cmdHelp();
    process.exit(2);
}
