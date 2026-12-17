const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const plugin = require('../dist/index.js');

test('account and character permissions through the bundled router and stdio client', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-test-'));
  const app = express();
  const router = express.Router();
  await plugin.init(router);
  app.use('/:user', (req, res, next) => {
    const root = path.join(tmp, req.params.user);
    req.user = { directories: { root, characters: root } };
    next();
  }, router);
  const http = app.listen(0, '127.0.0.1');
  await require('node:events').once(http, 'listening');
  const url = 'http://127.0.0.1:' + http.address().port;
  const api = user => async (route, body, expected = 200) => {
    const response = await fetch(url + '/' + user + '/' + route, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const result = await response.text();
    assert.equal(response.status, expected, route + ' ' + result);
    return result && JSON.parse(result);
  };
  const alice = api('alice'), bob = api('bob');
  const server = 'servers/local/';
  const solo = { avatar: 'One.png', chatId: 'hello', groupId: null };
  const allow = { allowedCharacters: ['One.png'] };
  const generation = async (client, chat = solo) => ({ ...chat, ...await client('generations', chat) });
  const call = (generation) => ({ generation, toolName: 'echo', arguments: { avatar: 'Two.png' } });
  t.after(async () => {
    await Promise.allSettled([alice(server + 'stop', {}), bob(server + 'stop', {})]);
    http.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  for (const user of ['alice', 'bob']) {
    const client = api(user);
    fs.mkdirSync(path.join(tmp, user));
    for (const card of ['One.png', 'Two.png']) fs.writeFileSync(path.join(tmp, user, card), '');
    const entry = { name: 'local', config: { command: process.execPath, args: [path.join(__dirname, 'echo.cjs'), user] } };
    await client('servers', entry);
    await client('servers', { name: 'local', config: { ...entry.config, ...allow } }, 409);
    await client(server + 'start', {});
    await client(server + 'list-tools');
    assert.deepEqual((await generation(client)).servers, []);
    await client(server + 'call-tool', call(undefined), 403);
    for (const bad of [['*'], '../One.png', ['../One.png'], [1], null]) {
      await client(server + 'characters', { allowedCharacters: bad }, 400);
    }
    await client(server + 'characters', allow);
    assert.deepEqual((await client('servers'))[0].config.allowedCharacters, allow.allowedCharacters);
  }
  for (const bad of [{ groupId: 'team' }, { groupId: undefined }, { avatar: 'Missing.png' }, { chatId: '' }]) {
    await alice('generations', { ...solo, ...bad }, 403);
  }
  const other = await generation(alice, { ...solo, avatar: 'Two.png' });
  assert.deepEqual(other.servers, []);
  await alice(server + 'call-tool', call(other), 403);
  const first = await generation(alice);
  assert.deepEqual(first.servers, ['local']);
  for (const change of [{ avatar: 'Two.png' }, { groupId: 0 }, { chatId: 'diff' }, { token: 'fake' }]) {
    await alice(server + 'call-tool', call({ ...first, ...change }), 403);
  }
  await bob(server + 'call-tool', call(first), 403);
  const answer = (await alice(server + 'call-tool', call(first))).result.data;
  assert.equal(answer.content[0].text, 'alice');
  assert.deepEqual(answer.args, { avatar: 'Two.png' });
  assert.equal((await bob(server + 'call-tool', call(await generation(bob)))).result.data.content[0].text, 'bob');
  await alice('generations/end', { token: first.token }, 204);
  await alice(server + 'call-tool', call(first), 403);
  const stale = await generation(alice);
  await alice(server + 'characters', { allowedCharacters: [] });
  await alice(server + 'call-tool', call(stale), 403);
  await alice(server + 'characters', allow);
  await alice(server + 'call-tool', call(stale), 403);
  const fresh = await generation(alice);
  await alice(server + 'disabled-tools', { disabledTools: ['echo'] });
  await alice(server + 'call-tool', call(fresh), 403);
  await alice(server + 'disabled-tools', { disabledTools: [] });
  await alice('servers/disabled', { disabledServers: ['local'] });
  await alice(server + 'call-tool', call(fresh), 403);
  await alice('servers/disabled', { disabledServers: [] });
  const last = await generation(alice);
  fs.unlinkSync(path.join(tmp, 'alice', 'One.png'));
  await alice(server + 'call-tool', call(last), 403);
});
