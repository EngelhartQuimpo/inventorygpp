import type { HexclaveConfig } from "@hexclave/next";

export const config: HexclaveConfig = {
  apps: {
    installed: {
      authentication: { enabled: true },
      emails: { enabled: true },
      analytics: { enabled: true },
    },
  },
  auth: {
    allowSignUp: false,
    password: {
      allowSignIn: true,
    },
    otp: {
      allowSignIn: false,
    },
    passkey: {
      allowSignIn: false,
    },
    oauth: {
      providers: {},
    },
  },
  emails: {
    selectedThemeId: "a0172b5d-cff0-463b-83bb-85124697373a",
  },
};