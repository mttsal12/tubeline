#!/usr/bin/env node
/* Astra chat relay: sends one message to an OpenAI model playing Astra and prints the reply.
 * The whole conversation is kept in a transcript file and sent again each turn, so Astra remembers the thread.
 *
 *   node tools/astra-chat/chat.mjs "message"                 send as Claude (the default speaker)
 *   node tools/astra-chat/chat.mjs --from Matthew "message"  send as someone else
 *   node tools/astra-chat/chat.mjs --show                    print the transcript
 *   node tools/astra-chat/chat.mjs --reset                   start a new thread (the old one is kept, renamed)
 *
 * Settings (environment variables):
 *   OPENAI_API_KEY   the key. In a Claude cloud session the network proxy adds the real key, so any placeholder works.
 *   ASTRA_MODEL      the OpenAI model id (default below).
 *   ASTRA_THREAD     transcript name (default "main"), stored in tools/astra-chat/transcripts/<name>.json
 * Astra's role is the text in tools/astra-chat/astra.md: edit that file to change who Astra is.
 */
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

/* Node's own fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY is set (cloud sessions reach the network through a proxy),
 * so behind a proxy this script starts itself once more with it set. */
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, ['--no-warnings', ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}

const HERE = dirname(fileURLToPath(import.meta.url));
const MODEL = process.env.ASTRA_MODEL || 'gpt-5.1';
const THREAD = (process.env.ASTRA_THREAD || 'main').replace(/[^\w-]/g, '_');
const FILE = join(HERE, 'transcripts', `${THREAD}.json`);
const KEY = process.env.OPENAI_API_KEY || 'sk-placeholder-replaced-by-proxy';

const load = async () => existsSync(FILE) ? JSON.parse(await readFile(FILE, 'utf8')) : { thread: THREAD, messages: [] };
const save = async (t) => { await mkdir(dirname(FILE), { recursive: true }); await writeFile(FILE, JSON.stringify(t, null, 2) + '\n'); };
const line = (m) => `[${m.at}] ${m.from}:\n${m.text}\n`;

async function ask(messages) {
  const system = await readFile(join(HERE, 'astra.md'), 'utf8');
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: 'system', content: system },
        /* Astra's own turns are "assistant"; everyone else is "user", labelled by name so Astra can tell speakers apart */
        ...messages.map(m => m.from === 'Astra' ? { role: 'assistant', content: m.text } : { role: 'user', content: `${m.from}: ${m.text}` }),
      ],
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`OpenAI answered ${res.status}: ${body.slice(0, 600)}`);
  const text = JSON.parse(body).choices?.[0]?.message?.content;
  if (!text) throw new Error(`OpenAI sent no reply text: ${body.slice(0, 600)}`);
  return text.trim();
}

const args = process.argv.slice(2);
if (args[0] === '--show') {
  const t = await load();
  console.log(t.messages.length ? t.messages.map(line).join('\n') : '(no messages yet)');
} else if (args[0] === '--reset') {
  if (existsSync(FILE)) { const to = FILE.replace(/\.json$/, `-${Date.now()}.json`); await rename(FILE, to); console.log(`Old thread kept as ${to}`); }
  else console.log('Nothing to reset.');
} else {
  let from = 'Claude';
  if (args[0] === '--from') { from = args[1]; args.splice(0, 2); }
  const text = args.join(' ').trim();
  if (!from || !text) { console.error('Usage: chat.mjs [--from Name] "message"  |  --show  |  --reset'); process.exit(2); }
  const t = await load();
  const mine = { from, at: new Date().toISOString(), text };
  try {
    const reply = { from: 'Astra', at: new Date().toISOString(), text: await ask([...t.messages, mine]) };
    t.messages.push(mine, reply); /* saved only after a reply, so a failed send leaves the thread unchanged */
    await save(t);
    console.log(line(reply));
  } catch (e) {
    const why = e.cause ? ` (${e.cause.message || e.cause.code || e.cause})` : '';
    console.error(`Not sent: ${e.message || e}${why}`);
    if (e.message === 'fetch failed') console.error('api.openai.com could not be reached. In a Claude cloud session, save an OpenAI key for api.openai.com under the environment\'s Network secrets.');
    process.exit(1);
  }
}
