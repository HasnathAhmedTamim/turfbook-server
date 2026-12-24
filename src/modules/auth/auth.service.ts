import bcrypt from "bcryptjs";
import { prisma } from "../../lib/prisma.js";
import { signAuthToken } from "../../lib/jwt.js";
import {
  createPkcePair,
  createRandomToken,
  getGoogleClient,
  getSafeNextPath,
  isGoogleConfigured,
} from "../../lib/google.js";
import { AppError } from "../../middleware/errorHandler.js";
import { loginSchema, registerSchema } from "./auth.validation.js";

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isBlocked: true,
} as const;

function toPublicUser(user: {
  id: string;
  name: string;
  email: string;
  role: "PLAYER" | "OWNER" | "ADMIN";
  isBlocked: boolean;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function registerUser(input: unknown) {
  const data = registerSchema.parse(input);

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (existing) {
    throw new AppError("An account with this email already exists", 409);
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash,
      role: "PLAYER",
    },
    select: publicUserSelect,
  });

  return {
    user: toPublicUser(user),
    token: signAuthToken(user.id),
  };
}

export async function loginUser(input: unknown) {
  const data = loginSchema.parse(input);
  const user = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (!user || !user.passwordHash) {
    throw new AppError("Invalid email or password", 401);
  }

  const passwordMatches = await bcrypt.compare(data.password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError("Invalid email or password", 401);
  }

  if (user.isBlocked) {
    throw new AppError("Your account has been blocked", 403);
  }

  return {
    user: toPublicUser(user),
    token: signAuthToken(user.id),
  };
}

export function createGoogleAuthRequest(nextPath?: string) {
  if (!isGoogleConfigured()) {
    throw new AppError("Google login is not configured", 503);
  }

  const client = getGoogleClient();
  const state = createRandomToken();
  const nonce = createRandomToken();
  const { verifier, challenge } = createPkcePair();

  const url = client.generateAuthUrl({
    access_type: "online",
    prompt: "select_account",
    scope: ["openid", "email", "profile"],
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256" as never,
  });

  return {
    url,
    state,
    nonce,
    verifier,
    nextPath: getSafeNextPath(nextPath),
  };
}

export async function loginWithGoogle(params: {
  code?: string;
  state?: string;
  storedState?: string;
  storedNonce?: string;
  storedVerifier?: string;
}) {
  if (!params.code || !params.state) {
    throw new AppError("Google login failed", 400);
  }

  if (!params.storedState || params.state !== params.storedState) {
    throw new AppError("Invalid Google login state", 400);
  }

  if (!params.storedNonce || !params.storedVerifier) {
    throw new AppError("Google login session expired", 400);
  }

  const client = getGoogleClient();
  const { tokens } = await client.getToken({
    code: params.code,
    codeVerifier: params.storedVerifier,
  });

  if (!tokens.id_token) {
    throw new AppError("Google login failed", 401);
  }

  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();

  if (!payload?.email || !payload.sub) {
    throw new AppError("Google login failed", 401);
  }

  if (payload.nonce !== params.storedNonce) {
    throw new AppError("Invalid Google login nonce", 400);
  }

  const email = payload.email.toLowerCase();
  let user = await prisma.user.findFirst({
    where: {
      OR: [{ googleId: payload.sub }, { email }],
    },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        name: payload.name || email.split("@")[0],
        email,
        googleId: payload.sub,
        role: "PLAYER",
      },
    });
  } else if (!user.googleId) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { googleId: payload.sub },
    });
  }

  if (user.isBlocked) {
    throw new AppError("Your account has been blocked", 403);
  }

  return {
    user: toPublicUser(user),
    token: signAuthToken(user.id),
  };
}
