import { getCloudflareContext } from "@opennextjs/cloudflare";

export interface TammR2Env {
  R2_PUBLIC?: R2Bucket;
  R2_PRIVATE?: R2Bucket;
}

export async function getR2Buckets(): Promise<TammR2Env> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx.env as unknown as TammR2Env) ?? {};
  } catch {
    return {};
  }
}

export function getPublicR2Url(key: string): string {
  const base = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").replace(/\/+$/, "");
  return `${base}/${key.replace(/^\/+/, "")}`;
}
