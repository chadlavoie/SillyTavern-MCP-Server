A server plugin of MCP for [SillyTavern](https://docs.sillytavern.app/).

> Make sure you only installing trusted MCP servers.

## Character access

Install both matching forks, restart SillyTavern and reload the page. Keep only one copy of each plugin installed. Enable function calling in AI Response Configuration and enable MCP under Extensions.

1. Open **Extensions → MCP Settings → Manage Tools**.
2. Expand **Character access** under a server. Check the desired individual cards and choose **Save access**.
3. Enable the server and the individual tools you want it to offer. Start a new message in a solo chat with an authorized character.
4. To revoke access, uncheck the character and save. Clear all selections to block everyone.

**Upgrade behavior** — Existing and new servers deny access until configured. Missing, malformed and empty lists give no access. There is no wildcard, group chat or role support. The existing per-tool switches apply to every allowed card on that server. The client and server must both be updated. An old server cannot enforce permissions.

The server saves exact, case-sensitive avatar filenames in the user's `mcp_settings.json`. You can also include the list when adding a server.

```json
{
  "mcpServers": {
    "example": {
      "type": "streamableHttp",
      "url": "http://localhost:3000/mcp",
      "allowedCharacters": ["Navigator.png"]
    }
  }
}
```

Display names can repeat. A renamed file needs a new grant. **Remove old grants before replacing or reusing a filename** because permission follows that filename. Review entries marked “Missing card” and remove any obsolete ones.

### Scope and limitations

The trusted SillyTavern client requests a five-minute grant for the solo chat when building the model's tool list. The plugin checks the user's card file and server permissions. It checks them again at dispatch, along with the chat, grant, server and tool state. The model receives no grant token. Changing chats, stopping generation or saving permissions clears the client's active grant. Already dispatched actions cannot be recalled.

The authenticated browser reports the active chat. A person or extension with access to the same authenticated session can change settings or request another grant. Only install trusted extensions and MCP servers. Permission controls which tools a character can invoke. It cannot prevent disclosure through existing chat history, or control what an authorized tool does. Keep device restrictions, duration limits and rate limits at the endpoint.

### Development

Use Node.js 22 or later. Run `npm ci`, `npm run build` and `npm test`. Commit the generated files in `dist` with source changes. The server test uses a local echo process and temporary settings.

## Installation

1. Open a terminal in `{SillyTavern_Folder}/plugins`.
```bash
git clone https://github.com/chadlavoie/SillyTavern-MCP-Server
```

2. Set `enableServerPlugins: true` in `{SillyTavern_Folder}/config.yaml`.
3. Restart the server.
4. Use with [SillyTavern-MCP-Client](https://github.com/chadlavoie/SillyTavern-MCP-Client)
