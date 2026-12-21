import { useScriptTag } from "@vueuse/core";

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

  const { load, unload } = useScriptTag(src, undefined, { manual: true, async: true, defer: true });
  const promise = load(true).then(
    () => undefined,
    (error: unknown) => {
      scripts.delete(src);
      unload();
      throw error;
    },
  );

  scripts.set(src, promise);
  return promise;
}
