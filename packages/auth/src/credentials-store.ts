import {
  deleteCredentialForUser,
  insertPasskey,
  listAccountSessions,
  listPasskeys,
  lookupAuthUserByHandle,
  lookupAuthUserById,
  lookupAuthUserByIdentifier,
  lookupPasskeyByCredentialId,
  lookupTotp,
  replaceTotp,
  revokeOtherAccountSessions,
  touchTotp,
  updatePasskeyUse,
  type AccountSessionRecord,
  type AuthUserRecord,
  type PasskeyRecord,
  type TotpRecord,
} from "./postgres-credentials";
import { postgresAuthConfigured } from "./postgres-sessions";
import { verifyUserPassword } from "./postgres-admin";
import type { AuthRole } from "./grants";
import {
  remoteDeleteCredential,
  remoteInsertPasskey,
  remoteListAccountSessions,
  remoteListPasskeys,
  remoteLookupPasskey,
  remoteLookupTotp,
  remoteLookupUser,
  remoteReplaceTotp,
  remoteRevokeOtherSessions,
  remoteTouchTotp,
  remoteUpdatePasskeyUse,
  remoteVerifyPassword,
} from "./internal-auth";

export async function storeVerifyPassword(
  input: { readonly handle?: string; readonly identifier?: string; readonly password: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ readonly handle: string; readonly role: AuthRole } | undefined> {
  if (postgresAuthConfigured(env)) return verifyUserPassword(input, env);
  return remoteVerifyPassword(input, env);
}

export async function storeLookupUser(
  input: { readonly handle?: string; readonly identifier?: string; readonly userId?: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<AuthUserRecord | undefined> {
  if (postgresAuthConfigured(env)) {
    if (input.userId) return lookupAuthUserById(input.userId, env);
    if (input.identifier) return lookupAuthUserByIdentifier(input.identifier, env);
    if (input.handle) return lookupAuthUserByHandle(input.handle, env);
    return undefined;
  }
  return remoteLookupUser(input, env);
}

export async function storeListPasskeys(userId: string, env: NodeJS.ProcessEnv = process.env): Promise<PasskeyRecord[]> {
  if (postgresAuthConfigured(env)) return listPasskeys(userId, env);
  return remoteListPasskeys(userId, env);
}

export async function storeLookupPasskey(
  credentialId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<(PasskeyRecord & { readonly userActive: boolean; readonly handle: string }) | undefined> {
  if (postgresAuthConfigured(env)) return lookupPasskeyByCredentialId(credentialId, env);
  return remoteLookupPasskey(credentialId, env);
}

export async function storeInsertPasskey(
  input: {
    readonly userId: string;
    readonly credentialId: string;
    readonly publicKey: string;
    readonly counter: number;
    readonly transports: readonly string[];
    readonly label: string;
  },
  env: NodeJS.ProcessEnv = process.env,
): Promise<PasskeyRecord | undefined> {
  if (postgresAuthConfigured(env)) return insertPasskey(input, env);
  return remoteInsertPasskey(input, env);
}

export async function storeUpdatePasskeyUse(
  input: { readonly id: string; readonly counter: number },
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (postgresAuthConfigured(env)) return updatePasskeyUse(input, env);
  return remoteUpdatePasskeyUse(input, env);
}

export async function storeLookupTotp(userId: string, env: NodeJS.ProcessEnv = process.env): Promise<TotpRecord | undefined> {
  if (postgresAuthConfigured(env)) return lookupTotp(userId, env);
  return remoteLookupTotp(userId, env);
}

export async function storeReplaceTotp(
  input: { readonly userId: string; readonly secretEncrypted: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<TotpRecord | undefined> {
  if (postgresAuthConfigured(env)) return replaceTotp(input, env);
  return remoteReplaceTotp(input, env);
}

export async function storeTouchTotp(id: string, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  if (postgresAuthConfigured(env)) {
    await touchTotp(id, env);
    return;
  }
  await remoteTouchTotp(id, env);
}

export async function storeDeleteCredential(
  input: { readonly userId: string; readonly credentialRowId: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (postgresAuthConfigured(env)) return deleteCredentialForUser(input, env);
  return remoteDeleteCredential(input, env);
}

export async function storeListSessions(
  input: { readonly userId: string; readonly currentSessionId?: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<AccountSessionRecord[]> {
  if (postgresAuthConfigured(env)) return listAccountSessions(input, env);
  return remoteListAccountSessions(input, env);
}

export async function storeRevokeOtherSessions(
  input: { readonly userId: string; readonly currentSessionId?: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  if (postgresAuthConfigured(env)) return revokeOtherAccountSessions(input, env);
  return remoteRevokeOtherSessions(input, env);
}
