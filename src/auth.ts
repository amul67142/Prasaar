import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Facebook from "next-auth/providers/facebook";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db/mongo";
import { User } from "@/lib/db/models";
import { rateLimit } from "@/lib/ratelimit";
import { createUserWithWorkspace } from "@/lib/services/accounts";

class InvalidLogin extends CredentialsSignin {
  code = "invalid_credentials";
}
class EmailNotVerified extends CredentialsSignin {
  code = "email_not_verified";
}
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

let dummyHash: string | undefined;

const credentialsSchema =z.object({ email: z.email(), password: z.string().min(1) });

const providers = [
  Credentials({
    credentials: { email: {}, password: {} },
    async authorize(raw) {
      const parsed = credentialsSchema.safeParse(raw);
      if (!parsed.success) throw new InvalidLogin();
      const email = parsed.data.email.toLowerCase();

      const limit = await rateLimit("login", email, 10, "15 m");
      if (!limit.ok) throw new TooManyAttempts();

      await db();
      const user = await User.findOne({ email });
      // Compare against a dummy hash when the user is missing, so timing doesn't reveal accounts.
      const hash = user?.passwordHash ?? (dummyHash ??= await bcrypt.hash("not-a-real-password", 12));
      const ok = await bcrypt.compare(parsed.data.password, hash);
      if (!user || !user.passwordHash || !ok) throw new InvalidLogin();
      if (!user.emailVerifiedAt) throw new EmailNotVerified();
      return { id: user._id.toString(), email: user.email, name: user.name, image: user.image };
    },
  }),
  ...(oauthClient("google") ? [Google({ ...oauthClient("google"), allowDangerousEmailAccountLinking: false })] : []),
  ...(oauthClient("facebook") ? [Facebook({ ...oauthClient("facebook"), allowDangerousEmailAccountLinking: false })] : []),
  ...(oauthClient("github") ? [GitHub({ ...oauthClient("github"), allowDangerousEmailAccountLinking: false })] : []),
];

export type OAuthProvider = "google" | "facebook" | "github";
const OAUTH_ID_FIELD = { google: "googleId", facebook: "facebookId", github: "githubId" } as const;

/**
 * Keys for social login. Google and Facebook can share the apps used for YouTube and Meta
 * publishing (same Google project, same Meta app); GitHub needs its own OAuth app.
 */
function oauthClient(provider: OAuthProvider) {
  const env = process.env;
  const [clientId, clientSecret] =
    provider === "google"
      ? [env.AUTH_GOOGLE_ID ?? env.YOUTUBE_CLIENT_ID, env.AUTH_GOOGLE_SECRET ?? env.YOUTUBE_CLIENT_SECRET]
      : provider === "facebook"
        ? [env.AUTH_FACEBOOK_ID ?? env.META_APP_ID, env.AUTH_FACEBOOK_SECRET ?? env.META_APP_SECRET]
        : [env.AUTH_GITHUB_ID, env.AUTH_GITHUB_SECRET];
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

/** Social logins that are configured, in the order the buttons show. */
export const oauthProviders: OAuthProvider[] = (["google", "facebook", "github"] as const).filter((p) => oauthClient(p));

/**
 * The email the provider vouches for, or null. Matching an existing account by email is only safe
 * when the provider has verified it: Google says so in the profile, GitHub in its emails API, and
 * Facebook only ever returns confirmed emails.
 */
async function verifiedEmail(provider: OAuthProvider, profile: Record<string, unknown> | undefined, accessToken?: string): Promise<string | null> {
  if (provider === "google") return profile?.email_verified && typeof profile.email === "string" ? profile.email : null;
  if (provider === "facebook") return typeof profile?.email === "string" ? profile.email : null;
  if (!accessToken) return null;
  const res = await fetch("https://api.github.com/user/emails", {
    headers: { Authorization: `Bearer ${accessToken}`, "User-Agent": "Prasaar", Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return null;
  const emails = (await res.json()) as { email: string; primary: boolean; verified: boolean }[];
  return emails.find((e) => e.primary && e.verified)?.email ?? null;
}

function isOAuthProvider(p: string): p is OAuthProvider {
  return p in OAUTH_ID_FIELD;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  callbacks: {
    async signIn({ account, profile, user }) {
      if (!account || account.provider === "credentials") return true;
      if (!isOAuthProvider(account.provider)) return false;
      const field = OAUTH_ID_FIELD[account.provider];
      const id = account.providerAccountId;
      await db();
      // Someone who signed in with this account before: no email check needed.
      const linked = await User.findOne({ [field]: id });
      if (linked) return true;

      const email = (await verifiedEmail(account.provider, profile as Record<string, unknown> | undefined, account.access_token))?.toLowerCase();
      if (!email) return false;
      const existing = await User.findOne({ email });
      if (existing) {
        // Same verified email as an existing account: link this login to it.
        existing.set(field, id);
        existing.emailVerifiedAt ??= new Date();
        if (!existing.image && user.image) existing.image = user.image;
        await existing.save();
      } else {
        await createUserWithWorkspace({
          email,
          name: user.name || email.split("@")[0],
          [field]: id,
          image: user.image ?? undefined,
          emailVerified: true,
        });
      }
      return true;
    },
    async jwt({ token, account, user }) {
      if (account && isOAuthProvider(account.provider)) {
        await db();
        const u = await User.findOne({ [OAUTH_ID_FIELD[account.provider]]: account.providerAccountId }).select("_id");
        if (u) token.uid = u._id.toString();
      } else if (user?.id) {
        token.uid = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      return session;
    },
  },
});
