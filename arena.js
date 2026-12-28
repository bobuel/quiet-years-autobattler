import * as T from "three";

// The road is the stage. Keep its centre free of props and let the shoulders
// tell the story. All world art (including the plant cutouts) is generated once.
export function buildArena(S, R) {
  let state = 8461;
  const r = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const box = new T.BoxGeometry(),
    plate = new T.PlaneGeometry(),
    drum = new T.CylinderGeometry(0.5, 0.5, 1, 20),
    rock = new T.DodecahedronGeometry(0.55),
    lit = new T.MeshLambertMaterial(),
    flat = new T.MeshBasicMaterial();
  // Group the built scenery by geometry and material, independent of prop count.
  const batches = new Map();
  function add(c, x, y, z, w, h, d, g = box, roll = 0, mat = lit, angle = 0) {
    if (!batches.has(mat)) batches.set(mat, new Map());
    const batch = batches.get(mat);
    if (!batch.has(g)) batch.set(g, []);
    const obj = new T.Object3D();
    obj.position.set(x, y, z);
    obj.rotation.set(0, angle, roll, "YXZ");
    obj.scale.set(w, h, d);
    batch.get(g).push([obj, c]);
    return obj;
  }
  const cables = new T.MeshBasicMaterial({ vertexColors: true }),
    tubePositions = [],
    tubeColors = [];
  function line(points, color, width) {
    const path = new T.CatmullRomCurve3(points);
    const g = new T.TubeGeometry(path, 18, width, 4, false).toNonIndexed();
    const c = new T.Color(color);
    tubePositions.push(...g.attributes.position.array);
    for (let i = 0; i < g.attributes.position.count; i++)
      tubeColors.push(c.r, c.g, c.b);
  }
  function texture(w, h, draw) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d"));
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.04;
  S.background = new T.Color(0x597183);
  S.fog = new T.FogExp2(0x819eb0, 0.0186);
  S.add(new T.HemisphereLight(0xbcdcff, 0x9c796e, 1.56));
  const sun = new T.DirectionalLight(0xffcf8f, 4.5);
  sun.position.set(-12, 16, -23);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    top: 14,
    bottom: -14,
    far: 60,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.00024;
  S.add(sun);
  const rim = new T.DirectionalLight(0x96cfec, 1.05);
  rim.position.set(7, 4, 3);
  S.add(rim);

  // Periodic, multi-scale grain. R: turbulent clouds and pools, G: grit.
  const noise = texture(512, 512, (ctx) => {
    const cells = Float32Array.from({ length: 512 * 512 }, r);
    function n(x, y, m) {
      const a = x | 0,
        b = y | 0,
        u = x - a,
        v = y - b;
      const i = a % m,
        j = (a + 1) % m,
        l = (b % m) * 512,
        h = ((b + 1) % m) * 512;
      return (
        (1 - v) * ((1 - u) * cells[l + i] + u * cells[l + j]) +
        v * ((1 - u) * cells[h + i] + u * cells[h + j])
      );
    }
    const im = ctx.createImageData(512, 512);
    for (let k = 0; k < cells.length; k++) {
      let v = 0;
      for (let m = 8; m <= 512; m *= 2)
        v +=
          n(((k % 512) * m) / 512, ((k >> 9) * m) / 512, m) *
          Math.pow(8 / m, 0.69);
      im.data[k * 4] = 255 * v * 0.4;
      im.data[k * 4 + 1] = 255 * cells[k];
      im.data[k * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  });
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.colorSpace = T.NoColorSpace;
  // Tonal wear in world space breaks up large painted surfaces. The wear
  // follows the geometry as the camera pans past it.
  lit.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: noise };
    shader.vertexShader =
      "varying vec3 surface;\n" +
      shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nsurface=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      "uniform sampler2D grain;varying vec3 surface;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
       #include <color_fragment>
       vec2 uv=vec2(surface.x+.73*surface.z, surface.y+surface.z*.053);
       vec2 coarse=texture2D(grain,uv*vec2(.37,.144)).rg;
       vec2 fine=texture2D(grain,uv*.969).rg;
       diffuseColor.rgb*=.51+.44*coarse.r+.18*fine.g+.31*fine.r;
       diffuseColor.rgb*=.37+.63*smoothstep(0.,.64,surface.y);
       diffuseColor.rgb*=1.-smoothstep(.76,.94,coarse.r+fine.r*.34)*.77;
    `,
      );
  };
  const clock = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(118, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { grain: { value: noise }, t: clock },
      vertexShader: `varying vec3 v;
    void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;
    uniform sampler2D grain;
    uniform float t;
    void main(){
      vec3 dir=normalize(v);
      vec2 p=dir.xy/(abs(dir.z)+.02);
      vec2 s=p-vec2(-.115,.187);
      float a=length(s);
      vec2 uv=vec2(p.x*.29-t*.00079,p.y*1.1);
      float cloud=texture2D(grain,uv).r+.24*texture2D(grain,uv*2.7).r;
      float breakUp=smoothstep(.4,.76,cloud+.27*p.y-.18*exp(-6.*a));
      vec3 sunset=mix(vec3(.075,.164,.265),vec3(.98,.408,.15),exp(-5.8*a));
      vec3 c=mix(sunset,vec3(.021,.056,.094),breakUp);
      float shaft=texture2D(grain,vec2(.09*atan(s.y,s.x),.37)).r;
      c+=vec3(1.,.398,.094)*(exp(-10.*a)*(.69+shaft*1.85-breakUp)+exp(-26.*a)*3.);
      c+=vec3(5.,3.8,2.)*(1.-smoothstep(.023,.026,a));
      c=mix(c,vec3(.29,.39,.49),1.-smoothstep(-.07,.105,p.y));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  );
  // Let existing opaque scenery reject hidden sky fragments.
  sky.renderOrder = 5;
  S.add(sky);
  // Work directly in the lit material so the road also receives real cast
  // shadows. Broken reflections use the view ray and two scales of surface grain.
  const asphalt = new T.MeshLambertMaterial();
  asphalt.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: noise };
    shader.vertexShader =
      "varying vec3 road;\n" +
      shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nroad=(modelMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      "uniform sampler2D grain; varying vec3 road;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
      vec2 p=road.xz;
      vec2 n=texture2D(grain,p*vec2(.12,.24)).rg;
      vec2 u=texture2D(grain,p*vec2(.28,1.12)).rg;
      float wet=smoothstep(.46,.56,n.r+u.r*.27-.141);
      float grit=(u.g+n.g)*.5;
      float edge=smoothstep(4.6,7.,abs(p.x)+n.r-.5);
      vec3 tar=mix(vec3(.025,.038,.055),vec3(.061,.062,.039),edge);
      float stripe=max(1.-smoothstep(.047,.064,abs(abs(p.x)-5.05)),
        (1.-smoothstep(.068,.08,abs(p.x)))*step(1.56,mod(p.y+.8,3.55)));
      stripe*=smoothstep(.55,.87,u.r+.41*grit);
      diffuseColor.rgb=mix(tar,vec3(.49,.43,.29),stripe)*(.14+grit*1.12+u.r*.28)*(1.-wet*.36);
      vec3 eye=normalize(road-cameraPosition);
      float dx=eye.x+.108+(u.r-.5)*.22+(n.g-.5)*.076;
      float scatter=.014+wet*.177+.015*u.g;
      float spec=pow(1.+eye.y,2.);
      vec3 sheen=vec3(.21,.38,.55)+vec3(2.49,.81,.186)*exp(-abs(dx)*18.);
      float amber=exp(-abs(abs(p.x)-6.34+(u.r-.45)*1.41)*1.7);
      sheen+=vec3(2.9,.95,.13)*amber;
      float occlusion=1.-.8*smoothstep(5.9,7.9,abs(p.x));
      totalEmissiveRadiance=sheen*scatter*spec*occlusion*(.39+.91*u.g);
    `,
        )
        .replace(
          "#include <aomap_fragment>",
          `
       float sunlit=reflectedLight.directDiffuse.r/max(.001,diffuseColor.r);
       totalEmissiveRadiance*=.35+.65*smoothstep(.11,.74,sunlit);
    `,
        );
  };
  const road = new T.Mesh(new T.PlaneGeometry(105, 97), asphalt);
  road.position.set(0, -0.01, -19);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  S.add(road);
  const radial = texture(128, 128, (c) => {
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [d, o] of [
      [0, 1],
      [0.11, 0.75],
      [0.3, 0.32],
      [0.69, 0.075],
      [1, 0],
    ])
      gr.addColorStop(d, "rgba(255,255,255," + o + ")");
    c.fillStyle = gr;
    c.fillRect(0, 0, 128, 128);
  });
  const glow = new T.MeshBasicMaterial({
    map: radial,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  });
  const shadow = new T.MeshBasicMaterial({
    map: radial,
    transparent: true,
    depthWrite: false,
    opacity: 0.95,
  });
  const halo = (x, y, z, w, h = w, c = 0xff8c34) =>
    add(c, x, y, z, w, h, 1, plate, 0, glow);
  const shade = (x, z, w, d) =>
    (add(0x02070a, x, 0.004, z, w, d, 1, plate, 0, shadow).rotation.x =
      -Math.PI / 2);
  function sign(text, x, y, z, w, h, bg, fg, angle = 0) {
    const short = text.length < 3;
    const map = texture(short ? 192 : 768, 128, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 768, 128);
      c.fillStyle = fg;
      c.textAlign = "center";
      c.font = "900 100px sans-serif";
      c.fillText(text, short ? 96 : 384, 101, 702);
      for (let i = 0; i < 2200; i++) {
        c.fillStyle = "rgba(34,24,20,.24)";
        c.fillRect(768 * r(), 128 * r(), r() * 7, 2);
      }
    });
    add(
      0xffffff,
      x,
      y,
      z,
      w,
      h,
      1,
      plate,
      0,
      new T.MeshBasicMaterial({ map }),
      angle,
    );
  }
  // Layered mist and firs. Use alpha-tested cutouts at depth, with individual
  // branch fans, sunlit needles and silhouettes drawn at startup.
  function plant(draw, w = 256, h = 512) {
    return new T.MeshBasicMaterial({
      map: texture(w, h, draw),
      alphaTest: 0.32,
      side: T.DoubleSide,
    });
  }
  const fir = plant((c) => {
    c.fillStyle = "#77837d";
    c.beginPath();
    c.moveTo(128, 0);
    c.lineTo(119, 512);
    c.lineTo(134, 512);
    c.fill();
    for (let k = 0; k < 20; k++) {
      const x = k % 2 === 0 ? -1 : 1;
      const y = 3 + k * 4;
      c.beginPath();
      c.moveTo(128, y);
      c.lineTo(128 + x * (3 + (k % 5) + k * 0.92), y + 15 + (k % 7));
      c.lineTo(128, y + 9);
      c.fill();
    }
    for (let i = 0; i < 96; i++) {
      let y = 9 + r() * 434,
        x = (r() > 0.5 ? 1 : -1) * (3 + y * 0.22) * (0.5 + r() * 0.48);
      c.fillStyle = pick(["#b4c6cb", "#ecede0", "#70838e", "#b6c5ba"]);
      for (let j = 0; j < 22; j++) {
        let t = r(),
          u = 128 + x * t,
          v = y + 42 * t + 11 * Math.sin(t * 3);
        c.beginPath();
        c.moveTo(u, v - 4);
        c.lineTo(u + x * 0.25, v + 7 - r() * 19);
        c.lineTo(u, v + 5 + r() * 10);
        c.fill();
      }
    }
  });
  for (let i = 0; i < 182; i++) {
    const x = r() * 122 - 61,
      z = -24 - r() * 45;
    let h =
      2 +
      r() * 5.5 +
      Math.abs(x) * (0.16 + r() * 0.34) +
      Math.max(0, -z - 34) * 0.094;
    if (Math.abs(x) < 9 && z > -35) h *= 0.6;
    if (z < -42 && Math.abs(x) < 8) h *= 0.7;
    add(
      pick([0x112b39, 0x224653, 0x12272d]),
      x,
      h * 0.48,
      z,
      h * (0.48 + 0.31 * r()),
      h,
      1,
      plate,
      0,
      fir,
      r() - 0.5,
    );
  }
  for (let i = 0; i < 38; i++) {
    const x = r() * 72 - 36;
    if (Math.abs(x) < 11) continue;
    const h = 5 + r() * 10;
    add(
      0x142e37,
      x,
      h * 0.5,
      -6 - r() * 16,
      h * 0.55,
      h,
      1,
      plate,
      0,
      fir,
      r() - 0.5,
    );
  }
  // A ruined parish church beyond the road.
  const stone = 0x36424a,
    slate = 0x101d28,
    spire = new T.ConeGeometry(0.69, 1, 4);
  add(stone, 6, 3, -44, 15, 6, 8);
  add(stone, 5, 5, -40, 4.3, 10, 4.3);
  for (let y of [6.4, 9.5]) {
    add(slate, 5, y, -40, 4.73, 0.41, 4.73);
    add(stone, 5, y + 0.32, -40, 4.54, 0.22, 4.54);
  }
  for (let x of [3.16, 6.84]) add(stone, x, 4.8, -37.58, 0.4, 9.64, 0.68);
  for (let x of [-1, 11.5]) {
    add(stone, x, 3.01, -43, 1, 6.42, 5.83);
    add(stone, x, 6.2, -43, 0.55, 1.84, 2.28);
  }
  // Triangular prism for the gable.
  const chapelRoof = new T.CylinderGeometry(
    0.68,
    0.68,
    1,
    3,
    1,
    false,
    Math.PI / 2,
  );
  add(slate, 6, 6.93, -44, 4.49, 15.41, 7.77, chapelRoof, Math.PI / 2);
  add(stone, 6, 5.77, -39.72, 15.3, 0.29, 0.34);
  for (const k of [-1, 1]) {
    add(stone, 5 + k * 1.72, 10.01, -38.15, 0.39, 2.22, 0.4);
    add(
      slate,
      5 + k * 1.72,
      11.67,
      -38.15,
      0.51,
      1.31,
      0.51,
      spire,
      0,
      lit,
      0.785,
    );
  }
  for (let x of [-0.1, 1.1, 8.6, 9.8, 11]) {
    add(slate, x, 4.59, -39.9, 0.62, 1.92, 0.31);
    add(slate, x, 5.55, -39.91, 0.4, 0.35, 0.32);
  }
  add(slate, 5, 12.36, -40, 4.9, 6.1, 4.9, spire, 0, lit, 0.785);
  for (const x of [3, 7]) add(stone, x, 9.7, -38, 0.55, 2, 0.6);
  for (let i = 0; i < 3; i++) {
    add(0x0d1c22, 4 + i, 8.2, -37.83, 0.56, 1.6, 0.1);
    add(0x0d1c22, 4 + i, 9.03, -37.83, 0.32, 0.44, 0.1);
  }
  // The clock stopped a few minutes before six.
  const clockFace = texture(128, 128, (c) => {
    c.fillStyle = "#131d22";
    c.beginPath();
    c.arc(64, 64, 64, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#c7b797";
    c.beginPath();
    c.arc(64, 64, 57, 0, Math.PI * 2);
    c.fill();
    c.translate(64, 64);
    c.fillStyle = "#22221f";
    for (let k = 0; k < 12; k++) {
      c.fillRect(-2, 41, 4, 13);
      c.rotate(Math.PI / 6);
    }
    c.fillRect(-4, 0, 8, 37);
    c.rotate(-0.56);
    c.fillRect(-3, -49, 6, 51);
  });
  add(
    0xd8bf8d,
    5,
    4.88,
    -37.68,
    2.37,
    2.37,
    1,
    plate,
    0,
    new T.MeshBasicMaterial({ map: clockFace, alphaTest: 0.5 }),
  );
  add(stone, 5, 15.59, -40, 0.13, 2, 0.17);
  add(stone, 5, 15.82, -40, 1.27, 0.13, 0.17);
  for (let i = 0; i < 70; i++) {
    const x = r() * 64 - 32;
    if (Math.abs(x) < 3.1) continue;
    add(
      pick([0x263d3a, 0x263a3d, 0x526152]),
      x,
      0,
      -15 - r() * 12,
      2 + r() * 2,
      1.4 + Math.abs(x) * 0.12 * r(),
      3,
      rock,
    );
  }
  // Pale condensed light in the valley. Draw behind the active targets.
  halo(-3.5, 8.24, -20, 16, 12, 0x592d12);
  halo(-4, 5.9, -20, 11.4, 12.4, 0x412714);
  // Keep the enemy silhouettes clear against the dark verge.
  for (let x of [-5, -1.7, 1.7, 5]) halo(x, 1.32, -9.37, 9.6, 4.7, 0x364957);
  // Telegraph line and hand-tied insulators.
  const iron = 0x253237,
    rust = 0x794a32,
    lamp = 0xffda86;
  for (let x of [-26, -9, 8, 25]) {
    add(0x382a29, x, 4.4, -17, 0.18, 9.5, 0.19, box, x === -9 ? -0.046 : 0);
    for (const y of [7.85, 8.58]) {
      add(iron, x, y, -17, 2.35, 0.13, 0.22);
      for (let k of [-1, -0.66, 0.66, 1])
        add(iron, x + k, y + 0.13, -17, 0.094, 0.26, 0.094, drum);
      if (x < 25)
        line(
          [
            V(x - 1, y + 0.2, -17),
            V(x + 7.6, y - 1.15, -17),
            V(x + 16, y + 0.2, -17),
          ],
          iron,
          0.016,
        );
    }
    if (x < 25)
      line(
        [V(x + 1, 8.78, -17), V(x + 9.5, 6.54, -17), V(x + 18, 8.78, -17)],
        iron,
        0.024,
      );
  }
  // Roadblock, with chipped concrete, inset feet and reflective tape.
  for (let x of [-5.1, -1.7, 1.7, 5.1]) {
    shade(x, -7.56, 5, 2.26);
    add(0x717470, x, 0.46, -7.7, 2.18, 0.69, 0.43);
    add(0x454e51, x, 0.16, -7.7, 2.18, 0.23, 0.68);
    add(0x999991, x, 0.805, -7.7, 2.13, 0.03, 0.4);
    add(0x222729, x, 0.492, -7.47, 2.08, 0.36, 0.05);
    for (let i = -2; i <= 2; i++)
      add(0xe4a142, x + i * 0.39, 0.49, -7.433, 0.206, 0.369, 0.02, box, -0.49);
    for (let k of [-1, 1])
      add(iron, x + 0.79 * k, 0.075, -7.7, 0.38, 0.15, 0.64);
    for (let j = 0; j < 42; j++)
      add(
        pick([0x353939, 0x686656]),
        x + r() * 2 - 0.99,
        0.27 + r() * 0.48,
        -7.412,
        0.025 + r() * 0.073,
        0.01 + r() * 0.031,
        0.022,
        rock,
      );
  }

  // The crew's shelter. Local coordinates make the angle and silhouette
  // independent of the fittings, paint bands and window grime.
  const red = 0xb3362b,
    burgundy = 0x672225,
    ivory = 0xecc797,
    rubber = 0x121c21;
  const theta = -0.145,
    cos = Math.cos(theta),
    sin = Math.sin(theta);
  const bx = (x, z) => -8.48 + cos * x + sin * z,
    bz = (x, z) => -8.04 - sin * x + cos * z;
  const B = (color, x, y, z, w, h, d, g = box, roll = 0, m = lit) =>
    add(color, bx(x, z), y, bz(x, z), w, h, d, g, roll, m, theta);
  shade(-8, -8, 7, 14);
  B(burgundy, 0, 0.64, 0, 2.95, 0.76, 8.41);
  B(red, 0, 2.63, 0, 2.94, 3.85, 8.4);
  B(burgundy, 0, 4.53, 0, 2.98, 0.15, 8.44);
  B(0x9d4733, 0, 4.63, 0, 2.83, 0.09, 8.28);
  B(iron, 0, 4.7, 0, 2.66, 0.08, 8.09);
  for (const y of [1.79, 3.68]) {
    B(rubber, 0, y, 4.224, 2.78, 1.153, 0.045);
    for (const x of [-0.67, 0.67]) {
      B(0x35515b, x, y, 4.25, 1.26, 0.98, 0.04);
      B(0x1c2a31, x, y - 0.19, 4.28, 1.26, 0.6, 0.03);
      B(0x62777b, x, y + 0.25, 4.286, 1.26, 0.055, 0.02);
    }
    B(red, 0, y, 4.28, 0.085, 1.116, 0.12);
    for (let i = 0; i < 7; i++) {
      const z = -3.48 + i * 1.16;
      B(rubber, 1.472, y, z, 0.054, 1.14, 1.104);
      B(0x5d7378, 1.502, y, z, 0.03, 1.04, 1.001);
      const warm = (i === 1 || i === 2 || i === 5 || i === 6) && y > 3;
      B(
        warm ? pick([0xf29442, 0xf5b968]) : 0x192a31,
        1.523,
        y - 0.113,
        z,
        0.017,
        0.73,
        0.98,
        box,
        0,
        warm ? flat : lit,
      );
      if (warm) {
        B(0x7c4d39, 1.542, y - 0.17, z - 0.32, 0.03, 0.65, 0.22);
        B(0x693d2e, 1.548, y - 0.37, z + 0.08, 0.028, 0.214, 0.42);
        halo(bx(1.6, z), y - 0.03, bz(1.6, z), 1.95, 1.58, 0x9c4421);
      }
      B(iron, 1.51, y + 0.263, z, 0.065, 0.076, 1.06);
      B(0x323a3e, 1.51, y - 0.59, z, 0.12, 0.049, 1.11);
    }
  }
  for (let y of [1.098, 2.99, 4.36]) {
    B(ivory, 0, y, 0, 3.019, 0.066, 8.51);
    B(burgundy, 0, y - 0.065, 0, 3.03, 0.042, 8.52);
  }
  B(iron, 0, 0.305, 4.257, 3.06, 0.18, 0.246);
  B(rubber, 0, 0.673, 4.28, 1.26, 0.46, 0.09);
  for (let i = 0; i < 6; i++)
    B(0x767876, 0, 0.474 + i * 0.074, 4.346, 1.15, 0.024, 0.044);
  for (let x of [-1.07, 1.07]) {
    B(iron, x, 0.698, 4.314, 0.436, 0.436, 0.156, rock);
    B(lamp, x, 0.705, 4.39, 0.291, 0.28, 0.098, rock, 0, flat);
    halo(bx(x, 4.44), 0.7, bz(x, 4.44), 2.6);
  }
  for (let z of [-2.6, 2.69]) {
    B(rubber, 1.399, 0.551, z, 1.208, 0.42, 1.208, drum, 1.571);
    B(0x3d4243, 1.641, 0.551, z, 0.67, 0.078, 0.67, drum, 1.571);
    B(rust, 1.696, 0.551, z, 0.329, 0.047, 0.329, drum, 1.571);
    for (let i = 0; i < 6; i++)
      B(
        iron,
        1.719,
        0.551 + Math.sin(i * 1.05) * 0.239,
        z + Math.cos(i * 1.05) * 0.239,
        0.063,
        0.062,
        0.06,
        drum,
        1.571,
      );
    shade(bx(1.61, z), bz(1.61, z), 2.42, 2.48);
  }
  // Mirrors and antenna.
  B(iron, 1.67, 2.37, 4.16, 0.55, 0.056, 0.07);
  B(rubber, 1.9, 2.16, 4.15, 0.12, 0.46, 0.16);
  B(iron, 1.24, 5.31, 3.61, 0.024, 1.35, 0.024, box, -0.18);
  for (let i = 0; i < 125; i++) {
    const y = pick([0.92, 2.56, 4.29]) - r() * 0.145;
    B(
      pick([rust, burgundy, 0x412e2d]),
      1.518,
      y,
      4 - r() * 8,
      0.025,
      r() * 0.099,
      r() * 0.3,
      rock,
    );
  }
  sign(
    "17   MILLBROOK",
    bx(0, 4.29),
    2.691,
    bz(0, 4.29),
    2.64,
    0.426,
    "#161719",
    "#ffce79",
    theta,
  );
  sign(
    "17",
    bx(1.539, 3.705),
    2.704,
    bz(1.539, 3.705),
    0.57,
    0.35,
    "#1b2022",
    "#ffdc93",
    theta + Math.PI * 0.5,
  );
  // A rack atop the bus and the last few bits of luggage.
  for (let z = -3; z < 3.22; z += 0.81)
    B(iron, 1.27, 4.963, z, 0.04, 0.56, 0.044);
  B(iron, 1.27, 5.235, 0.03, 0.08, 0.042, 6.39);
  for (let i = 0; i < 5; i++) {
    let z = -2.7 + i * 0.976,
      h = 0.29 + r() * 0.39;
    B(
      pick([0x74513c, 0x394636, 0x6c5043]),
      0.51,
      4.721 + h * 0.5,
      z,
      1.26,
      h,
      0.82,
    );
    B(iron, 0.51, 4.721 + h * 0.5, z + 0.14, 1.298, h + 0.033, 0.079);
  }
  // Art deco petrol canopy, empty shop, board-up repairs, backlit lettering.
  const petrol = 0x16444a;
  add(0x625f52, 12.5, 1.92, -11.1, 12.5, 3.86, 5);
  for (let x = 7.7; x < 19; x += 2.65) {
    add(iron, x, 1.87, -8.568, 2.505, 2.45, 0.123);
    add(0x101e26, x, 1.943, -8.474, 2.306, 2.14, 0.102);
    add(0x535951, x, 1.92, -8.37, 0.079, 2.495, 0.114);
    add(0x594638, x, 1.43, -8.272, 2.72, 0.236, 0.091, box, 0.37);
    add(0x453932, x, 2.3, -8.189, 2.81, 0.19, 0.083, box, -0.243);
  }
  add(iron, 12.34, 3.81, -7.311, 14, 0.45, 9);
  add(petrol, 12.34, 4.286, -7.311, 14.22, 0.712, 9.11);
  add(iron, 12.34, 4.695, -7.311, 14.32, 0.157, 9.21);
  add(0xe69a47, 12.34, 3.919, -7.311, 14.35, 0.105, 9.226);
  add(0x983f28, 12.34, 3.779, -7.311, 14.35, 0.17, 9.226);
  sign("MILLBROOK", 7.734, 4.285, -2.739, 4.79, 0.693, "#18343b", "#ffe5ac");
  // Keep the closest hose clear of the far right target from the forward flank.
  for (let x of [6.97, 10.5, 15.54]) {
    add(0x665746, x, 1.81, -5.52, 0.3, 3.64, 0.316);
    add(petrol, x, 0.526, -5.52, 0.48, 1.052, 0.51);
    add(iron, x, 3.17, -5.52, 0.156, 1.373, 0.173, box, -0.76);
    add(iron, x, 3.18, -5.52, 0.156, 1.373, 0.166, box, 0.76);
    add(lamp, x + 0.36, 3.565, -3.85, 1.6, 0.054, 0.17, box, 0, flat);
    halo(x + 0.36, 3.42, -3.81, 4, 1.57, 0xd86c27);
    shade(x, -3.95, 4, 5.7);
    add(0x44453f, x, 0.112, -4.17, 1.42, 0.218, 2.97);
    add(0x862d23, x, 0.644, -3.59, 0.94, 1.055, 0.67);
    add(ivory, x, 1.549, -3.59, 0.952, 0.836, 0.714);
    add(iron, x, 1.593, -3.203, 0.741, 0.38, 0.068);
    add(0x818d7c, x, 1.635, -3.165, 0.573, 0.126, 0.035);
    add(red, x, 2.03, -3.59, 1, 0.134, 0.763);
    line(
      [
        V(x - 0.522, 1.8, -3.57),
        V(x - 0.811, 0.579, -3.431),
        V(x - 0.5, 0.612, -3.46),
        V(x - 0.501, 1.3, -3.19),
      ],
      rubber,
      0.035,
    );
  }
  for (let i = 0; i < 14; i++) {
    const x = 8.68 + r() * 6,
      length = r() * 1.4;
    add(
      rust,
      x,
      3.77 - length * 0.47,
      -2.847,
      0.053,
      length,
      0.074,
      box,
      r() * 0.26 - 0.13,
    );
  }
  // A cracked canopy panel, power box and small warning markings give the
  // station an identifiable work area when viewed over a survivor’s shoulder.
  add(0x2f403e, 6.375, 1.91, -8.325, 0.711, 0.86, 0.34);
  add(0xe1ba4d, 6.375, 2.07, -8.136, 0.52, 0.16, 0.04);
  add(iron, 6.37, 2.95, -8.415, 0.083, 1.18, 0.083);
  add(iron, 6.47, 2.95, -8.415, 0.052, 1.18, 0.051);
  add(0x443225, 5.743, 3.358, -4.3, 0.192, 1.086, 0.097, box, -0.27);
  add(iron, 5.922, 3.376, -4.1, 0.044, 0.792, 0.064, box, 0.18);
  for (let k = 0; k < 13; k++) {
    const x = 6.64 + k * 0.053;
    add(iron, x, 0.404, -3.251, 0.024, 0.189, 0.02);
  }
  // Road shoulders and creeping vegetation, layered from gravel to seed heads.
  const grass = plant(
    (c) => {
      for (let k = 0; k < 138; k++) {
        let x = 38 + r() * 182,
          y = 7 + r() * 105 + Math.abs(128 - x) * 0.37,
          dx = (x - 128) * 0.27 + r() * 49 - 24;
        const gr = c.createLinearGradient(0, y, 0, 130);
        gr.addColorStop(0, pick(["#a2a37a", "#ccc59a", "#6a805b", "#e9da8c"]));
        gr.addColorStop(1, "#151c1a");
        c.fillStyle = gr;
        c.beginPath();
        c.moveTo(x, 130);
        c.quadraticCurveTo(x, 84, x + dx, y);
        c.lineTo(x + 5, 130);
        c.fill();
        if (k % 7 === 1) c.fillRect(x + dx, y - 7, 2, 9);
      }
    },
    256,
    128,
  );
  const leaves = plant(
    (c) => {
      for (let i = 0; i < 38; i++) {
        let u = 8 + r() * 243,
          h = r() * r() * 184 + 10;
        c.strokeStyle = "#677456";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(u, 0);
        for (let y = 0; y < h; y += 6) {
          u += r() * 9 - 4.5;
          c.lineTo(u, y);
          c.fillStyle = pick(["#848957", "#717347", "#abb279", "#494d36"]);
          c.beginPath();
          c.ellipse(u, y, 6 + r() * 5, 4, r() * 3, 0, 6.29);
          c.fill();
        }
        c.stroke();
      }
    },
    256,
    192,
  );
  for (let i = 0; i < 7; i++) {
    add(
      0x82895b,
      5.81 + r() * 6.42,
      4.59,
      -2.57,
      1.63,
      0.342,
      1,
      plate,
      0,
      leaves,
    );
  }
  for (const x of [5.47, 10.43, 12.08]) {
    add(0x7d8a51, x, 4.11, -2.57, 0.56, 1.162, 1, plate, 0, leaves);
    add(0x727d55, x + 0.04, 3.49, -2.53, 0.416, 0.91, 1, plate, 0, leaves);
  }
  for (let i = 0; i < 209; i++) {
    const s = r() > 0.5 ? 1 : -1,
      x = s * (5.97 + r() ** 2 * 4.46),
      z = 8 - r() * 29;
    const h = 0.16 + r() ** 2 * 0.63;
    shade(x, z, h * 3.68, h * 2.18);
    add(
      pick([0x858f53, 0xa1874c, 0x516343, 0xbf9b5d]),
      x,
      h * 0.434,
      z,
      h * 2.11,
      h,
      1,
      plate,
      0,
      grass,
      r() * 3,
    );
    add(
      pick([0x393e42, 0x5e625e, 0x253235]),
      x,
      0.05,
      z,
      0.218 + r() * 0.47,
      0.13 + r() * 0.11,
      0.27 + r() * 0.42,
      rock,
    );
  }
  const flake = new T.OctahedronGeometry(0.55);
  for (const [x, z] of [
    [-6.06, -1.48],
    [6.37, -1.25],
    [-6.29, 1.5],
    [7.13, 1.96],
    [6.02, 3.67],
    [-6.64, -5.02],
    [6.34, -7.98],
  ]) {
    shade(x, z, 2.61, 3.86);
    for (let j = -2; j < 3; j++)
      add(
        0x728353,
        x,
        0.165,
        z + j * 0.376,
        0.917,
        0.381,
        1,
        plate,
        0,
        grass,
        j * 0.92,
      );
    for (let i = 0; i < 22; i++) {
      const fx = x + (r() - 0.5) * 0.948,
        fz = z + (r() - 0.5) * 1.84,
        h = 0.18 + r() * 0.41;
      add(0x46543b, fx, h * 0.5, fz, 0.014, h, 0.013, box);
      const color = pick([0xc95b2f, 0xd99648, 0xc2472c, 0xceb76e]);
      add(color, fx, h, fz, 0.085, 0.064, 0.064, flake, r() * 2);
      add(color, fx + 0.026, h + 0.025, fz, 0.08, 0.053, 0.054, flake, r() * 2);
      add(0x573120, fx, h + 0.042, fz, 0.022, 0.02, 0.023, flake);
    }
  }
  for (let i = 0; i < 610; i++) {
    const x = (r() > 0.5 ? -1 : 1) * (7 - r() ** 3 * 7),
      z = 7 - r() * 19;
    const h = 0.027 + r() ** 3 * 0.13;
    add(
      pick([0x172326, 0x656458, 0x363a32, 0x996331, 0xb49458]),
      x,
      0.003,
      z,
      h,
      0.012,
      h * 0.56,
      flake,
      r() * 0.096,
      lit,
      r() * 3,
    );
  }
  // Behind the roadblock a ragged hedgerow recedes into mist.
  for (let i = 0; i < 119; i++) {
    const x = (r() - 0.5) * 39,
      z = -14 - r() * 8;
    const h = 0.55 + r() ** 2 * 1.63;
    add(
      pick([0x384a37, 0x485533, 0x35513f]),
      x,
      h * 0.44,
      z,
      h * 2,
      h,
      1,
      plate,
      0,
      grass,
      r() * 1.2 - 0.6,
    );
  }
  const wires = new T.BufferGeometry();
  wires.setAttribute(
    "position",
    new T.Float32BufferAttribute(tubePositions, 3),
  );
  wires.setAttribute("color", new T.Float32BufferAttribute(tubeColors, 3));
  S.add(new T.Mesh(wires, cables));
  let gravel;
  for (const [mat, geo] of batches) {
    for (const [shape, items] of geo) {
      const mesh = new T.InstancedMesh(shape, mat, items.length);
      mesh.castShadow = mesh.receiveShadow = mat === lit && shape !== rock;
      items.forEach(([object, color], i) => {
        object.updateMatrix();
        mesh.setMatrixAt(i, object.matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      S.add(mesh);
      if (shape === flake) gravel = mesh;
    }
  }
  // Fine diagonal rain. Drift with the camera and recycle in the vertex shader.
  const rainData = new Float32Array(640 * 6);
  for (let i = 0; i < rainData.length; i += 6) {
    const x = r() * 24 - 12,
      y = r() * 11,
      z = r() * 22 - 22;
    rainData.set([x, y, z, x + 0.05, y - 0.217, z], i);
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.BufferAttribute(rainData, 3));
  const rain = new T.LineSegments(
    geom,
    new T.LineBasicMaterial({
      color: 0xacc3d4,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  S.add(rain);
  // Anchor the bases, sway only the upper blades. The cards cast no shadow.
  grass.onBeforeCompile = (shader) => {
    shader.uniforms.t = clock;
    shader.vertexShader =
      "uniform float t;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      vec3 transformed=position;
      float wind=sin(t*1.3+instanceMatrix[3].x+instanceMatrix[3].z);
      transformed.x+=.04*(wind+.41*sin(t*3.5+instanceMatrix[3].y))*uv.y;
    `,
      );
  };
  rain.material.onBeforeCompile = (shader) => {
    shader.uniforms.t = clock;
    shader.vertexShader =
      "uniform float t;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      vec3 transformed=position;
      float tip=mod(float(gl_VertexID),2.);
      transformed.y=mod(position.y+tip*.217-t*7.3,11.)-2.-tip*.217;
      transformed.x+=.23*(position.y-transformed.y);
      // Test the same end for both vertices so a masked drop cannot streak
      // across the near plane.
      vec3 wp=(modelMatrix*vec4(transformed+tip*vec3(-.05,.217,0.),1.)).xyz;
      if((wp.y<3.74 && wp.x>5.2 && wp.z< -2.8 && wp.z> -11.8)
      || (wp.y<4.75 && wp.x< -6.1 && wp.z< -3.68 && wp.z> -12.3)
      || wp.y<.217) transformed.z=5.;
    `,
      );
  };
  return (time, cam, low) => {
    // Changing the shadow-casting light count also invalidates cached lit
    // shader variants when adaptive quality disables the renderer's shadows.
    sun.castShadow = R.shadowMap.enabled;
    sky.position.copy(cam.position);
    clock.value = time;
    rain.position.copy(cam.position);
    geom.setDrawRange(0, low ? 480 : 1280);
    // Keep landmarks, lane markings, and shadow-bearing silhouettes unchanged.
    gravel.count = low ? 540 : gravel.instanceMatrix.count;
  };
}
