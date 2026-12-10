import { realpathSync } from "node:fs";
import { pathKey } from "./editors.js";

/** The Godot language server has no authentication: only a server on this machine is ever used. */
export function isLoopbackHost(host: string): boolean {
  return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
}

/** Canonical form of an existing path: links and junctions resolved, `..` removed, case folded on Windows. */
export function canonicalPath(p: string): string | undefined {
  try {
    return pathKey(realpathSync.native(p));
  } catch {
    return undefined;
  }
}

/**
 * `fsPath` when it is inside `projectDir` once both are canonical, else undefined. Used for every path a language
 * server returns before reading the file: a server that is not the project's (or a fake one) must not make us read
 * or reveal files elsewhere on the disk. A link inside the project that leads outside it is refused too.
 */
export function insideProject(projectDir: string, fsPath: string): string | undefined {
  const root = canonicalPath(projectDir);
  const file = canonicalPath(fsPath);
  if (!root || !file) return undefined;
  return file === root || file.startsWith(root + "/") ? fsPath : undefined;
}
