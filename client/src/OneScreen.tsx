// Standalone replacement for the Muse OneScreen shell: a full-viewport
// column whose Fill area takes the remaining height.
import type { CSSProperties, ReactNode } from "react";

function Fill(props: { className?: string; inert?: boolean; children?: ReactNode }) {
  return (
    <div className={props.className} style={{ flex: "1 1 auto", minHeight: 0, position: "relative" }}
      {...(props.inert ? { inert: true } as Record<string, unknown> : {})}>
      {props.children}
    </div>
  );
}

export function OneScreen(props: {
  id?: string; maxWidth?: string; className?: string; style?: CSSProperties; children?: ReactNode;
}) {
  return (
    <div id={props.id} className={props.className}
      style={{ ...props.style, display: "flex", flexDirection: "column", height: "100dvh", width: "100%", maxWidth: props.maxWidth ?? "100%", margin: "0 auto" }}>
      {props.children}
    </div>
  );
}
OneScreen.Fill = Fill;
