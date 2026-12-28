import * as T from "three";

// A narrow coastal battery with a clear middle lane. The gun, observation
// block and sea lights sit outside the playable area or beyond the enemy.
export function buildWhitecliff(S, R) {
  let seed = 62549;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const V = (...xyz) => new T.Vector3(...xyz);
  const pi = Math.PI,
    tau = 2 * pi,
    sides = [-1, 1];
  const ink = 0x101a29,
    iron = 0x243547,
    bronze = 0x98634a,
    ochre = 0xe59440,
    enamel = 0xadc0d1;
  const haze = 0x587d97,
    red = 0xb33222,
    warm = 0xffc774;
  S.background = new T.Color(haze);
  S.fog = new T.FogExp2(haze, 0.012);
  const key = new T.DirectionalLight(0xa2dfff, 4.5);
  key.position.set(-11, 16, -23);
  key.castShadow = R.shadowMap.enabled;
  Object.assign(key.shadow.camera, {
    left: -16,
    right: 16,
    top: 14,
    bottom: -14,
    far: 61,
  });
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.023;
  key.shadow.bias = -0.00021;
  const fill = new T.DirectionalLight(0xffbf96, 1.82);
  fill.position.set(8, 5, 7);
  S.add(key, fill, new T.HemisphereLight(0xbddcff, 0x627bad, 1.33));
  // Periodic broad ridges in R, independent fine grain in G.
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let i = 1; i < bytes.length; i += 4) bytes[i] = rand() * 256;
  const at = (x, y, m) => bytes[((x % m) + (y % m) * 256) * 4 + 1];
  for (let i = 0; i < 65536; i++) {
    let height = 0;
    for (let m = 4; m <= 256; m *= 2) {
      const x = ((i % 256) * m) / 256,
        y = ((i >> 8) * m) / 256;
      const a = x | 0,
        b = y | 0;
      let u = x - a,
        v = y - b;
      u *= u * (3 - 2 * u);
      v *= v * (3 - 2 * v);
      const l = at(a, b, m) * (1 - u) + at(a + 1, b, m) * u;
      const r = at(a, b + 1, m) * (1 - u) + at(a + 1, b + 1, m) * u;
      height += ((1 - v) * l + v * r) * Math.pow(4 / m, 0.68);
    }
    bytes[i * 4] = Math.min(255, height * 0.392);
  }
  const noise = new T.DataTexture(bytes, 256, 256);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.magFilter = T.LinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  const clock = { value: 0 };

  const uniforms = { grain: { value: noise }, clock };
  const common = `uniform sampler2D grain;uniform float clock;`;
  const finish = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  `;
  // A thin peach break in the storm and lower, faster clouds.
  const sky = new T.Mesh(
    new T.SphereGeometry(142, 24, 12),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 axis;
      void main(){axis=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        common +
        `varying vec3 axis;
      void main(){
        vec3 n=normalize(axis);
        vec2 v=vec2(atan(n.x,-n.z),n.y);
        vec2 u=vec2(v.x*.39-clock*.003,v.y*2.4);
        float billow=texture2D(grain,u).r;
        float low=texture2D(grain,1.64*u+vec2(-clock*.003,.64)).r;
        float light=exp(-abs(v.x-.013)*2.3);
        vec3 c=mix(vec3(.27,.49,.73),vec3(.013,.045,.13),smoothstep(-.05,.11,v.y));
        c+=light*vec3(1.98,.37,.087)*exp(-abs(v.y-.013)*21.);
        float cloud=smoothstep(.509,.664,billow+.114*low+1.17*v.y)*smoothstep(.001,.04,v.y);
        c=mix(c,mix(vec3(.072,.165,.35),vec3(.008,.023,.077),low*1.25),cloud);
        c+=vec3(.22,.125,.121)*light*smoothstep(.59,.79,low+.76*v.y)*exp(-9.*abs(v.y));
        // Distant land at either end of the channel.
        float hill=(.021+.034*texture2D(grain,vec2(v.x*2.26,.55)).r+.012*sin(23.*v.x))*smoothstep(.12,.57,abs(v.x))-.014;
        hill+=.008*sin(v.x*35.)+.023*(texture2D(grain,vec2(v.x*.84,.4)).r-.5);
        vec3 haze=mix(vec3(.107,.18,.296),vec3(.242,.273,.39),smoothstep(-.079,hill,v.y));
        c=mix(haze,c,smoothstep(hill-.003,hill,v.y));
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`,
    }),
  );
  sky.renderOrder = 5;
  S.add(sky);
  // The wind carries two intersecting sets of long swells. Short crests
  // travel faster. Foam collects on the windward side of the lighthouse.
  const swells = new T.PlaneGeometry(232, 139, 107, 91).rotateX(-pi / 2);
  const lowSwells = new T.PlaneGeometry(232, 139, 59, 49).rotateX(-pi / 2);
  const sea = new T.Mesh(
    swells,
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        common +
        `
      varying vec3 pt;
      void main(){
        pt=(modelMatrix*vec4(position,1.)).xyz;
        pt.y+=.21*sin(.56*pt.x+pt.z+clock*1.4)+.128*sin(.81*pt.z-.6*pt.x+clock*1.82);
        gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
      }`,
      fragmentShader:
        common +
        `
      varying vec3 pt;
      void main(){
        vec2 uv=pt.xz;
        vec2 sw=uv*vec2(.019,.082);
        float a=texture2D(grain,sw+.029*clock).r;
        float b=texture2D(grain,sw*1.99-.043*clock).r;
        float edge=length((uv+vec2(7.,32.))*vec2(.73,1.));
        float tide=1.-smoothstep(3.2,6.,edge+.35*sin(clock*2.4)+1.2*a);
        float crest=(a*.6+b*.4)+.13*(pt.y+.93)+.18*tide;
        vec3 c=mix(vec3(.008,.024,.045),vec3(.043,.174,.259),smoothstep(.403,.612,crest));
        c+=vec3(.276,.49,.604)*smoothstep(.607,.762,crest);
        c+=vec3(.374,.154,.052)*exp(-24.*abs(pt.x/(15.-pt.z)-.017))*smoothstep(.51,.79,b);
        c=mix(c,vec3(.107,.18,.296),smoothstep(39.,115.,length(pt.xz)));
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`,
    }),
  );
  sea.position.set(0, -1, -76);
  S.add(sea);
  function weathered(floor) {
    const material = new T.MeshLambertMaterial();
    material.customProgramCacheKey = () => (floor ? "cliffApron" : "cliffIron");
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      const pt = "varying vec3 pt;\n";
      shader.vertexShader =
        pt +
        shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          `
        #include <worldpos_vertex>
        pt=(modelMatrix*${floor ? "" : "instanceMatrix*"}vec4(position,1.)).xyz;
      `,
        );
      shader.fragmentShader =
        common +
        pt +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        vec2 uv=pt.xz;
        vec2 patches=texture2D(grain,uv*.093).rg;
        vec2 detail=texture2D(grain,uv*.62).rg;
        float roughness=.58*detail.g+.42*patches.g;
      ` +
            (floor
              ? `
        vec2 tile=abs(mod(uv+vec2(1.55,.8),vec2(3.1,2.46))-vec2(1.55,1.23));
        float seam=min(1.55-tile.x,1.23-tile.y);
        float damp=patches.r+.16*detail.r+.151*roughness;
        float wet=smoothstep(.54,.688,damp);
        float rim=abs(pt.x);
        float lines=step(abs(rim-4.89),.062)+step(abs(rim-4.58),.112)*step(.64,mod(uv.y,1.26));
        vec3 base=mix(vec3(.103,.113,.134),vec3(.013,.028,.043),wet);
        base=mix(base,vec3(.845,.485,.12),lines*smoothstep(.41,.62,damp));
        diffuseColor.rgb=base*(.55+.68*roughness)*(.34+.66*smoothstep(.003,.036,seam));
        vec3 eye=normalize(pt-cameraPosition);
        float streak=exp(-13.*abs(eye.x+.154+.12*(detail.r-.5)+.064*(detail.g-.5)));
        float edge=exp(-1.56*abs(rim-5.97+1.6*(detail.r-.49)));
        vec3 reflection=vec3(.079,.216,.31)+vec3(.9,.44,.095)*streak+vec3(.83,.237,.049)*edge;
        totalEmissiveRadiance=reflection*wet*(.14+.337*roughness);
      `
              : `
        vec2 rust=texture2D(grain,vec2(pt.x+.42*pt.z,pt.y+.147*pt.z)*vec2(.29,.087)).rg;
        diffuseColor.rgb*=(.588+.52*rust.r+.39*roughness)*(.57+.43*smoothstep(.0,.67,pt.y));
        diffuseColor.rgb*=1.-.5*smoothstep(.705,.801,rust.r+.226*patches.g);
      `),
        );
    };
    return material;
  }
  const floor = new T.Mesh(new T.PlaneGeometry(34, 44), weathered(true));
  floor.rotation.x = -pi / 2;
  floor.position.set(0, -0.013, 11);
  floor.receiveShadow = true;
  S.add(floor);

  const box = new T.BoxGeometry(),
    plane = new T.PlaneGeometry(),
    drum = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const lit = weathered(false),
    flat = new T.MeshBasicMaterial();
  function paint(w, h, fn) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    fn(cv.getContext("2d"));
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const glowMap = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    [1, 0.531, 0.247, 0.082, 0.024, 0].forEach((a, i) =>
      g.addColorStop(i / 5, "rgba(255,255,255," + a + ")"),
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const glow = new T.MeshBasicMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  });
  const shade = new T.MeshBasicMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
  });
  const batches = new Map();
  function part(c, x, y, z, w, h, d, g = box, m = lit, rotation = 0) {
    if (!batches.has(m)) batches.set(m, new Map());
    const batch = batches.get(m);
    if (!batch.has(g)) batch.set(g, []);
    const o = new T.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.z = rotation;
    batch.get(g).push([o, c]);
    return o;
  }
  function strut(c, a, b, w, d = w, g = box, m = lit) {
    const p = V(...a),
      q = V(...b),
      mid = p.clone().lerp(q, 0.5);
    const o = part(c, mid.x, mid.y, mid.z, w, p.distanceTo(q), d, g, m);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize());
    return o;
  }
  const halo = (c, x, y, z, w, h = w) => part(c, x, y, z, w, h, 1, plane, glow);
  const light = (c, x, y, z, w, h, d = 0.035) =>
    part(c, x, y, z, w, h, d, box, flat);
  function contact(x, z, w, d) {
    part(0x010609, x, 0.008, z, w, d, 1, plane, shade).rotation.x = -pi / 2;
  }
  function cable(a, b, dip, width = 0.032) {
    let p = a;
    for (let i = 1; i <= 12; i++) {
      const t = i / 12,
        q = V(...a).lerp(V(...b), t);
      q.y -= 4 * dip * t * (1 - t);
      strut(ink, p, q.toArray(), width);
      p = q.toArray();
    }
  }
  function sign(text, x, y, z, w, h) {
    const map = paint(512, 128, (c) => {
      c.fillStyle = "#723027";
      c.fillRect(0, 0, 512, 128);
      c.fillStyle = c.strokeStyle = "#ffe4ac";
      c.lineWidth = 4;
      c.strokeRect(6, 5, 500, 118);
      c.font = "bold 83px sans-serif";
      c.textAlign = "center";
      c.fillText(text, 256, 94, 468);
      c.fillStyle = "#080c1259";
      for (let i = 0; i < 1250; i++)
        c.fillRect(rand() * 512, rand() * 128, rand() * 8, rand() * 3);
    });
    part(0xffffff, x, y, z, w, h, 1, plane, new T.MeshBasicMaterial({ map }));
  }
  function rail(x, y, z, w, col = bronze) {
    const steps = Math.ceil(w / 1.53);
    for (let i = 0; i <= steps; i++)
      part(col, x + w * (i / steps - 0.5), y + 0.474, z, 0.066, 0.972, 0.076);
    for (const r of [0.51, 0.99]) part(col, x, y + r, z, w + 0.03, 0.068, 0.08);
  }
  for (const x of [-5.1, -1.7, 1.7, 5.1]) {
    contact(x, -7.67, 5, 2.4);
    part(0x72716d, x, 0.452, -7.7, 2.18, 0.69, 0.43);
    part(0x485059, x, 0.16, -7.7, 2.18, 0.23, 0.68);
    part(0x999796, x, 0.805, -7.7, 2.16, 0.039, 0.44);
    part(ink, x, 0.492, -7.47, 2.08, 0.36, 0.05);
    for (let i = -2; i <= 2; i++)
      part(
        0xf6ae3e,
        x + i * 0.39,
        0.49,
        -7.433,
        0.206,
        0.369,
        0.02,
        box,
        lit,
        -0.49,
      );
    for (const s of sides)
      part(iron, x + 0.79 * s, 0.075, -7.7, 0.38, 0.15, 0.64);
    for (let i = 0; i < 25; i++)
      part(
        0x464645,
        x + rand() * 2 - 0.99,
        0.3 + rand() * 0.428,
        -7.412,
        0.019 + rand() * 0.05,
        0.008 + rand() * 0.022,
        0.013,
      );
    halo(0x0c1c29, x, 1.4, -9.89, 8.3, 4.71);
  }

  const rock = new T.DodecahedronGeometry(0.55, 0);
  const stone = [0x596470, 0x2c444d, 0x394955, 0x273643];
  const cylinder = (color, x, y, z, w, h, m = lit) =>
    part(color, x, y, z, w, h, w, drum, m);
  const pipe = (color, a, b, w, m = lit) => strut(color, a, b, w, w, drum, m);
  // Striated chalk headlands capped with wind-cut turf. Shingles break
  // up the contact line at the base of each bluff.
  function bluff(x, z, span, h, slope) {
    for (let j = 0; j < span; j++) {
      const cx = x + j * 1.35,
        cz = z + j * slope - 1.8 * Math.cos(j * 0.65) + rand() * 1.5;
      const top = h + 0.85 * Math.sin(j * 0.48) + rand() * 0.46 + j * 0.087;
      const chalk = pick([0xdbe3d2, 0xb3bfbd, 0x98aab2, 0xc9c8bd]);
      const tilt = (rand() - 0.5) * 0.069;
      const mass = part(chalk, cx, top / 2 - 1, cz, 1.92, top + 2, 4.66);
      mass.rotation.set(tilt, rand() * 0.42 - 0.27, tilt);
      for (let q = 0; q < 3; q++) {
        const rise = rand() * top * 0.86;
        const fin = part(
          chalk,
          cx + 0.53 * (q - 1),
          rise / 2 - 1,
          cz + 2 + rand() * 0.71,
          0.555 + rand() * 0.64,
          rise + 2,
          1.17,
        );
        fin.rotation.set(tilt, rand() * 0.77 - 0.32, tilt);
      }
      part(
        pick([0x42645a, 0x2e524d, 0x355551]),
        cx,
        top + 0.025,
        cz,
        2.12,
        0.51,
        4.8,
      ).rotation.y = mass.rotation.y;
      part(
        pick(stone),
        cx,
        -0.69,
        cz + 3,
        2.38,
        0.82 + rand(),
        2,
        rock,
      ).rotation.z = rand();
    }
  }
  bluff(9.2, -84, 27, 5.6, 0.53);
  bluff(12.3, -54, 22, 5.64, 0.6);
  bluff(14.7, -31, 15, 3.41, 0.42);
  bluff(-35, -58, 14, 3.82, -0.1);
  for (let j = 0; j < 16; j++) {
    const a = rand() * tau;
    const f = part(
      pick(stone),
      -7 + 3.7 * Math.sin(a),
      -0.61,
      -32 + 2.4 * Math.cos(a),
      2.24,
      1.38 + rand() * 1.82,
      1.94,
      rock,
    );
    f.rotation.set(rand(), rand() * pi, rand() * 0.79);
  }
  const lx = -7,
    lz = -32,
    ly = 5.34;
  cylinder(iron, lx, -0.71, lz, 5.11, 2.34);
  cylinder(0x938977, lx, 0.49, lz, 5.16, 0.17);
  // A tapered, painted tower built from stacked frusta, with a narrow
  // catwalk, its railing and a glazed lantern beneath the copper roof.
  const towerBand = new T.CylinderGeometry(0.436, 0.5, 1, 20);
  for (let j = 0; j < 4; j++) {
    const diameter = 2.07 * 0.872 ** j;
    part(
      j % 2 ? 0xc32f1a : 0xfff7e5,
      lx,
      1.09 + j * 1.02,
      lz,
      diameter,
      1.022,
      diameter,
      towerBand,
    );
    if (j === 3) continue;
    const pz = lz + 0.468 * diameter;
    part(ink, lx, 1.13 + j * 1.02, pz, 0.263, 0.483, 0.077);
    light(warm, lx, 1.13 + j * 1.02, pz + 0.039, 0.153, 0.315);
  }
  for (const [y, d, h, c] of [
    [4.61, 1.51, 0.21, iron],
    [4.78, 1.94, 0.13, ink],
    [4.89, 1.29, 0.19, red],
    [5.794, 1.54, 0.153, ink],
    [5.915, 1.4, 0.139, red],
    [6.06, 1.03, 0.18, red],
    [6.18, 0.67, 0.099, bronze],
    [6.51, 0.067, 0.779, ink],
    [6.92, 0.181, 0.188, bronze],
  ])
    cylinder(c, lx, y, lz, d, h);
  cylinder(0xffffca, lx, ly, lz, 1.116, 0.76, flat);
  const ring = (i, r, y) => [
    lx + Math.sin((i * tau) / 12) * r,
    y,
    lz + Math.cos((i * tau) / 12) * r,
  ];
  for (let i = 0; i < 12; i++) {
    pipe(iron, ring(i, 0.924, 4.814), ring(i, 0.924, 5.196), 0.025);
    pipe(iron, ring(i, 0.924, 5.196), ring(i + 1, 0.924, 5.196), 0.028);
    pipe(ink, ring(i, 0.58, 4.923), ring(i, 0.58, 5.797), 0.056);
  }
  halo(0xff8435, lx, ly, lz + 1.1, 5.5, 5.18);
  halo(0xffe48c, lx, ly, lz + 1.12, 3.66, 2.554);
  halo(0xff922d, lx, ly, lz + 1.13, 7, 0.29);
  const sweep = new T.Group();
  sweep.position.set(lx, ly, lz);
  S.add(sweep);
  const cone = new T.Mesh(
    new T.CylinderGeometry(2.37, 0.183, 32, 16, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms,
      vertexShader: `varying vec2 coord; varying float edge;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        edge=abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
        coord=uv;
      }`,
      fragmentShader:
        common +
        `varying vec2 coord; varying float edge;
      void main(){
        float smoke=texture2D(grain,vec2(coord.x*.42,coord.y*1.75)-clock*.039).r;
        float glow=(.24+.35*smoke)*smoothstep(.0,.42,edge)*(1.-smoothstep(.03,.989,coord.y));
        gl_FragColor=vec4(1.,.82,.59,glow);
      }`,
    }),
  );
  cone.rotation.z = -pi / 2;
  cone.position.x = 16;
  sweep.add(cone);
  // A low coaster at anchor on the horizon beyond the surf.
  part(ink, 1.3, -0.78, -72, 9.2, 1.77, 2.06);
  part(bronze, 1.73, 0.08, -72, 8.45, 0.237, 2.18);
  part(iron, -1.9, 0.57, -72, 1.81, 1.16, 1.73);
  part(enamel, -2, 1.246, -72, 2.09, 0.52, 1.72);
  part(ink, -2, 1.599, -72, 2.31, 0.19, 1.95);
  for (let j = 0; j < 5; j++)
    light(warm, -2.8 + j * 0.396, 1.26, -71.12, 0.21, 0.23);
  part(iron, 2.43, 0.6, -72, 3.297, 0.96, 1.879);
  for (const x of [-2.24, 4.42]) {
    part(ink, x, 1.673, -72, 0.117, 3.464, 0.11);
    part(ink, x, 2.51, -72, 0.984, 0.108, 0.115);
    light(0xe94330, x, 3.49, -72, 0.135, 0.22);
  }
  cable([-2.24, 3.04, -72], [4.42, 3.04, -72], 1.8, 0.046);
  for (let i = 0; i < 9; i++) {
    const x = 0.49 + rand() * 6,
      y = 4 + rand() * 3.64,
      z = -34 - rand() * 9,
      span = 0.17 + rand() * 0.228;
    for (const dir of sides) {
      const elbow = [x + 0.52 * span * dir, y + 0.073 + 0.067 * rand(), z];
      strut(ink, [x, y, z], elbow, 0.052);
      strut(
        ink,
        elbow,
        [x + span * dir, y + 0.043 + rand() * 0.066, z + 0.07],
        0.038,
      );
    }
  }

  // Two fixed elevation guns aimed out across the channel. Keep the
  // muzzles to the left of the lighthouse and above the raider labels.
  const gx = -8.82,
    gz = -5.92;
  const gunmetal = 0x617773;
  contact(gx, gz, 8.2, 5.6);
  for (const [c, y, d, h] of [
    [0x85817c, 0.304, 4.82, 0.642],
    [iron, 0.677, 4.64, 0.18],
    [gunmetal, 0.96, 3.921, 0.47],
    [ink, 1.282, 3.71, 0.19],
    [gunmetal, 1.612, 3.171, 0.596],
  ])
    cylinder(c, gx, y, gz, d, h);
  for (let j = 0; j < 34; j++) {
    const a = (j * tau) / 34;
    const mark = part(
      j % 2 === 0 ? ochre : ink,
      gx + 2.331 * Math.sin(a),
      0.357,
      gz + 2.331 * Math.cos(a),
      0.426,
      0.311,
      0.146,
    );
    mark.rotation.set(0, a, 0.19);
  }
  for (const side of sides) {
    const gun = (t) => [
      gx + 0.86 * side + 1.33 * t,
      2.245 + 2.072 * t,
      gz - 0.24 * side - 6.7 * t,
    ];
    const trunnion = gun(0);
    part(
      gunmetal,
      trunnion[0],
      1.975,
      trunnion[2],
      0.935,
      1.23,
      1.86,
    ).rotation.y = -0.177;
    for (const [a, b, r, c] of [
      [-0.17, 0.261, 0.697, ink],
      [0.13, 0.461, 0.611, gunmetal],
      [0.46, 0.84, 0.429, iron],
      [0.84, 1, 0.462, gunmetal],
      [0.947, 0.976, 0.481, ochre],
      [0.976, 1.02, 0.497, ink],
    ])
      pipe(c, gun(a), gun(b), r);
    for (let j = 0; j < 5; j++)
      pipe(iron, gun(0.21 + j * 0.037), gun(0.235 + j * 0.037), 0.641);
  }
  const hub = [gx + 0.246, 2.21, gz + 0.344];
  for (const [d, r, c] of [
    [1.734, 1.384, ink],
    [1.816, 1.136, gunmetal],
    [1.888, 0.68, iron],
    [1.945, 0.319, bronze],
  ]) {
    pipe(c, hub, [gx + 0.246 + d, 2.21, gz + 0.344 + 0.23 * d], r);
  }
  const plate = part(0x718081, gx - 0.24, 1.883, gz + 1.03, 2.784, 0.91, 0.131);
  plate.rotation.y = -0.15;
  const rim = part(iron, gx - 0.24, 2.419, gz + 1.02, 2.926, 0.162, 0.168);
  rim.rotation.y = -0.15;
  for (let j = -3; j <= 3; j++) {
    part(
      0xabaf99,
      gx - 0.24 + j * 0.334,
      2.173,
      gz + 1.103 + j * 0.05,
      0.062,
      0.066,
      0.056,
    );
    part(
      iron,
      gx - 0.24 + j * 0.201,
      1.823,
      gz + 1.11 + j * 0.03,
      0.112,
      0.382,
      0.051,
      box,
      lit,
      -0.221,
    );
  }
  light(0xfb9032, gx + 0.206, 1.19, gz + 1.956, 0.485, 0.102);
  halo(0xc8512a, gx + 0.206, 1.19, gz + 2.001, 2.681, 1.619);
  // Observation block on the right, with the observation slit facing in
  // two directions. Orange lamps rake across its wet concrete foundations.
  const wall = 0x6d756f,
    roof = 0x273a44;
  const bunker = [9.94, 1.88, -7.56];
  contact(bunker[0], bunker[2], 11.18, 10.11);
  part(wall, ...bunker, 5.86, 3.762, 5.841);
  part(iron, 9.94, 0.484, -7.56, 6.15, 1.032, 6.018);
  part(roof, 9.94, 3.178, -7.56, 6.82, 0.231, 6.65);
  part(ink, 9.94, 3.324, -7.56, 6.22, 0.552, 6.38);
  part(0xb2946a, 9.94, 3.654, -7.56, 6.45, 0.32, 6.69);
  part(0x575f60, 9.94, 4.54, -7.56, 6.48, 0.734, 6.743);
  part(roof, 9.94, 4.954, -7.56, 6.748, 0.237, 6.878);
  part(ink, 9.94, 3.936, -7.56, 6.241, 0.711, 6.405);
  for (let j = 0; j < 7; j++) {
    const c = pick([0xffad59, 0xef993c, 0xac5222, 0xffde85]);
    light(c, 7.31 + j * 0.87, 3.997, -4.302, 0.799, 0.538);
    light(
      j % 3 ? 0xcf8044 : 0xffd177,
      6.777,
      3.996,
      -5.019 - 0.898 * j,
      0.092,
      0.528,
      0.83,
    );
  }
  halo(0xb74617, 8.16, 3.975, -4.08, 6.43, 2.06);
  sign("WHITECLIFF", 8.123, 3.07, -4.118, 2.91, 0.69);
  part(ink, 8.47, 1.25, -4.547, 1.68, 2.5, 0.273);
  for (const side of sides) {
    const dx = 8.47 + side * 0.362;
    part(0x324956, dx, 1.197, -4.407, 0.695, 2.227, 0.095);
    for (let j = 0; j < 5; j++)
      part(iron, dx, 0.36 + j * 0.068, -4.348, 0.532, 0.034, 0.056);
    light(warm, dx, 1.793, -4.347, 0.434, 0.461);
    part(iron, dx, 1.791, -4.308, 0.031, 0.489, 0.065);
    part(iron, dx, 1.791, -4.308, 0.489, 0.053, 0.065);
    part(bronze, 8.47 + side * 0.11, 1.071, -4.297, 0.05, 0.274, 0.12);
  }
  light(0xffe28d, 8.47, 2.414, -4.306, 0.84, 0.109);
  halo(0xff8a29, 8.474, 2.32, -4.13, 3.01, 2.43);
  for (let j = 0; j < 6; j++) {
    const z = -5.151 - 0.906 * j;
    part(0x526463, 6.932, 1.49, z, 0.319, 2.948, 0.449);
    if (j % 2 === 0) light(0xffbe5b, 6.74, 2.441, z, 0.133, 0.141, 0.306);
  }
  part(iron, 7.105, 5.927, -6.034, 0.106, 2.31, 0.111);
  part(ink, 7.101, 6.611, -6.02, 1.231, 0.104, 0.108);
  for (const side of sides)
    light(0xdb3212, 7.109 + 0.521 * side, 6.72, -6.02, 0.117, 0.175);
  rail(9.84, 5.05, -4.17, 6.29, iron);
  for (const dir of sides) {
    const x = 6.375 * dir;
    for (let j = 0; j < 8; j++) {
      const z = 4.019 - j * 1.558;
      if (z < -3.5 && dir === -1) continue;
      part(iron, x, 0.412, z, 0.135, 0.828, 0.135);
      if (j % 3 === 0) {
        part(ink, x, 0.842, z, 0.191, 0.172, 0.191);
        light(warm, x, 0.946, z, 0.189, 0.102, 0.189);
        halo(0xf78a28, x, 0.962, z + 0.191, 1.24, 0.965);
      }
      part(iron, x, 0.822, z - 0.74, 0.065, 0.076, 1.573);
      part(iron, x, 0.377, z - 0.74, 0.044, 0.055, 1.573);
    }
    for (let j = 0; j < 42; j++) {
      const z = -6.54 + rand() * 11.22;
      const w = 0.058 + 0.214 * rand();
      part(
        pick(stone),
        dir * (5.9 + 0.611 * rand()),
        0,
        z,
        w,
        0.134,
        w * 1.3,
        rock,
      ).rotation.y = rand() * pi;
    }
    // Moss and tussocks pushing up through the drainage channel.
    for (let j = 0; j < 24; j++) {
      const px = dir * (5.87 + rand() * 0.351),
        pz = rand() * 11 - 6;
      for (let q = 0; q < 6; q++) {
        part(
          pick([0x796c3d, 0x877841, 0x646433]),
          px + rand() * 0.193,
          0.074,
          pz,
          0.038,
          0.173 + rand() * 0.347,
          0.03,
          box,
          lit,
          (rand() - 0.5) * 1.171,
        );
      }
    }
    for (const z of [-3.58, 1.87]) {
      const px = dir * 6.93;
      contact(px, z, 2.684, 2);
      for (let j = 0; j < 3; j++) {
        const w = 0.521;
        const partX = px + (j === 1 ? 0.526 * dir : 0),
          partY = j === 2 ? 0.796 : 0.265;
        part(0x64432f, partX, partY, z, w, 0.53, 0.592);
        for (let k = 0; k < 4; k++)
          part(
            0x8f7045,
            partX,
            partY - 0.162 + k * 0.111,
            z + 0.31,
            w - 0.045,
            0.096,
            0.052,
          );
        for (const d of sides)
          part(iron, partX + 0.187 * d, partY, z + 0.342, 0.039, 0.51, 0.056);
      }
      part(bronze, px + dir * 0.987, 0.528, z, 0.429, 1.056, 0.429, drum);
      for (const elevation of [0.17, 0.45, 0.76, 0.971])
        cylinder(iron, px + dir * 0.987, elevation, z, 0.466, 0.054);
    }
  }
  for (let j = -3; j <= 3; j++) {
    part(iron, j * 2.08, 0.333, -10.78, 0.107, 0.759, 0.102);
    part(ochre, j * 2.08, 0.714, -10.78, 0.146, 0.123, 0.155);
  }
  part(iron, 0, 0.593, -10.78, 12.644, 0.051, 0.063);
  part(iron, 0, 0.184, -10.78, 12.644, 0.062, 0.061);

  for (const [mat, group] of batches) {
    for (const [geo, items] of group) {
      const mesh = new T.InstancedMesh(geo, mat, items.length);
      mesh.castShadow = mesh.receiveShadow = mat === lit;
      items.forEach(([o, c], i) => {
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, new T.Color(c));
      });
      S.add(mesh);
    }
  }

  // Salt spray from the seaward side of the battery. A gust carries the
  // droplets across the parapet before they fall, clear of the target line.
  const surf = new T.BufferGeometry();
  const particles = new Float32Array(3 * 620);
  for (let i = 0; i < particles.length; i += 3) {
    const near = rand() > 0.48;
    particles[i] = near
      ? pick(sides) * (5.36 + 3.15 * rand())
      : -7 + pick(sides) * (2.33 + 2.55 * rand());
    particles[i + 1] = rand();
    particles[i + 2] = near ? -11.91 - 3.3 * rand() : -31 - 4 * rand();
  }
  surf.setAttribute("position", new T.BufferAttribute(particles, 3));
  const droplets = new T.Points(
    surf,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms,
      vertexShader:
        common +
        `varying float power;
      void main(){
        float t=clock*.521+position.y;
        float rise=fract(t),amp=sin(t*2.621+.6*position.x);
        vec3 p=position;
        p.y=-1.1+rise*(1.-rise)*(6.3+4.8*amp);
        p.x+=rise*1.44;
        vec4 cam=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*cam;
        gl_PointSize=clamp(151./max(-cam.z,.1),2.,9.);
        power=.23*smoothstep(-1.01,.673,p.y);
      }`,
      fragmentShader: `varying float power;
      void main(){
        vec2 xy=gl_PointCoord-.5;
        gl_FragColor=vec4(.73,.92,1.,power*(1.-smoothstep(.0,.25,dot(xy,xy))));
      }`,
    }),
  );
  S.add(droplets);
  return (time, camera, low) => {
    key.castShadow = R.shadowMap.enabled;
    sky.position.copy(camera.position);
    sea.geometry = low ? lowSwells : swells;
    clock.value = time;
    sweep.rotation.y = time * 0.453 - 0.24;
    surf.setDrawRange(0, low ? 186 : 620);
  };
}
