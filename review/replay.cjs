// Offline inspection with isolated storage and a deterministic simulation clock.
// The normal game bundle never imports this module.
const fs = require("node:fs");
const bundle = require("../build.cjs");
const source = fs.readFileSync("game.js", "utf8");
const begin = /requestAnimationFrame\(loop\);\s*$/;
if (!begin.test(source))
  throw Error("Game startup changed. Check the replay entry point.");
const inspection = `
import {motionPlayer} from "./review/motion.js";
import {combos as recipes} from "./combos.mjs";
import {equipCombo as fieldCombo} from "./progress.mjs";
const state = location.hash.slice(1) || "motion";
const advance = n => {for(let i=0;i<n;i++)tick()}
function prepareCombo(recipe) {
     profile.team=[0,1,2]
     profile.hired=contracts.map(c=>c.kind)
     if(!fieldCombo(profile,recipe.id))throw Error("Missing combo partners")
     const arena={"hold-the-line":0,"skyfall":4,"storm-of-wings":9,"overdrive":10,"wild-hunt":7,"crownfire":11,"twin-fangs":6,"crossfire":1}
     reset(arena[recipe.id]??2)
     start()
     for(let i=0;i<720&&!game.comboReady;i++)tick()
     if(!game.comboReady)throw Error("Combo failed to charge")
     select(game.heroes[1])
     game.target(living(game.foes).sort((a,b)=>b.hp-a.hp)[0])
}
async function inspect(){
 await document.fonts.ready
 if(state==="motion"){
    let showFX = true
    return motionPlayer({
      prepare(recipe,effects){
        prepareCombo(recipe)
        game.useCombo()
        showFX=effects
        if(!effects)comboFX.reset()
      },
      advance,render(dt){ if(!showFX)sweep.reset(); draw(dt) },calm:reduced
    })
 }
 if (state !== "ready" && state !== "home") {
   const replayMoves={flock:[6,21],tempest:[7,36],rain:[8,42],rampage:[9,52],hack:[10,25],quake:[11,56],"phone-flock":[6,21],welcome:[6,21]}
   const bossIndex=regions.findIndex(r=>r.boss.toLowerCase()===state.replace(/^phone-/,""))
   const bossMoves = {barrage:[12,23],harpoon:[13,14],meltdown:[14,43],hunt:[15,21],siphon:[16,32],edict:[17,15],"phone-harpoon":[13,14],"boss-welcome":[13,14]}
   const view=state.replace(/^phone-/,"");
   const beats={"combo-ready":0,"combo-link":12,"combo-hit":39,"combo-recovery":87}
   const recipe=recipes.find(r=>r.id===(Object.hasOwn(beats,view)?"hold-the-line":view))
   if(["combos","duos","combo-locked","combo-plan"].includes(view)){
     if(view==="combo-plan"){
       profile.hired=contracts.map(c=>c.kind)
       fieldCombo(profile,"wild-hunt")
       reset(9)
       openOps("orders")
     }else{
       openOps("combos")
       if(view==="duos")$("comboDuos").click()
       if(view==="combo-locked")document.querySelector('[data-combo="wild-hunt"]').click()
     }
   }else if(recipe){
     prepareCombo(recipe)
     const frame=beats[view]??({"skyfall":30,"crownfire":39,"storm-of-wings":31,"wild-hunt":31,"hold-the-line":31,"twin-fangs":30}[view]??32)
     if(frame){
       game.useCombo()
       advance(frame)
     }
   }else if(Object.hasOwn(bossMoves,state)){
     const [kind,frames]=bossMoves[state];
     profile.crests[kind-12]=1;
     launchTrial(kind)
     advance(42)
     game.use(game.player)
     advance(frames)
     if(state==="boss-welcome"){
       select(null)
       for(let i=0;i<5400&&!paused;i++)tick()
       if(!profile.hired.includes(kind))throw Error("A boss trial win is required")
     }
   }else if(["boss-trials","phone-boss-trials","boss-map"].includes(state)){
     profile.crests=[1,2,0,0,0,0]
     profile.hired=[12]
     stars[1]=2;profile.hardStars[5]=2;
     reset(5)
     openOps(state==="boss-map"?"regions":"recruits",13)
   }else if(["commanders","boss-kit","boss-squad","phone-boss-squad"].includes(state)){
     profile.hired=contracts.map(c=>c.kind)
     profile.crests.fill(1)
     profile.team=[13,17,15]
     Object.assign(profile.members.regent,{xp:870,mod:1,armour:2,gear:2,weapon:1})
     reset(9)
     if(state==="commanders")openOps("orders",17)
     else if(state==="boss-kit")inspectKit(17,"gear",2)
     else{
       select(game.heroes[1]);start();advance(65);game.use(game.player);advance(14)
     }
   }else if(["map","boss-intel","phone-boss-intel"].includes(state)){
     reset(11);openOps("regions")
     if(state!=="map")$("mapIntel").click()
   }else if(["weald","fens","clocktower"].includes(state)){
     reset(({weald:6,fens:8,clocktower:10})[state]);start();advance(78)
   }else if(bossIndex!==-1 || ["crest","phase","phone-phase","briefing"].includes(state)){
     const phase=state.endsWith("phase")
     const index=phase?5:state==="briefing"?1:state==="crest"?0:bossIndex
     for (const id of ids.slice(0,3)) Object.assign(profile.members[id],{xp:550,armour:2,gear:2,mod:1,perk:1,path:1})
     reset(regions[index].sites[1]);start()
     for(let i=0;i<7200 && !paused;i++){
       tick()
       if(pack && state==="briefing" && game.wave===2)break
       if(pack)chooseSupply(pack.auto)
       if(game.wave!==3 || state==="crest")continue
       const boss=game.foes.find(isBoss)
       if(phase && boss.enraged && boss.mark && boss.mark.left<.46)break
       if(!phase && game.elapsed>(index===0?2.92:1.4))break
     }
     if(state==="briefing"?$("bossPreview").hidden:state==="crest"?!profile.crests[index]:!game.foes.some(f=>isBoss(f)&&f.hp))throw Error("Check boss timing")
   }else if(Object.hasOwn(replayMoves,state)){
     const [kind,frames]=replayMoves[state]
     stars[forKind(kind).site]=2
     launchTrial(kind)
     game.use(game.player)
     advance(frames)
     if(state==="welcome"){
       select(null)
       for(let i=0;i<5400 && !paused;i++) tick()
       if(!profile.hired.includes(kind))throw Error("Trial victory required")
     }
   }else if(["recruits","phone-recruits","wizard","archer","gangster","cyborg","mech"].includes(state)){
     stars[0]=2;stars[1]=1
     profile.hired=[6]
     openOps("recruits",({wizard:7,archer:8,gangster:9,cyborg:10,mech:11})[state]??7)
   }else if(state==="new-team"){
     profile.hired=[6,7,8,9,10,11]
     profile.team=[6,7,11]
     reset(0)
     openOps("orders",7)
   }else if (["roster","phone-roster","malik","priya","rei","specialists","leap","slash","airstrike","grenade","blast","drone","bombardment","phone-leap","phone-strike","phone-kit"].includes(state)){
     if(state==="roster" || state==="phone-roster"){
       openOps("roster",state==="phone-roster"?4:3)
     }else{
       profile.team=[3,4,5]
       const leap=["phone-leap","leap","slash"].includes(state)
       const grenade=["grenade","blast"].includes(state)
       reset(leap?0:grenade?2:5)
       if(state==="specialists")openOps("orders",3)
       else if(state==="phone-kit")inspectKit(4,"gear",2)
       else if(["malik","priya","rei"].includes(state))openOps("roster",({malik:3,priya:4,rei:5})[state])
       else{
         select(game.heroes[leap?2:grenade?0:1]);start()
         if(grenade)game.target(game.foes[1])
         if(state!=="drone")game.use(game.player)
         advance(({slash:39,grenade:26,blast:53,drone:50,airstrike:51,bombardment:98})[state]??(leap?16:42))
       }
     }
   }else if(["regions","orders","whitecliff","spotter","bulwark","exposed","guarded","phone-map","phone-squad","phone-intel","incombat"].includes(state)){
     if(state==="orders"||state==="phone-squad"){
       Object.assign(profile.members.arthur,{lane:1,order:"heavy",weapon:1,armour:2,xp:550})
       Object.assign(profile.members.rosie,{lane:0,order:"medic",gear:2,xp:550})
       Object.assign(profile.members.nathan,{lane:2,order:"assist",gear:2,xp:550})
     }
     reset(5)
     if(["regions","phone-map"].includes(state))openOps("regions")
     else if(["orders","phone-squad"].includes(state))openOps("orders",0)
     else if(["spotter","bulwark","phone-intel"].includes(state)){
       openOps("intel")
       if(state!=="spotter")$("hostiles").children[2].click()
     }else if(state==="exposed"||state==="guarded"){
       start();advance(state==="exposed"?147:189)
       if(!!game.foes[2].mark!==(state==="exposed")) throw Error("Check the shield timing")
     }else{
       start();advance(40);select(game.heroes[1]);keys[" "]=true;advance(40)
       if(state==="incombat")openOps("intel")
     }
   }else if (["armoury","loadout","pack","skills"].includes(state)){
     if(state==="armoury"){
       inspectKit(0,"weapon",1)
     }else{
       Object.assign(profile.members.nathan,{xp:1270,armour:2,mod:1,weapon:1,gear:2,finish:1})
       inspectKit(2,state==="pack"?"gear":state==="skills"?"path":"weapon",state==="skills"?2:undefined)
     }
   }else if(state==="debrief"){
     start()
     for(let i=0;i<5400 && !paused;i++)tick()
   }else if (["yard","docks","northfell","cinder","supplies","medic","boss","rage"].includes(state)){
     reset(({yard:1,northfell:3,cinder:4})[state] ?? 2)
     start()
     if(["yard","docks","northfell","cinder"].includes(state)){
       advance(40);select(game.heroes[1]);keys[" "]=true;advance(40)
     }else if(state==="medic") advance(156)
     else {
       for(let i=0;i<5400 && !paused;i++){
         tick()
         if(pack) {
           if(state==="supplies") break
           chooseSupply(0)
         }
         if(game.mode==="play" && game.wave===3){
           if(state==="boss" && game.elapsed>1.65)break
           if(state==="rage" && game.foes.some(f=>f.enraged))break
         }
       }
       if(state==="rage")advance(6)
     }
   }else if (["battle", "low", "half", "noShadows","fallback","breach"].includes(state)){
     start()
     if(state==="low"||state==="fallback")quality(true,state==="fallback"?.7:1)
     advance(77)
     if(state==="breach"){
      let n=0;while(!game.walls.some(w=>w.hp===0)&&n++<3600)advance(1)
      advance(6)
     }

     if (state==="half") R.setPixelRatio(.5)
     if (state==="noShadows") R.shadowMap.enabled=false
   }else if(state==="scope"||state==="headshot"){
     select(game.heroes[2]);start();toggleZoom();advance(36)
     const [x,y]=project(game.lock.x,1.67,game.lock.z)
     aimCursor={x,y}
     hold.scene=1
     keys[" "]=true
     advance(state==="headshot"?16:5)
   }else if (state==="roll"||state==="flank"){
     const dir=state==="roll"?-1:1
     select(game.heroes[state==="roll"?1:2]);start();moveCover(dir)
     advance(state==="roll"?19:60)
   }else if (["squad","shoulder","reload","mobile","left","right"].includes(state)){
     if(state==="shoulder")closeView=true
     start();advance(40);select(game.heroes[state==="left"?0:state==="right"?2:1])
     keys[" "]=true
     advance(40)
     if(state==="reload"){
       keys[" "]=false;game.reload(game.player);advance(35)
     }
   }else{
     select(game.heroes[1])
     start()
     game.target(game.foes[0])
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
 console.table({state,wave:game.wave,seconds:game.time,health:game.heroes[1].hp,headshots:game.stats.heads,calls:R.info.render.calls,triangles:R.info.render.triangles})
}
window.onhashchange=()=>location.reload()
inspect()
`;
const html = bundle({
  // Inspecting a replay must never read or update the player's progress.
  define: { localStorage: "globalThis.reviewStorage" },
  banner: {
    js: "globalThis.reviewStorage = { getItem(){return null}, setItem(){} };",
  },
  stdin: {
    contents: source
      .replace("showHome(0);", 'if (location.hash === "#home") showHome(0);')
      .replace("award(profile, game)", "award(profile, game, () => 0)")
      .replace(begin, () => inspection),
    resolveDir: process.cwd(),
  },
});
fs.writeFileSync("review/replay.html", html.replace(/[ \t]+$/gm, ""));
console.log(
  "Open review/replay.html for interactive combat playback. For still frames choose #combos, #duos, #combo-ready, #skyfall, #storm-of-wings, #wild-hunt or a frame listed in review/README.md.",
);
