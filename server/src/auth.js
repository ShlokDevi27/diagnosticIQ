import { createHash, randomBytes } from "node:crypto";

import argon2 from "argon2";

import { Customer, CustomerUser, PlatformSession, PlatformUser, Session, User } from "./models.js";

const COOKIE = "diq_session";
const MAX_AGE_MS = 1000 * 60 * 60 * 12;

export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(hash, password) {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: MAX_AGE_MS,
  };
}

export function setSessionCookie(res, token) {
  res.cookie(COOKIE, token, cookieOptions());
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE, { ...cookieOptions(), maxAge: 0 });
}

async function findAccount(identifier) {
  const value = identifier.trim();
  const platform = await PlatformUser.findOne({
    isActive: true,
    $or: [{ username: value }, { email: value }, { mobile: value }],
  });
  if (platform) {
    return { kind: "platform", account: platform };
  }

  const user = await User.findOne({
    isActive: true,
    deletedAt: null,
    $or: [{ username: value }, { email: value }, { mobile: value }],
  });
  if (user) {
    return { kind: "tenant", account: user };
  }
  return null;
}

async function customerLabIsActive(user) {
  if (user.role !== "customer") {
    return true;
  }
  const mapping = await CustomerUser.findOne({
    tenantId: user.tenantId,
    userId: user._id,
  });
  if (!mapping) {
    return true;
  }
  const customer = await Customer.findOne({
    _id: mapping.customerId,
    tenantId: user.tenantId,
    deletedAt: null,
  });
  return Boolean(customer?.isActive);
}

export async function login(identifier, password) {
  const found = await findAccount(identifier);
  if (!found || !(await verifyPassword(found.account.passwordHash, password))) {
    return null;
  }

  if (found.kind === "tenant" && !(await customerLabIsActive(found.account))) {
    return { blocked: true, error: "This lab is inactive. Contact your distributor." };
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + MAX_AGE_MS);

  if (found.kind === "platform") {
    await PlatformSession.create({
      platformUserId: found.account._id,
      tokenHash: hashToken(token),
      expiresAt,
    });
    return {
      token,
      session: {
        kind: "platform",
        userId: String(found.account._id),
        username: found.account.username,
        home: "/platform",
      },
    };
  }

  await Session.create({
    tenantId: found.account.tenantId,
    userId: found.account._id,
    tokenHash: hashToken(token),
    expiresAt,
  });

  return {
    token,
    session: publicTenantSession(found.account),
  };
}

export function publicTenantSession(user) {
  return {
    kind: "tenant",
    userId: String(user._id),
    tenantId: String(user.tenantId),
    username: user.username,
    role: user.role,
    home: user.role === "admin" ? "/admin" : "/portal",
  };
}

export async function loadSession(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) {
    return null;
  }
  const tokenHash = hashToken(token);

  const platformSession = await PlatformSession.findOne({
    tokenHash,
    expiresAt: { $gt: new Date() },
  });
  if (platformSession) {
    const user = await PlatformUser.findById(platformSession.platformUserId);
    if (!user || !user.isActive) {
      return null;
    }
    return {
      kind: "platform",
      userId: String(user._id),
      username: user.username,
      home: "/platform",
    };
  }

  const session = await Session.findOne({
    tokenHash,
    expiresAt: { $gt: new Date() },
  });
  if (!session) {
    return null;
  }
  const user = await User.findOne({
    _id: session.userId,
    tenantId: session.tenantId,
    isActive: true,
    deletedAt: null,
  });
  if (!user) {
    return null;
  }
  if (!(await customerLabIsActive(user))) {
    return null;
  }
  return publicTenantSession(user);
}

export async function logout(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) {
    return;
  }
  const tokenHash = hashToken(token);
  await Session.deleteOne({ tokenHash });
  await PlatformSession.deleteOne({ tokenHash });
}

export function requireSession(kind) {
  return async (req, res, next) => {
    const session = await loadSession(req);
    if (!session) {
      return res.status(401).json({ error: "Sign in to continue." });
    }
    if (kind === "platform" && session.kind !== "platform") {
      return res.status(403).json({ error: "You do not have access to this area." });
    }
    if (kind === "admin" && (session.kind !== "tenant" || session.role !== "admin")) {
      return res.status(403).json({ error: "Admin access is required." });
    }
    if (kind === "customer" && (session.kind !== "tenant" || session.role !== "customer")) {
      return res.status(403).json({ error: "Customer access is required." });
    }
    req.session = session;
    return next();
  };
}
