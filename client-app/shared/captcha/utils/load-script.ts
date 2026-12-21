import { useScriptTag } from "@vueuse/core";
import { effectScope } from "vue";

const scripts = new Map<string, Promise<void>>();

/**
 * Loads a provider's script once per page through `useScriptTag` (security.md §8); a failed load can be tried again.
 * The captcha vendors publish no integrity hash for these always-current scripts, so none is set.
 */
export function loadScript(src: string): Promise<void> {
  const existing = scripts.get(src);
  if (existing) {
    return existing;
  }

  // Own scope: in the widget's scope the load listeners would be removed when the check is closed, and the promise would hang
  const scope = effectScope(true);
  const { loaded, unload } = scope.run(() => {
    const scriptTag = useScriptTag(src, undefined, { manual: true, async: true, defer: true });
    return { loaded: scriptTag.load(true), unload: scriptTag.unload };
  })!;
  const promise = loaded
    .then(
      () => undefined,
      (error: unknown) => {
        scripts.delete(src);
        unload();
        throw error;
      },
    )
    .finally(() => scope.stop());

  scripts.set(src, promise);
  return promise;
}
