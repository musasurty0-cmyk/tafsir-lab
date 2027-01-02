/**
 * The one MuPDF (WASM) instance, shared by the reader and the shelf's covers.
 *
 * mupdf.js hands the Emscripten module `globalThis["$libmupdf_wasm_Module"]`
 * as its config, so a locateFile there fetches the .wasm from /public/mupdf
 * (the bundler's default `new URL("mupdf-wasm.wasm", import.meta.url)` points
 * at the hashed chunk dir, where the binary isn't served).
 */
export type Mupdf = typeof import("mupdf");
let mod: Promise<Mupdf> | null = null;

export function loadMupdf(): Promise<Mupdf> {
  if (!mod) {
    (globalThis as unknown as { $libmupdf_wasm_Module?: unknown }).$libmupdf_wasm_Module = {
      locateFile: (path: string) => `/mupdf/${path}`,
    };
    mod = import("mupdf");
    mod.catch(() => { mod = null; });   // a failed load is tried again next time
  }
  return mod;
}
