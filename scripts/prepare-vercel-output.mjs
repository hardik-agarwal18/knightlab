import { cp, mkdir, rm } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";

const root = process.cwd();
const publicRoot = resolve(root, "client/public");
const outputRoot = resolve(root, "client/dist");

await mkdir(outputRoot, { recursive: true });

// Keep the Express-owned HTML templates on Render. The Vercel deployment only
// receives static assets; page HTML still passes through Express page guards.
await cp(publicRoot, outputRoot, {
    recursive: true,
    force: true,
    filter(source) {
        const rel = relative(publicRoot, source);
        const first = rel.split(sep)[0];
        return first !== "apps";
    },
});

// Avoid a stale app-template folder if this script runs after a previous copy.
await rm(resolve(outputRoot, "apps"), { recursive: true, force: true });
console.log(`Prepared Vercel static output at ${relative(root, outputRoot)}`);
