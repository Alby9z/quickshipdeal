"use client";
import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";

// La redirection 2FA est gérée par le formulaire de connexion (étape « code à 6 chiffres »).
export const authClient = createAuthClient({ plugins: [twoFactorClient()] });
export const { signIn, signUp, signOut, useSession } = authClient;
