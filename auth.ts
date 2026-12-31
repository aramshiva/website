import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";

const ARAM = "79479940"; // github user id, stable across renames

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub],
  callbacks: {
    jwt({ token, account }) {
      if (account?.provider === "github") token.github = account.providerAccountId;
      return token;
    },
    session({ session, token }) {
      return { ...session, isAram: token.github === ARAM };
    },
  },
});

export async function isAram() {
  const session = (await auth()) as { isAram?: boolean } | null;
  return session?.isAram === true;
}
