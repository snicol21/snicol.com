export function shouldSeedContent(env: NodeJS.ProcessEnv): boolean {
  return env.VERCEL_ENV === "preview";
}
