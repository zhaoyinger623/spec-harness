#!/usr/bin/env node
/**
 * spec-harness 本地 MCP Server（零依赖 stdio JSON-RPC 2.0）
 * 供 Claude Desktop、Cursor、Antigravity 等支持 MCP 的客户端按需检索知识库与触发确定性硬护栏。
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HARNESS_ROOT = path.resolve(__dirname, '..');

const TOOLS = [
  {
    name: 'list_assets',
    description:
      '列出 spec-harness 中所有可用的技能、CR 清单、产品决策框架、硬护栏规则与文档模板（List available skills, checklists, rules, and templates）。',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: ['all', 'skills', 'knowledge', 'rules', 'templates'],
          description: '按分类筛选资产（all / skills / knowledge / rules / templates），默认 all。',
        },
      },
    },
  },
  {
    name: 'read_asset',
    description:
      '按相对路径精确读取 spec-harness 中的某份规范、清单、规则片段或模板（Read a specific asset file by relative path, e.g. knowledge/review-checklists/frontend-react-vue.md）。',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'spec-harness 仓库内的相对路径。',
        },
      },
      required: ['path'],
    },
  },
  {
    name: 'search_knowledge',
    description:
      '按关键词检索 spec-harness 知识库、CR 清单与模板，仅返回匹配片段以节省上下文（Search knowledge, checklists, and templates by keyword）。',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: '检索关键词或短语（不区分大小写）。',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'run_anti_cheat_check',
    description:
      '对目标 Git 仓库执行确定性反作弊 Diff 扫描，拦截逃生舱、跳过测试与空 catch/except 吞异常（Run anti-reward-hacking diff check on a git repo）。',
    inputSchema: {
      type: 'object',
      properties: {
        repo_path: {
          type: 'string',
          description: '目标 Git 仓库的绝对路径。',
        },
        git_ref: {
          type: 'string',
          description: '可选的 git diff 对比基准（如 HEAD~1 或 main），默认检查当前未提交改动。',
        },
      },
      required: ['repo_path'],
    },
  },
  {
    name: 'run_blast_radius_check',
    description:
      '对目标 Git 仓库执行变更爆炸半径门禁检查，防止自动修复发散改动过多文件或行数（Run blast radius guardrail check on non-test diff）。',
    inputSchema: {
      type: 'object',
      properties: {
        repo_path: {
          type: 'string',
          description: '目标 Git 仓库的绝对路径。',
        },
        max_lines: {
          type: 'number',
          description: '允许的非测试代码最大改动总行数（默认 80）。',
        },
        max_files: {
          type: 'number',
          description: '允许的非测试代码最大改动文件数（默认 4）。',
        },
        git_ref: {
          type: 'string',
          description: '可选的 git diff 对比基准。',
        },
      },
      required: ['repo_path'],
    },
  },
];

function listFilesRecursive(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full));
    } else {
      results.push(path.relative(HARNESS_ROOT, full));
    }
  }
  return results.sort();
}

function safeResolve(relPath) {
  const normalized = String(relPath || '').replace(/^\/+/, '');
  const resolved = path.resolve(HARNESS_ROOT, normalized);
  if (!resolved.startsWith(HARNESS_ROOT + path.sep) && resolved !== HARNESS_ROOT) {
    throw new Error(`拒绝访问 spec-harness 目录之外的路径：${relPath}`);
  }
  return resolved;
}

function runScript(scriptName, cmdArgs) {
  const script = path.join(HARNESS_ROOT, 'scripts', scriptName);
  try {
    const out = execFileSync(script, cmdArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { content: [{ type: 'text', text: out.trim() }] };
  } catch (err) {
    const out = `${err.stdout || ''}\n${err.stderr || ''}`.trim();
    return { isError: true, content: [{ type: 'text', text: out || err.message }] };
  }
}

function handleToolCall(name, args = {}) {
  switch (name) {
    case 'list_assets': {
      const cat = args.category || 'all';
      const dirs = cat === 'all' ? ['skills', 'knowledge', 'rules', 'templates'] : [cat];
      const files = dirs.flatMap((d) => listFilesRecursive(path.join(HARNESS_ROOT, d)));
      if (cat === 'all') files.unshift('AGENTS.md');
      return { content: [{ type: 'text', text: files.join('\n') }] };
    }

    case 'read_asset': {
      const full = safeResolve(args.path);
      if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
        return { isError: true, content: [{ type: 'text', text: `未找到指定资产：${args.path}` }] };
      }
      return { content: [{ type: 'text', text: fs.readFileSync(full, 'utf8') }] };
    }

    case 'search_knowledge': {
      const q = String(args.query || '').trim().toLowerCase();
      if (!q) {
        return { isError: true, content: [{ type: 'text', text: '检索关键词不能为空。' }] };
      }
      const files = [
        ...listFilesRecursive(path.join(HARNESS_ROOT, 'knowledge')),
        ...listFilesRecursive(path.join(HARNESS_ROOT, 'rules')),
        ...listFilesRecursive(path.join(HARNESS_ROOT, 'templates')),
      ];
      const hits = [];
      for (const rel of files) {
        const lines = fs.readFileSync(path.join(HARNESS_ROOT, rel), 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (line.toLowerCase().includes(q)) {
            hits.push(`${rel}:${idx + 1}: ${line.trim()}`);
          }
        });
      }
      const text = hits.length > 0 ? hits.slice(0, 50).join('\n') : `未找到包含“${args.query}”的条目。`;
      return { content: [{ type: 'text', text }] };
    }

    case 'run_anti_cheat_check': {
      const cmdArgs = [String(args.repo_path || '.')];
      if (args.git_ref) cmdArgs.push(String(args.git_ref));
      return runScript('anti-cheat-diff-check.sh', cmdArgs);
    }

    case 'run_blast_radius_check': {
      const cmdArgs = [
        String(args.repo_path || '.'),
        String(args.max_lines ?? 80),
        String(args.max_files ?? 4),
      ];
      if (args.git_ref) cmdArgs.push(String(args.git_ref));
      return runScript('blast-radius-check.sh', cmdArgs);
    }

    default:
      throw new Error(`未知工具：${name}`);
  }
}

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function handleMessage(req) {
  const { id, method, params } = req;

  if (method === 'notifications/initialized') {
    return;
  }

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'spec-harness', version: '1.1.0' },
        },
      });
      return;
    }

    if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'tools/call') {
      const result = handleToolCall(params?.name, params?.arguments);
      send({ jsonrpc: '2.0', id, result });
      return;
    }

    if (id !== undefined) {
      send({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `不支持的方法：${method}` },
      });
    }
  } catch (err) {
    if (id !== undefined) {
      send({
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: err.message || String(err) },
      });
    }
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleMessage(JSON.parse(trimmed));
  } catch (err) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `JSON 解析失败：${err.message}` } });
  }
});
