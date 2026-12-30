/**
 * The name under which this install keeps something in the browser's storage.
 * Two schools in folders of one website share that storage, so the folder is
 * part of the name: each keeps its own.
 */
export function installKey(name: string): string {
  return `tc.${name}:` + new URL(document.baseURI).pathname;
}
