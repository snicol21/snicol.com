import type { AuthStrategy } from "payload";
import { apiKeyUser, resolveAgent } from "../agent-auth";

export const apiKeyStrategy: AuthStrategy = {
  name: "api-key",
  authenticate: async ({ headers, payload }) => {
    const decision = await resolveAgent(headers, payload);
    if (decision.kind !== "key") return { user: null };
    return { user: apiKeyUser(decision) };
  },
};
