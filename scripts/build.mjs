import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as sass from "sass";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = resolve(projectRoot, "dist");
const filesToCopy = ["system.json", "main.js", "template.json", "src", "templates"];

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });

for (const file of filesToCopy) {
  await cp(join(projectRoot, file), join(outputDirectory, file), { recursive: true });
}

const css = sass.compile(join(projectRoot, "styles/character-sheet.scss"), {
  style: "expanded"
});
const cssPath = join(outputDirectory, "styles/character-sheet.css");
await mkdir(dirname(cssPath), { recursive: true });
await writeFile(cssPath, css.css);

console.info(`Built Mythic Space system to ${outputDirectory}`);
