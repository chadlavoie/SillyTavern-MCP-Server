import { randomUUID } from 'node:crypto';
import { lstatSync } from 'node:fs';
import path from 'node:path';
import type { UserDirectoryList } from './types';

export function validAvatar(value: unknown): value is string {
  return typeof value === 'string' && value.length > 4 && value.length <= 255 &&
    value.toLowerCase().endsWith('.png') && !/[\\/:\x00-\x1f*?]/.test(value);
}

export function validList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(validAvatar);
}

export function hasCard(dirs: UserDirectoryList, avatar: unknown): avatar is string {
  if (!validAvatar(avatar) || !dirs.characters) return false;
  try {
    return lstatSync(path.join(dirs.characters, avatar)).isFile();
  } catch {
    return false;
  }
}

interface Policy {
  mcpServers: Record<string, { allowedCharacters?: string[] }>;
  disabledServers: string[];
}

export function permitted(policy: Policy, server: string, avatar: string): boolean {
  if (!Object.hasOwn(policy.mcpServers, server) || policy.disabledServers.includes(server)) return false;
  const list = policy.mcpServers[server]?.allowedCharacters;
  return validList(list) && list.includes(avatar);
}

// SillyTavern does not track the UI's active chat on the backend. Only the
// trusted extension supplies the initial context. Tool arguments never do.
type Grant = { avatar: string; chatId: string; servers: string[]; expires: number };
const lifetime = 5 * 60 * 1000;
export class Generations {
  private grants = new Map<string, Grant>();

  begin(dirs: UserDirectoryList, policy: Policy, context: any) {
    const { avatar, chatId, groupId } = context ?? {};
    if (groupId !== null || typeof chatId !== 'string' || !chatId.trim() || !hasCard(dirs, avatar)) return null;
    const servers = Object.keys(policy.mcpServers).filter(name => permitted(policy, name, avatar));
    const token = randomUUID();
    const now = Date.now();
    for (const [id, grant] of this.grants) {
      if (grant.expires <= now) this.end(id);
    }
    if (servers.length) {
      if (this.grants.size >= 128) this.end(this.grants.keys().next().value!);
      this.grants.set(token, { avatar, chatId, servers, expires: now + lifetime });
    }
    return { token, servers };
  }

  allows(dirs: UserDirectoryList, policy: Policy, server: string, context: any): boolean {
    const grant = this.grants.get(context?.token);
    return !!grant && grant.expires > Date.now() && grant.chatId === context.chatId &&
      grant.avatar === context.avatar && context.groupId === null && grant.servers.includes(server) &&
      permitted(policy, server, grant.avatar) && hasCard(dirs, grant.avatar);
  }

  end(token: string) { this.grants.delete(token); }
  revoke(server: string) {
    for (const grant of this.grants.values()) {
      grant.servers = grant.servers.filter(name => name !== server);
    }
  }
}
