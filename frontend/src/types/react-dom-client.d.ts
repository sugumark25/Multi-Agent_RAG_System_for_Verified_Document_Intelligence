declare module "react-dom/client" {
  import React = require("react");

  export function createRoot(container: Element | Document | DocumentFragment): Root;

  export interface Root {
    render(children: React.ReactNode): void;
    unmount(): void;
  }
}
