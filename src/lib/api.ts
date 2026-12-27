import {
  QueryCache, QueryClient, useQuery as useTanstackQuery, useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";
import type { Handlers } from "../../server/handlers";
import type { User } from "../../server/types";

export type { Id } from "../../server/types";

type Input<H> = H extends { args: { _zod: { input: infer I } } } ? I : never;
type Output<H> = H extends { run: (...args: never[]) => Promise<infer R> } ? R : never;
interface Ref<A, R> { readonly name: string; readonly _args?: A; readonly _result?: R }
type Api = { [M in keyof Handlers]: { [F in keyof Handlers[M]]: Ref<Input<Handlers[M][F]>, Output<Handlers[M][F]>> } };

/** Typed names of the server functions, for example `api.campaigns.list`. */
export const api = new Proxy({}, {
  get: (_t, group: string) => new Proxy({}, { get: (_g, method: string) => ({ name: `${group}.${method}` }) }),
}) as Api;

class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function request<T>(url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, body === undefined ? undefined : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("تعذّر الاتصال، تحقق من الإنترنت", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new ApiError(res.status === 429 ? "محاولات كثيرة، انتظر دقيقة" : data?.error ?? "حدث خطأ في الخادم", res.status);
  }
  return data as T;
}

const call = async <R>(name: string, args: unknown) => (await request<{ value: R }>("/api/rpc", { fn: name, args })).value;

const ME = ["me"];
export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) void queryClient.invalidateQueries({ queryKey: ME });
      else toast.error(error.message, { id: "load-error" });
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

/** Returns undefined while loading. Pass "skip" to wait. */
export function useQuery<A, R>(
  ref: Ref<A, R>, args?: A | "skip", options?: { refetchInterval?: number },
): R | undefined {
  return useTanstackQuery({
    queryKey: [ref.name, args ?? {}],
    queryFn: () => call<R>(ref.name, args ?? {}),
    enabled: args !== "skip",
    ...options,
  }).data;
}

/** After a change, everything on screen is loaded again. */
export function useMutation<A, R>(ref: Ref<A, R>) {
  const client = useQueryClient();
  return useCallback(async (args?: A): Promise<R> => {
    const result = await call<R>(ref.name, args ?? {});
    await client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== ME[0] });
    return result;
  }, [client, ref.name]);
}

export function useAuth() {
  const client = useQueryClient();
  const { data, isPending } = useTanstackQuery({
    queryKey: ME, queryFn: () => request<{ user: User | null }>("/api/me"), staleTime: 60_000,
  });
  const act = async (action: string, body: unknown) => {
    await request(`/api/auth/${action}`, body);
    client.removeQueries({ predicate: (query) => query.queryKey[0] !== ME[0] });
    await client.invalidateQueries({ queryKey: ME });
  };
  return {
    user: data?.user ?? null,
    isLoading: isPending,
    signIn: (input: { email: string; password: string }) => act("sign-in", input),
    signUp: (input: { name: string; email: string; password: string }) => act("sign-up", input),
    resetPassword: (input: { token: string; password: string }) => act("reset", input),
    recoverAdmin: (input: { email: string; code: string; password: string }) => act("recover-admin", input),
    signOut: () => act("sign-out", {}),
  };
}
