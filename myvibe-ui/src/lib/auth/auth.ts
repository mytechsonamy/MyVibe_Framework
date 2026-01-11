import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';

// Validate login by calling internal API to avoid Edge Runtime issues
// MCP client uses Node.js APIs that aren't available in Edge Runtime
async function validateLoginViaAPI(email: string, password: string) {
  try {
    // Get the base URL from environment or default
    let baseUrl = 'http://localhost:3000';
    if (process.env.NEXTAUTH_URL) {
      baseUrl = process.env.NEXTAUTH_URL;
    } else if (process.env.VERCEL_URL) {
      baseUrl = `https://${process.env.VERCEL_URL}`;
    }

    const response = await fetch(`${baseUrl}/api/auth/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.success ? data : null;
  } catch (error) {
    console.error('Login validation error:', error);
    return null;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        // Validate credentials via internal API
        const result = await validateLoginViaAPI(
          credentials.email as string,
          credentials.password as string
        );

        if (!result?.user) {
          return null;
        }

        return {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          licenseKey: result.license?.key,
          licenseType: result.license?.type,
          maxProjects: result.license?.maxProjects,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.licenseKey = (user as { licenseKey?: string }).licenseKey;
        token.licenseType = (user as { licenseType?: string }).licenseType;
        token.maxProjects = (user as { maxProjects?: number }).maxProjects;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.user.licenseKey = token.licenseKey as string;
        session.user.licenseType = token.licenseType as string;
        session.user.maxProjects = token.maxProjects as number;
      }
      return session;
    },
  },
  pages: {
    signIn: '/auth/login',
    error: '/auth/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
  },
  trustHost: true,
});
