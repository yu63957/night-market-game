import { QueryClient } from "@tanstack/react-query";
import type { ComponentProps } from "react";

export const spaceQueryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5_000, retry: 1 }, mutations: { retry: 0 } },
});

export function actionFields<_T>(): Record<string, Record<string, Record<string, unknown>>> {
  return new Proxy({}, { get: () => new Proxy({}, { get: () => ({}) }) }) as Record<string, Record<string, Record<string, unknown>>>;
}

export function OneScreen({ children, className, ...props }: ComponentProps<"div"> & { maxWidth?: string }) {
  const { maxWidth, ...rest } = props as ComponentProps<"div"> & { maxWidth?: string };
  return <div className={className} {...rest}>{children}</div>;
}
OneScreen.Fill = function Fill({ children, className, ...props }: ComponentProps<"div">) {
  return <div className={className} {...props}>{children}</div>;
};
