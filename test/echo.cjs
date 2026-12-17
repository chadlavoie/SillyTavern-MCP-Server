// Local MCP stdio peer. Only echoes the account label and tool arguments.
const lines = require('node:readline').createInterface({ input: process.stdin });
lines.on('line', line => {
  const { id, method, params } = JSON.parse(line);
  if (id == null) return;
  let result;
  if (method === 'initialize') result = { protocolVersion: params.protocolVersion, capabilities: { tools: {} } };
  if (method === 'tools/list') result = { tools: [{ name: 'echo', inputSchema: { type: 'object' } }] };
  if (method === 'tools/call') result = { content: [{ type: 'text', text: process.argv[2] }], args: params.arguments };
  console.log(JSON.stringify({ jsonrpc: '2.0', id, result }));
});
