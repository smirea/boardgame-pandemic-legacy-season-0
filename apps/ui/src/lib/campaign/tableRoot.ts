import { getAllContexts, mount, unmount, type Snippet } from "svelte";
import TableRoot from "./TableRoot.svelte";

// A nested Scrim's global outro can retain a replaced table until a hidden tab paints again.
export function tableRoot(children: Snippet) {
  const context = getAllContexts();
  return (target: HTMLElement) => {
    const instance = mount(TableRoot, { target, context: new Map(context), props: { children } });
    return () => { void unmount(instance); };
  };
}
