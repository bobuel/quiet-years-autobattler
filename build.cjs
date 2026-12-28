const fs = require("fs"),
  read = (f) => fs.readFileSync(f, "utf8");
let js = require("esbuild").buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
fs.mkdirSync("docs", { recursive: true });
fs.writeFileSync(
  "docs/index.html",
  read("ui.html")
    .replace("HUDCSS", () => read("hud.css"))
    .replace(
      "FONTFILE",
      fs
        .readFileSync(
          "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2",
        )
        .toString("base64"),
    )
    .replace("SCRIPT", () => js) +
    "\n<!--\n" +
    read("node_modules/three/LICENSE") +
    read("node_modules/@fontsource/barlow-condensed/LICENSE") +
    "-->",
);
