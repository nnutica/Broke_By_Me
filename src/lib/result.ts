export type Result = { ok: true; id?: string } | { ok: false; error: string };
export type Action = (raw: Record<string, unknown>) => Promise<Result>;
