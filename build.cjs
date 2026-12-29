const fs = require("fs");
const read = (f) => fs.readFileSync(f, "utf8");
function bundle(entry) {
  const js = require("esbuild").buildSync({
    ...entry,
    bundle: true,
    loader: { ".css": "text" },
    minify: true,
    write: false,
  }).outputFiles[0].text;
  return (
    read("ui.html")
      .replace("HUDCSS", () => read("hud.css") + "\n" + read("missionsUI.css"))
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
    "-->"
  );
}
module.exports = bundle;
if (require.main === module) {
  fs.mkdirSync("docs", { recursive: true });
  fs.writeFileSync("docs/index.html", bundle({ entryPoints: ["game.js"] }));
}
