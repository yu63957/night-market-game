import { z, type ZodType } from "zod";

export { z };

export type Ctx = {
  db: <_T>() => any;
  viewer?: { isOwner: boolean };
  invalidateQueries: () => void;
  blobs: {
    put: (key: string, bytes: Uint8Array, opts?: unknown) => Promise<void>;
    delete: (key: string) => Promise<void>;
    getUrl: (key: string) => Promise<string>;
  };
  inference: { complete: (...args: any[]) => Promise<any> };
};

export type ActionDefinition<TRequest extends ZodType = ZodType, TResponse extends ZodType = ZodType> = {
  description?: string;
  request: TRequest;
  response: TResponse;
  handler: (ctx: Ctx, args: z.infer<TRequest>) => Promise<z.infer<TResponse>>;
};

export type ActionsModule = Record<string, ActionDefinition>;

export function defineAction<TRequest extends ZodType, TResponse extends ZodType>(
  config: ActionDefinition<TRequest, TResponse>,
): ActionDefinition<TRequest, TResponse> {
  return config;
}
