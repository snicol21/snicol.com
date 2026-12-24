import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import {
  consumeChallengeNonce,
  mintWebAuthnChallenge,
  readWebAuthnChallenge,
  type ChallengePurpose,
} from "./challenge-cookie";
import {
  storeInsertPasskey,
  storeListPasskeys,
  storeLookupPasskey,
  storeLookupUser,
  storeUpdatePasskeyUse,
} from "./credentials-store";
import { ownerEmail } from "./db-session";
import type { Session } from "./session";
import { relyingPartyFromRequest } from "./webauthn-origin";

export function counterAccepted(stored: number, next: number): boolean {
  if (stored === 0 && next === 0) return true;
  if (next === 0) return stored === 0;
  return next > stored;
}

function asCredentialBytes(value: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(value.byteLength);
  copy.set(value);
  return copy;
}

export function publicKeyToStorage(publicKey: Uint8Array): string {
  return isoBase64URL.fromBuffer(asCredentialBytes(publicKey));
}

export function publicKeyFromStorage(value: string): Uint8Array<ArrayBuffer> {
  return asCredentialBytes(isoBase64URL.toBuffer(value));
}

async function userForSession(session: Session) {
  if (session.userId) {
    const byId = await storeLookupUser({ userId: session.userId });
    if (byId) return byId;
  }
  if (session.subject.includes("@")) {
    const byEmail = await storeLookupUser({ email: session.subject });
    if (byEmail) return byEmail;
  }
  if (session.role === "owner" || session.subject === "spencer") {
    return storeLookupUser({ email: ownerEmail });
  }
  return undefined;
}

export async function passkeyRegisterOptions(input: {
  readonly request: Request;
  readonly session: Session;
  readonly nowMs: number;
}) {
  const user = await userForSession(input.session);
  if (!user || !user.active) return undefined;
  const rp = relyingPartyFromRequest(input.request);
  const existing = await storeListPasskeys(user.id);
  const options = await generateRegistrationOptions({
    rpName: rp.rpName,
    rpID: rp.rpID,
    userName: user.email,
    userDisplayName: user.displayName,
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    excludeCredentials: existing.map((passkey) => ({
      id: passkey.credentialId,
      transports: [...passkey.transports],
    })),
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "preferred",
    },
  });
  const minted = mintWebAuthnChallenge({
    purpose: "register",
    challenge: options.challenge,
    userId: user.id,
    nowMs: input.nowMs,
  });
  if (!minted) return undefined;
  return { options, cookie: minted.cookie, userId: user.id };
}

export async function passkeyRegisterVerify(input: {
  readonly request: Request;
  readonly session: Session;
  readonly response: RegistrationResponseJSON;
  readonly challengeToken: string | undefined;
  readonly label?: string;
  readonly nowMs: number;
}) {
  const challenge = readWebAuthnChallenge({
    token: input.challengeToken,
    purpose: "register",
    nowMs: input.nowMs,
  });
  if (!challenge) return { ok: false as const, reason: "challenge" };
  if (!consumeChallengeNonce(challenge.nonce, challenge.expiresAt, input.nowMs)) {
    return { ok: false as const, reason: "challenge" };
  }
  const user = await userForSession(input.session);
  if (!user || !user.active || (challenge.userId && challenge.userId !== user.id)) {
    return { ok: false as const, reason: "user" };
  }
  const rp = relyingPartyFromRequest(input.request);
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: input.response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: false,
    });
  } catch {
    return { ok: false as const, reason: "verify" };
  }
  if (!verification.verified || !verification.registrationInfo) return { ok: false as const, reason: "verify" };
  const credential = verification.registrationInfo.credential;
  const stored = await storeInsertPasskey({
    userId: user.id,
    credentialId: credential.id,
    publicKey: publicKeyToStorage(credential.publicKey),
    counter: credential.counter,
    transports: credential.transports ?? [],
    label: input.label?.trim() || "Passkey",
  });
  if (!stored) return { ok: false as const, reason: "store" };
  return { ok: true as const, passkey: stored };
}

export async function passkeyLoginOptions(input: { readonly request: Request; readonly nowMs: number }) {
  const rp = relyingPartyFromRequest(input.request);
  const options = await generateAuthenticationOptions({
    rpID: rp.rpID,
    userVerification: "preferred",
  });
  const minted = mintWebAuthnChallenge({
    purpose: "login",
    challenge: options.challenge,
    nowMs: input.nowMs,
  });
  if (!minted) return undefined;
  return { options, cookie: minted.cookie };
}

export async function passkeyLoginVerify(input: {
  readonly request: Request;
  readonly response: AuthenticationResponseJSON;
  readonly challengeToken: string | undefined;
  readonly nowMs: number;
}) {
  const challenge = readWebAuthnChallenge({
    token: input.challengeToken,
    purpose: "login" satisfies ChallengePurpose,
    nowMs: input.nowMs,
  });
  if (!challenge) return { ok: false as const, reason: "challenge" };
  if (!consumeChallengeNonce(challenge.nonce, challenge.expiresAt, input.nowMs)) {
    return { ok: false as const, reason: "challenge" };
  }
  const credentialId = input.response.id;
  if (!credentialId) return { ok: false as const, reason: "unknown" };
  const stored = await storeLookupPasskey(credentialId);
  if (!stored) return { ok: false as const, reason: "unknown" };
  if (!stored.userActive) return { ok: false as const, reason: "inactive" };
  const rp = relyingPartyFromRequest(input.request);
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: input.response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: false,
      credential: {
        id: stored.credentialId,
        publicKey: publicKeyFromStorage(stored.publicKey),
        counter: stored.counter,
        transports: [...stored.transports],
      },
    });
  } catch {
    return { ok: false as const, reason: "verify" };
  }
  if (!verification.verified) return { ok: false as const, reason: "verify" };
  const nextCounter = verification.authenticationInfo.newCounter;
  if (!counterAccepted(stored.counter, nextCounter)) return { ok: false as const, reason: "counter" };
  await storeUpdatePasskeyUse({ id: stored.id, counter: nextCounter });
  return { ok: true as const, email: stored.email, userId: stored.userId, role: stored.role };
}
