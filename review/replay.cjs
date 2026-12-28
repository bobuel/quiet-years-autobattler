// An offline inspection build. Replace only the initial scheduling call.
// The normal game bundle never imports this module.
const fs = require("node:fs");
const bundle = require("../build.cjs");
const source = fs.readFileSync("game.js", "utf8");
const begin = /requestAnimationFrame\(loop\);\s*$/;
if (!begin.test(source))
  throw Error("Game startup changed. Check the replay entry point.");
const inspection = `
const state = location.hash.slice(1) || "battle";
const advance = n => {for(let i=0;i<n;i++)tick()}
async function inspect(){
 await document.fonts.ready
 if (state !== "ready") {
   if (["battle", "low", "half", "noShadows"].includes(state)){
     start()
     advance(77)
     if (state==="low") quality(true)
     if (state==="half") R.setPixelRatio(.5)
     if (state==="noShadows") R.shadowMap.enabled=false
   }else{
     select(game.heroes[1])
     start()
     keys[" "]=true
     advance(72)
     if(state!=="warning"){
       if(state==="dodge") keys.d=true
       else if(state!=="hit") keys.c=true
       advance(24)
       if(state!=="cover"){
         advance(7)
         if(state==="recover"){keys.c=false;advance(21)}
       }
     }
   }
 }
 R.info.autoReset=false
 R.info.reset()
 draw(0)
 console.table({state,seconds:game.time,health:game.heroes[1].hp,calls:R.info.render.calls,triangles:R.info.render.triangles})
}
window.onhashchange=()=>location.reload()
inspect()
`;
const html = bundle({
  stdin: {
    contents: source.replace(begin, () => inspection),
    resolveDir: process.cwd(),
  },
});
fs.writeFileSync("review/replay.html", html);
console.log(
  "Open review/replay.html. Choose a frame with #battle, #warning, #cover, #block, #recover, #hit or #dodge.",
);
