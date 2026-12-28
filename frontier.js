import * as T from "three";

// Northfell and Cinder Works share the squad's firing line, the size of the
// barricades and a single shadow caster. Static props are instanced per finish.
export function buildFrontier(S, R, index) {
  const winter = index === 3;
  let seed = 7301 + index;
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
  const haze = winter ? 0x7e92ba : 0x984324;
  S.background = new T.Color(haze);
  S.fog = new T.FogExp2(haze, winter ? 0.015 : 0.018);
  const key = new T.DirectionalLight(
    winter ? 0xb7ddff : 0xff973d,
    winter ? 4.35 : 6.4,
  );
  key.position.set(winter ? -11 : 1, 16, -25);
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
  const fill = new T.DirectionalLight(
    winter ? 0xffaf90 : 0x8ab7e5,
    winter ? 1.45 : 1.58,
  );
  fill.position.set(6, 5, 6);
  S.add(
    key,
    fill,
    new T.HemisphereLight(
      winter ? 0xbbccf9 : 0xffe3c5,
      winter ? 0x847bae : 0xc55a31,
      1.45,
    ),
  );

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
  const uniforms = {
    grain: { value: noise },
    clock,
    ice: { value: winter ? 1 : 0 },
  };
  const common = "uniform sampler2D grain; uniform float clock,ice;\n";
  const finish = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  `;
  const sky = new T.Mesh(
    new T.SphereGeometry(119, 28, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 local;
        void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        common +
        `varying vec3 local;
        void main(){
          vec3 r=normalize(local);
          vec2 v=r.xy/max(.001,-r.z);
          vec3 c;
          if(ice>.5){
            float arc=.053+.021*sin(9.*v.x+.177*clock)+.021*cos(17.*v.x-.13*clock)+.068*v.x;
            float f=v.y-arc+.014*sin(5.2*v.x);
            vec2 uv=vec2(v.x-.19*v.y+.02*sin(v.y*10.),.02*v.y+.085);
            float wav=texture2D(grain,uv+clock*.003).r;
            float ribbon=texture2D(grain,uv*vec2(4.,1.)-.002*clock).r;
            vec3 edge=vec3(.18,.162,.464);
            c=mix(edge,vec3(.009,.01,.076),smoothstep(-.02,.14,v.y));
            c+=vec3(.24,.081,.73)*exp(-abs(f-.038)*17.)*(.35+.65*wav);
            c+=vec3(.013,1.61,.993)*smoothstep(-.013,.008,f)*exp(-max(0.,f)*21.)*(.067+wav*.51+ribbon*ribbon*2.);
            c+=vec3(.13,.14,.58)*exp(-abs(f-.076+.023*sin(v.x*11.))*25.)*ribbon;
            c+=vec3(.71,.12,.92)*exp(-abs(f+.013)*43.)*wav;
            float star=texture2D(grain,v*.923).g;
            c+=smoothstep(.89,.989,star)*smoothstep(.04,.15,v.y);
            // Two irregular, snow-capped ridges in silhouette beneath the lights.
            for(int j=0;j<2;j++){
              float i=float(j);
              float x=v.x*1.57+.31*i;
              float h=.057*abs(sin(x*4.8-.32))+.033*abs(cos(x*13.7));
              h+=texture2D(grain,vec2(x*1.9,.59*i)).r*.071;
              h=(h-.054)*(.86-.56*i)-.01*i;
              float snow=smoothstep(.003,.009,v.y-h+.011*texture2D(grain,v*4.).r+.013*texture2D(grain,v*9.).r);
              vec3 peak=mix(vec3(.126,.14,.28),vec3(.24,.3,.48),snow)*(.99-i*.64);
              c=mix(c,peak,1.-smoothstep(h,h+.0015,v.y));
            }
          }else{
            float grime=texture2D(grain,v*.92+.015*clock).r;
            c=mix(vec3(1.,.198,.045),vec3(.027,.013,.043),smoothstep(-.21,.27,v.y+.27*grime));
          }
          gl_FragColor=vec4(c,1.);
          ${finish}
        }`,
    }),
  );
  sky.renderOrder = 6;
  S.add(sky);

  function weathered(floor) {
    const mat = new T.MeshLambertMaterial();
    mat.customProgramCacheKey = () =>
      floor ? "frontierfloor" : "frontieriron";
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader =
        "varying vec3 pt;\n" +
        s.vertexShader.replace(
          "#include <worldpos_vertex>",
          `
        #include <worldpos_vertex>
        pt=(modelMatrix*${floor ? "" : "instanceMatrix*"}vec4(position,1.)).xyz;`,
        );
      s.fragmentShader =
        common +
        "varying vec3 pt;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        vec2 surface=pt.xz;
        vec2 macro=texture2D(grain,surface*.162).rg;
        vec2 micro=texture2D(grain,surface*vec2(.82,1.05)).rg;
        float roughness=.41*micro.g+.59*macro.g;
      ` +
            (floor
              ? `
        vec2 uv=surface;
        float rim=abs(uv.x);
        float q=macro.r+.24*micro.r+.17*roughness;
        float d=dot(vec2(.5),macro);
        float wet=smoothstep(.53,.764,q);
        vec3 eye=normalize(pt-cameraPosition);
        float reflection=exp(-18.*abs(eye.x+.14*(macro.r-.5)+.077*(micro.g-.5)));
        float border=exp(-2.*abs(rim-5.57-.61*(macro.r-.5)));
        if(ice>.5){
          float tyre=abs(abs(rim-2.59)-.89);
          float rut=smoothstep(.081,.18,tyre);
          float tread=rut+(1.-rut)*.31*step(.094,mod(uv.y+.064*step(.1,tyre),.124));
          float trail=smoothstep(.42,.73,q+.083*rut-.31+.103*rim);
          float drift=smoothstep(.565,.784,q+.083*rim-.177);
          diffuseColor.rgb=mix(vec3(.026,.043,.067),vec3(.354,.428,.51),(.23*trail+.77*drift)*(.32+.68*tread));
          diffuseColor.rgb*=.73+.31*roughness;
          totalEmissiveRadiance=(vec3(.14,.34,.38)*reflection+vec3(.49,.185,.044)*border)*wet*.34;
        }else{
          vec2 tile=mod(uv+vec2(.94,.4),vec2(1.88,2.15));
          float seam=min(min(tile.x,1.88-tile.x),min(tile.y,2.15-tile.y));
          float bolt=1.-smoothstep(.015,.044,length(min(tile,vec2(1.88,2.15)-tile)-.096));
          float stripe=step(abs(rim-4.74),.197)*step(.32,mod(uv.y-rim*.66,.67));
          diffuseColor.rgb=mix(vec3(.055,.052,.066),vec3(.63,.268,.052),stripe*smoothstep(.54,.71,q));
          diffuseColor.rgb*=(.33+.67*smoothstep(.009,.02,seam))*(1.+.75*bolt)*(.48+.53*roughness);
          totalEmissiveRadiance=vec3(.97,.119,.016)*(.16+1.26*reflection+.67*border)*(.098+wet*.34)*(.49+.8*d);
        }`
              : `
        vec2 uv=vec2(pt.x+.45*pt.z,pt.y+.143*pt.z);
        vec2 rust=texture2D(grain,uv*vec2(.36,.115)).rg;
        diffuseColor.rgb*=(.4+.66*rust.r+.39*roughness)*(.41+.59*smoothstep(.0,.83,pt.y));
        diffuseColor.rgb*=1.-.63*smoothstep(.765,.87,rust.r+.206*macro.g);
        if(ice<.5)totalEmissiveRadiance+=vec3(.73,.113,.012)*exp(-.187*abs(pt.x))*.15*step(pt.z,-13.);
      `),
        );
    };
    return mat;
  }
  const floor = new T.Mesh(new T.PlaneGeometry(106, 82), weathered(true));
  floor.rotation.x = -pi / 2;
  floor.position.set(0, -0.013, -24);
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
      c.fillStyle = winter ? "#114257" : "#682926";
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
    part(winter ? 0xd0e0ea : 0x928b79, x, 0.805, -7.7, 2.16, 0.039, 0.44);
    part(ink, x, 0.492, -7.47, 2.08, 0.36, 0.05);
    for (let i = -2; i <= 2; i++)
      part(
        winter ? 0xf4b452 : 0xf67931,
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
    halo(winter ? 0x233e57 : 0x652312, x, 1.4, -9.89, 8.3, 4.71);
  }
  if (winter) {
    const snow = 0xc4dae9,
      red = 0xca503d,
      blue = 0x306179;
    // Twigs and snow caps live in one cutout texture. Crossed cards keep
    // their silhouette when the camera crosses between the outside stations.
    const firTexture = paint(256, 512, (c) => {
      c.fillStyle = "#4a3730";
      c.fillRect(122, 36, 12, 476);
      c.lineCap = "round";
      function stroke(x, y, u, v, w, col) {
        c.lineWidth = w;
        c.strokeStyle = col;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(u, v);
        c.stroke();
      }
      for (let j = 0; j < 37; j++) {
        const t = 1 - j / 37,
          y = 9 + 398 * t;
        const reach = 6 + 110 * t ** 0.74;
        for (const k of sides) {
          const end = 128 + k * reach * (0.51 + 0.49 * rand()),
            tip = y + 16 + rand() * 31;
          stroke(128, y, end, tip, 8 + t * 8, "#142734");
          for (let i = 0; i < 22; i++) {
            const f = i / 22,
              x = 128 + (end - 128) * f,
              b = y + (tip - y) * f;
            const length = 6 + 31 * t + rand() * 12;
            stroke(
              x,
              b,
              x + length * k * 0.32,
              b + length * (0.22 + rand()),
              5 + t * 4,
              pick(["#264154", "#152533", "#1b3841"]),
            );
            if (rand() < 0.8)
              stroke(
                x,
                b - 5,
                x + length * k * 0.35,
                b - 12 + rand() * 15,
                6 + t * 5,
                pick(["#7e96b3", "#d7e8f4", "#9dbbcd"]),
              );
          }
        }
      }
    });
    const firMat = new T.MeshBasicMaterial({
      map: firTexture,
      alphaTest: 0.48,
      side: T.DoubleSide,
    });
    function fir(x, z, h) {
      for (const ang of [-0.51, 0.57]) {
        const trunk = part(
          pick([0x607790, 0x6889a2, 0x7896a2]),
          x,
          h * 0.5,
          z,
          h * 0.48,
          h,
          1,
          plane,
          firMat,
        );
        trunk.rotation.y = ang + rand() * 0.32;
      }
      contact(x, z, h * 0.77, h * 0.5);
    }
    for (let i = 0; i < 108; i++) {
      const x = rand() * 66 - 33,
        z = -18 - rand() * 27;
      const h = 2.14 + rand() * (2.17 + Math.min(8, Math.abs(x) * 0.31));
      const projected = x / (12 - z);
      const centre = projected > -0.251 && projected < 0.246;
      fir(x, z, centre ? Math.min(2.77, h) : h);
    }
    // A wall of spruce and rolling drifts hides the far edge of the yard
    // under the steep portrait camera.
    const ridge = new T.IcosahedronGeometry(0.7, 1);
    for (let i = 0; i < 32; i++) {
      const x = (i - 16) * 2.3;
      const crest = 6.86 + 2.181 * Math.cos(x * 0.337) + rand() * 1.26;
      part(
        0x6988a2,
        x,
        -1.4,
        -57 + 0.8 * Math.sin(x),
        11.8,
        crest,
        16.47,
        ridge,
        lit,
        0.12 * Math.sin(0.42 * x),
      );
    }
    for (let i = 0; i < 124; i++) {
      const x = rand() * 45 - 22.5;
      fir(x, -46 - rand() * 4.5, 2.36 + 2.182 * rand());
    }
    for (const s of sides)
      for (let i = 0; i < 16; i++)
        fir(s * (8.65 + rand() * 9), -4 - rand() * 11, 5.6 + rand() * 4.24);
    fir(-7.76, -4.8, 6.85);
    fir(-9.42, -6.76, 8.86);
    fir(-7.29, -8, 4.96);

    // A true concave reflector. All ribs, seams and feed stays share its
    // parabolic surface, including the profile seen from the leftmost flank.
    const centre = V(-7.46, 4.72, -36.72),
      radius = 4.186;
    const axis = V(0.598, 0.32, 0.69).normalize(),
      across = V(axis.z, 0, -axis.x).normalize();
    const up = axis.clone().cross(across);
    const face = (a, r, lift = 0) =>
      centre
        .clone()
        .addScaledVector(across, Math.cos(a) * r)
        .addScaledVector(up, Math.sin(a) * r)
        .addScaledVector(axis, 0.069 * r * r + lift)
        .toArray();
    const coords = [],
      colours = [];
    const panels = 36;
    for (let i = 0; i < panels; i++) {
      const a = (i * tau) / panels,
        b = ((i + 1) * tau) / panels;
      const tone = new T.Color(
        i % 9 === 0 ? 0xb1b8bc : pick([0xd1e4f1, 0xabbfd3, 0xc1d8e6]),
      );
      for (let j = 0; j < 6; j++) {
        const near = (j * radius) / 6,
          far = ((j + 1) * radius) / 6;
        coords.push(...face(a, near), ...face(a, far), ...face(b, far));
        if (j) coords.push(...face(a, near), ...face(b, far), ...face(b, near));
        for (let k = 0; k < (j === 0 ? 3 : 6); k++)
          colours.push(tone.r, tone.g, tone.b);
        if (i % 3 === 0)
          strut(0x506073, face(a, near, 0.011), face(a, far, 0.011), 0.044);
      }
      strut(iron, face(a, radius), face(b, radius), 0.151);
      strut(
        i % 4 < 2 ? red : enamel,
        face(a, radius, 0.078),
        face(b, radius, 0.078),
        0.085,
      );
      strut(0x5a7081, face(a, 3.39, 0.035), face(b, 3.39, 0.035), 0.048);
    }
    const reflector = new T.BufferGeometry();
    reflector.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
    reflector.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
    reflector.computeVertexNormals();
    S.add(
      new T.Mesh(
        reflector,
        new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
      ),
    );
    const feed = face(0, 0, 4.08);
    for (let j = 0; j < 4; j++)
      strut(iron, face((j * pi) / 2, radius * 0.91), feed, 0.099);
    strut(iron, face(0, 0, 3.9), face(0, 0, 4.71), 0.68, 0.68, drum);
    strut(red, face(0, 0, 4.41), face(0, 0, 4.87), 0.52, 0.52, drum);
    strut(0xff4736, face(0, 0, 4.87), face(0, 0, 5.02), 0.24, 0.24, drum, flat);
    halo(0xd63728, ...face(0, 0, 5.15), 2.86);
    const bx = centre.x,
      bz = centre.z;
    part(0x4d576a, bx, 2.26, bz, 2.56, 4.58, 2.57, drum);
    part(iron, bx, 3.93, bz, 4.26, 0.57, 4.67, drum);
    for (const k of sides)
      strut(
        ink,
        [bx + k * 1.2, 3.86, bz],
        face(k === 1 ? 0 : pi, 2, -0.26),
        0.46,
      );
    // Warning masts and guys frame the dish against the lights.
    function mast(x, z, h) {
      const spacing = (y) => 0.098 + 0.78 * (1 - y / h);
      const steps = Math.round(h / 1.15);
      for (const k of sides) {
        for (let j = 0; j < steps; j++) {
          const a = (h * j) / steps,
            b = (h * (j + 1)) / steps;
          strut(
            j % 4 < 2 ? red : enamel,
            [x + k * spacing(a), a, z],
            [x + k * spacing(b), b, z],
            0.127,
          );
          strut(
            iron,
            [x + k * spacing(a), a, z],
            [x - k * spacing(b), b, z],
            0.06,
          );
        }
        strut(ink, [x, h * 0.823, z], [x + k * 3, 0, z + 0.4], 0.028);
        part(iron, x + 0.63 * k, h * 0.69, z, 0.166, 1.284, 0.242);
      }
      part(ink, x, h * 0.69, z, 1.7, 0.126, 0.28);
      part(iron, x, h + 0.51, z, 0.091, 1.22, 0.082);
      light(0xff321e, x, h + 0.986, z, 0.17, 0.24, 0.18);
      halo(0xf53617, x, h + 0.986, z + 0.2, 2.59);
      light(0xff321e, x, h * 0.64, z + 0.1, 0.126, 0.142, 0.16);
      halo(0xb93218, x, h * 0.64, z + 0.31, 2);
    }
    mast(5.92, -31.17, 6.251);
    mast(9.67, -37.04, 7.857);
    mast(-17, -27, 11.47);
    cable([5.92, 5.12, -31.17], [9.67, 6.47, -37.04], 0.556);
    // Guard station. Warm light escapes beneath the snow-loaded roof.
    const x = 9.74,
      z = -8.82;
    part(0x6b7682, x, 1.51, z, 6.14, 3.02, 7.99);
    part(blue, x, 3.43, z, 6.32, 2.75, 8.16);
    part(iron, x, 4.86, z, 7.19, 0.21, 8.69);
    part(snow, x, 5.02, z, 7.42, 0.19, 8.96);
    part(0x243447, x, 2.84, z, 6.54, 0.19, 8.47);
    part(snow, x, 2.963, z, 6.65, 0.086, 8.53);
    for (let j = 0; j < 9; j++) {
      const xx = 6.979 + j * 0.7;
      part(iron, xx, 4.17, -4.735, 0.696, 1.12, 0.09);
      light(
        pick([0xfab770, 0x784627, 0xf6ac5e]),
        xx,
        4.13,
        -4.656,
        0.611,
        0.945,
      );
      if (j % 2 === 0) halo(0xb15e29, xx, 4.113, -4.447, 2.13, 2.82);
      part(iron, xx, 4.393, -4.575, 0.632, 0.046, 0.081);
      part(iron, xx + 0.236, 4.162, -4.531, 0.038, 1.184, 0.078);
    }
    for (let j = 0; j < 11; j++) {
      const zz = -5.121 - j * 0.718;
      part(iron, 6.531, 4.16, zz, 0.14, 1.12, 0.696);
      light(
        pick([0xefa554, 0x804c28, 0xec854c]),
        6.435,
        4.119,
        zz,
        0.044,
        0.91,
        0.638,
      );
      part(ink, 6.378, 4.378, zz, 0.053, 0.051, 0.677);
      part(ink, 6.58, 1.387, zz, 0.091, 2.67, 0.173);
      if (j % 3 === 0)
        strut(iron, [6.521, 2.74, zz], [6.378, 2.24, zz - 0.643], 0.09);
    }
    for (let j = 0; j < 2; j++) {
      const a = 7.754 + j * 3.012;
      part(ink, a, 1.237, -4.739, 1.676, 2.474, 0.267);
      part(blue, a, 1.19, -4.585, 1.443, 2.32, 0.089);
      for (let k = 0; k < 8; k++)
        part(iron, a, 0.228 + k * 0.104, -4.517, 1.281, 0.034, 0.043);
      light(0xfbb862, a, 1.773, -4.491, 0.943, 0.362);
      for (let k = -1; k < 2; k++)
        part(iron, a + 0.317 * k, 1.77, -4.452, 0.037, 0.41, 0.086);
      light(0xffb054, a, 2.457, -4.357, 0.81, 0.084, 0.217);
      halo(0xec8243, a, 2.323, -4.081, 3.87, 2.91);
    }
    sign("NORTHFELL", 8.347, 3.32, -4.564, 3.307, 0.604);
    for (let j = 0; j < 29; j++) {
      const length = 0.09 + rand() ** 2 * 0.577;
      part(
        0xbee3f5,
        6.15 + rand() * 5.618,
        4.96 - length * 0.5,
        -4.411,
        0.036 + rand() * 0.045,
        length,
        0.071,
      );
    }
    // Searchlight scaffold and a directional shaft amid the blowing snow.
    const beamMap = paint(128, 256, (c) => {
      for (let j = 0; j < 256; j++) {
        const length = j / 256;
        const width = 4 + 60 * length;
        const alpha = (1 - length) ** 1.4 * 0.59;
        const g = c.createLinearGradient(64 - width, 0, 64 + width, 0);
        [0, 0.13, 0.33, 0.5, 0.67, 0.87, 1].forEach((t) =>
          g.addColorStop(
            t,
            "rgba(255,255,255," + alpha * Math.sin(t * pi) ** 0.28 + ")",
          ),
        );
        c.fillStyle = g;
        c.fillRect(0, j, 128, 1);
      }
    });
    const shaft = new T.MeshBasicMaterial({
      map: beamMap,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    });
    for (const [xx, zz, high, dir] of [
      [-6.85, -11.12, 3.54, 1],
      [7.91, -15.65, 5.39, -1],
    ]) {
      part(iron, xx, high * 0.5, zz, 0.176, high, 0.195);
      part(iron, xx, high, zz, 1.236, 0.19, 0.74);
      for (const k of sides)
        strut(iron, [xx + k * 0.42, high, zz], [xx, high - 0.65, zz], 0.076);
      for (let i = 0; i < 4; i++)
        light(
          0xc6f1ff,
          xx + ((i % 2) - 0.5) * 0.495,
          high + 0.23 + Math.floor(i / 2) * 0.37,
          zz + 0.26,
          0.427,
          0.299,
          0.242,
        );
      halo(0x89cdff, xx, high + 0.41, zz + 0.48, 4.39);
      const source = [xx, high + 0.41, zz + 0.47],
        end = [xx + dir * 6.02, high + 1.66, zz + 0.46];
      strut(0x91c5fd, end, source, 1.856, 1, plane, shaft);
    }
    // Windswept drifts along the service lane.
    const stone = new T.IcosahedronGeometry(0.62, 1);
    for (let i = 0; i < 73; i++) {
      const xx = pick(sides) * (6.61 + rand() * 1.9),
        zz = 6 - rand() * 21;
      const h = 0.186 + rand() * 0.68;
      part(
        0xb5ccde,
        xx,
        -0.06,
        zz,
        2.191,
        h + 0.1,
        1.73,
        stone,
        lit,
        0.23 * (rand() - 0.5),
      );
    }
    for (let i = -6; i <= 6; i++) {
      const x = i * 2.67;
      part(iron, x, 0.66, -14.48, 0.088, 1.452, 0.088);
      part(red, x, 1.316, -14.48, 0.111, 0.176, 0.111);
    }
    for (let j = 0; j < 2; j++)
      part(0x435166, 0, 0.703 + j * 0.44, -14.48, 32, 0.027, 0.054);
    for (let j = -10; j <= 10; j++) {
      const a = j * 1.54;
      part(
        0x94abc4,
        a + rand() * 0.4,
        -0.298,
        -15.6 + rand(),
        4 + rand(),
        0.82 + rand() ** 2 * 1.05,
        3.6 + rand() * 1.7,
        stone,
        lit,
        rand() * 0.12,
      );
    }
  }
  if (!winter) {
    const rust = 0x783c2c,
      steel = 0x303442,
      brass = 0xb07837,
      denim = 0x356072;
    const orange = 0xff681d;
    const pipe = (c, a, b, w, m = lit) => strut(c, a, b, w, w, drum, m);
    const collar = (x, y, z, d, h = 0.154, c = iron) =>
      part(c, x, y, z, d, h, d, drum);
    function disk(x, y, z, d, length, c, m = lit) {
      part(c, x, y, z, d, length, d, drum, m).rotation.x = pi / 2;
    }
    // Streaks travel with the iron. Different speeds in the crust and hot
    // core keep the falls, the runnels and the furnace doors distinct.
    const lava = new T.ShaderMaterial({
      uniforms,
      vertexShader: `
      varying vec3 wp;
      void main(){
        vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
        wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
      }`,
      fragmentShader:
        common +
        `
      varying vec3 wp;
      void main(){
        vec2 uv=vec2(wp.x*1.8,wp.y*.36-wp.z*.22+clock*.81);
        vec2 a=texture2D(grain,uv).rg;
        vec2 b=texture2D(grain,uv*1.86-clock*.77).rg;
        float t=a.r+.36*b.r+.1*b.g;
        vec3 col=mix(vec3(.96,.046,.0021),vec3(6.,.762,.021),smoothstep(.43,.72,t));
        col+=vec3(5.67,1.77,.29)*smoothstep(.68,.9,t);
        col*=1.-.88*smoothstep(.87,.94,t);
        gl_FragColor=vec4(col*(wp.z> -22.?.36:.83),1.);
        ${finish}
      }`,
    });
    function pour(x, y, z, w, h, d) {
      part(0xffffff, x, y, z, w, h, d, box, lava);
    }
    // A glowing clerestory silhouettes each of the heavy riveted arches.
    for (let i = -6; i <= 6; i++) {
      const x = i * 5.4;
      part(0x31212a, x, 9.38, -39, 5.6, 19, 1);
      for (let k = 0; k < 4; k++) {
        const xx = x - 1.86 + k * 1.244;
        for (let j = 0; j < 7; j++) {
          const y = 1.56 + j * 1.74;
          const tone = pick([
            0x4c3441, 0x825436, 0xb24f28, 0xff8d3e, 0xee672c, 0xe36224,
          ]);
          light(tone, xx, y, -38.415, 1.208, 1.61);
          if (rand() < 0.36)
            part(ink, xx, y - 1.15 + rand(), -38.25, 1.28, 0.113, 0.112);
        }
      }
    }
    function arch(z, span, h, top) {
      for (const k of sides) {
        const x = span * k;
        part(ink, x, h / 2, z, 0.762, h, 1.2);
        for (let a of sides)
          part(steel, x + a * 0.423, h / 2, z, 0.106, h, 1.36);
        part(iron, x, 0.771, z, 1.622, 1.57, 1.931);
        part(rust, x, h - 0.29, z, 1.166, 0.589, 1.65);
        for (let y = 2; y < h - 1; y += 0.491)
          part(brass, x, y, z + 0.613, 0.151, 0.151, 0.065);
      }
      const point = (a, dy, dz = 0) => [
        span * Math.cos(a),
        h + Math.sin(a) * (top - h) + dy,
        z + dz,
      ];
      for (let j = 0; j < 16; j++) {
        const a = (j * pi) / 16,
          b = ((j + 1) * pi) / 16;
        strut(steel, point(a, 0), point(b, 0), 0.369, 0.824);
        strut(ink, point(a, 1), point(b, 1), 0.262, 0.726);
        strut(
          rust,
          point(a, -0.139, 0.429),
          point(b, -0.139, 0.429),
          0.099,
          0.135,
        );
        strut(iron, point(a, j % 2), point(b, 1 - (j % 2)), 0.125, 0.225);
        strut(steel, point(a, 0), point(a, 1), 0.107, 0.166);
        part(brass, ...point(a, 0, 0.447), 0.105, 0.103, 0.088);
      }
    }
    arch(-30.19, 11.62, 3.78, 8.614);
    arch(-14.3, 9.48, 4.71, 8.88);

    // Main furnace at the far end. A toothed rim and bolted flanges stand
    // against the orange bank of windows above the suspended crucible.
    const furnaceZ = -26.81;
    halo(0xff651b, 0, 4.08, -28.4, 31, 15);
    halo(0xb33909, 0, 2.08, -16, 19, 9);
    part(0x51332e, 0, 11.65, furnaceZ, 6.263, 14.19, 6.26, drum);
    part(
      steel,
      0,
      4.45,
      furnaceZ,
      5.49,
      1.29,
      5.49,
      new T.CylinderGeometry(0.59, 0.212, 1, 16),
    );
    for (let j = 0; j < 6; j++) {
      const y = 5.01 + j * 1.329;
      collar(0, y, furnaceZ, 6.84, 0.344, steel);
      collar(0, y + 0.24, furnaceZ, 6.971, 0.119, bronze);
      if (j < 3) collar(0, y + 0.366, furnaceZ, 6.69, 0.102, ink);
      for (let i = 0; i < 31; i++) {
        const a = (tau * i) / 31,
          x = 3.09 * Math.cos(a),
          z = furnaceZ + 3.09 * Math.sin(a);
        part(iron, x, y + 0.207, z, 0.18, 0.294, 0.18);
        if (j === 0) part(iron, x, 8.527, z, 0.194, 6.8, 0.19);
        if (j === 1) part(orange, x, 7.482, z, 0.27, 0.542, 0.25, box, flat);
      }
    }
    for (const k of sides) {
      const a = k * 1.54,
        b = k * 5.23;
      pipe(bronze, [b, 1.26, furnaceZ], [b, 8.45, furnaceZ], 0.724);
      for (let y = 2; y < 8.3; y += 0.93) collar(b, y, furnaceZ, 0.877, 0.133);
      pipe(rust, [b, 8.45, furnaceZ], [k * 4.39, 9.69, furnaceZ], 0.736);
      pipe(rust, [k * 4.39, 9.69, furnaceZ], [a, 9.69, furnaceZ], 0.751);
      part(ink, k * 3.28, 2.006, furnaceZ, 1.26, 4.06, 1.67);
      strut(
        steel,
        [k * 3.32, 3.18, furnaceZ],
        [a, 5.839, furnaceZ],
        0.51,
        0.725,
      );
      light(0xff8e2f, k * 3.16, 1.44, furnaceZ + 0.94, 0.127, 1.9);
      for (let i = 0; i < 3; i++) {
        const x = k * (6.19 + i * 0.943);
        part(rust, x, 4.839, -24.3, 0.441, 9.68, 0.447, drum);
        for (let y = 0; y < 9; y += 1.13) collar(x, y, -24.3, 0.581, 0.1);
      }
    }
    collar(0, 3.892, furnaceZ, 2.663, 0.398, ink);
    collar(0, 3.634, furnaceZ, 2.338, 0.155, ochre);
    pour(0, 2.219, furnaceZ, 1.02, 2.859, 1.12);
    for (const s of sides) pour(s * 0.635, 2.25, furnaceZ, 0.093, 2.837, 0.173);
    halo(0xff8127, 0, 2.294, furnaceZ + 0.703, 5.323, 8.854);
    halo(0xff4517, 0, 1, furnaceZ + 2.54, 12, 3.141);
    part(rust, 0, 0.596, furnaceZ, 4.1, 0.96, 4.11, drum);
    collar(0, 0.958, furnaceZ, 4.52, 0.123);
    collar(0, 1.076, furnaceZ, 4.55, 0.093, ochre);
    pour(0, 1.17, furnaceZ, 2.68, 0.106, 2.7);

    for (const s of sides) {
      // Vent stacks behind the access decks.
      for (let j = 0; j < 5; j++) {
        const x = s * (11.284 + 2.971 * j),
          z = -22.12 - j * 0.88;
        part(rust, x, 7.73, z, 2.914, 15.46, 2.84, drum);
        for (let y = 1; y < 16; y += 1.983) collar(x, y, z, 3.109, 0.227);
        const y = 6.76 + j * 0.23;
        disk(x, y, z + 1.43, 1.57, 0.481, ink);
        disk(x, y, z + 1.73, 1.28, 0.091, 0xf89a4e, flat);
        for (let i = -2; i <= 2; i++)
          part(iron, x + i * 0.26, y, z + 1.832, 0.095, 1.33, 0.072);
        halo(0xd95016, x, y, z + 1.912, 4.69);
      }
      const x = s * 9.481,
        z = -17.89;
      part(ink, x, 4.044, z, 11.218, 0.275, 1.913);
      part(bronze, x, 4.067, z + 0.98, 11.263, 0.128, 0.081);
      rail(x, 4.17, z + 1.03, 11.14, ochre);
      for (let j = 0; j < 4; j++) {
        const a = s * (4.22 + 3.31 * j);
        part(iron, a, 1.977, z, 0.317, 3.988, 0.487);
        strut(steel, [a, 2.36, z], [a + 1.276 * s, 3.996, z], 0.154, 0.21);
        light(0xffbf68, a, 3.71, z + 0.181, 0.512, 0.115);
        halo(0xf26919, a, 3.598, z + 0.387, 2.18, 2.21);
      }
      // Floor grating and a sunken steel channel running parallel to cover.
      const xx = 6.213 * s;
      pour(xx, 0.002, -5.782, 0.467, 0.024, 22.391);
      for (let i = -12; i < 6; i++) {
        part(iron, xx, 0.047, i, 0.648, 0.058, 0.144);
        halo(0xc0390e, xx, 0.137, i, 1.8, 0.485);
        if (i % 3 === 0) {
          part(steel, xx + s * 0.4, 0.465, i, 0.071, 0.931, 0.091);
          part(ochre, xx + s * 0.4, 0.813, i, 0.085, 0.136, 0.116);
        }
      }
      for (let j = 0; j < 2; j++)
        part(brass, xx + s * 0.4, 0.451 + j * 0.48, -4.52, 0.056, 0.077, 21);
      for (let k of sides)
        part(steel, xx + k * 0.251, 0.024, -4.52, 0.087, 0.058, 21.24);
    }
    // Left-hand rolling mill. Ribs, rivets, return pipes and safety collars.
    const bx = -9.214,
      bz = -6.15;
    part(0x593431, bx, 3.463, bz, 4.15, 6.932, 4.15, drum);
    for (let j = 0; j < 4; j++) {
      const y = 0.27 + 1.73 * j;
      collar(bx, y, bz, 4.39, 0.217, steel);
      collar(bx, y + 0.167, bz, 4.41, 0.087, bronze);
      for (let i = 0; i < 17; i++) {
        const a = (tau * i) / 17;
        part(
          brass,
          bx + 2.165 * Math.cos(a),
          y,
          bz + 2.165 * Math.sin(a),
          0.085,
          0.093,
          0.12,
        );
      }
    }
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16;
      const x = bx + 2.04 * Math.cos(a),
        z = bz + 2.04 * Math.sin(a);
      part(iron, x, 3.428, z, 0.142, 6.813, 0.142);
      light(0xff8329, x, 4.733, z, 0.151, 0.762, 0.158);
      halo(0xc44d12, x, 4.72, z + 0.17, 1.56, 2.19);
    }
    const elbow = new T.IcosahedronGeometry(0.53, 1);
    for (let i = 0; i < 3; i++) {
      const x = -7.21 - i * 0.573;
      for (const [y, z] of [
        [1.41, -3.611],
        [0.731, -3.611],
        [0.25, -3.174],
        [2.08, -4.08],
      ])
        part(i === 1 ? brass : denim, x, y, z, 0.408, 0.438, 0.42, elbow);
      pipe(
        i === 1 ? brass : denim,
        [x, 1.423, -3.611],
        [x, 0.719, -3.611],
        0.361,
      );
      pipe(
        i === 1 ? brass : denim,
        [x, 0.731, -3.611],
        [x, 0.251, -3.148],
        0.372,
      );
      pipe(i === 1 ? brass : denim, [x, 0.25, -3.19], [x, 0.25, 3.738], 0.362);
      for (let z = -2.951; z < 3.81; z += 1.19)
        pipe(ink, [x, 0.25, z], [x, 0.25, z + 0.147], 0.443);
      collar(x, 1.311, -3.611, 0.491, 0.149);
      pipe(
        i === 1 ? brass : denim,
        [x, 1.459, -3.611],
        [x, 2.112, -4.087],
        0.395,
      );
      pipe(
        i === 1 ? brass : denim,
        [x, 2.086, -4.077],
        [x, 2.086, -5.864],
        0.394,
      );
    }
    part(ink, bx + 1.231, 3.053, -3.932, 2.267, 0.737, 0.177);
    sign("CAST  05", bx + 1.231, 3.07, -3.821, 2.173, 0.632);
    for (const x of [-8.879, -7.416]) {
      light(orange, x, 3.444, -3.771, 0.395, 0.091, 0.214);
      halo(0xe15616, x, 3.406, -3.671, 2.39, 1.433);
    }
    // Hatch and keeper's bridge on the right. Hot iron visible through grate.
    const hatch = 8.512,
      hatchZ = -4.131;
    part(iron, 10.473, 3.96, -8.484, 7.082, 7.915, 8.16);
    part(0x503b37, 10.437, 2.65, -4.359, 6.97, 5.32, 0.21);
    for (let i = 0; i < 8; i++) {
      const x = 7.053 + i * 0.925;
      part(steel, x, 2.621, hatchZ, 0.14, 5.136, 0.239);
      for (let j = 0; j < 9; j++)
        part(bronze, x, 0.219 + j * 0.617, hatchZ + 0.121, 0.071, 0.071, 0.051);
      part(ink, x + 0.294, 5.12, hatchZ, 0.091, 1.45, 0.11);
      light(
        pick([0x8d463a, 0xe47738, 0xffbc72]),
        x + 0.423,
        5.12,
        hatchZ + 0.021,
        0.796,
        1.113,
      );
    }
    part(ink, 10.436, 4.34, -4.01, 7.749, 0.211, 1.331);
    rail(10.436, 4.444, -3.398, 7.676, brass);
    disk(hatch, 2.162, hatchZ + 0.124, 2.761, 0.548, ink);
    disk(hatch, 2.162, hatchZ + 0.418, 2.489, 0.195, brass);
    disk(hatch, 2.162, hatchZ + 0.506, 2.362, 0.12, iron);
    disk(hatch, 2.162, hatchZ + 0.592, 1.891, 0.109, 0xff8026, flat);
    for (let i = 0; i < 18; i++) {
      const a = (i * tau) / 18;
      part(
        steel,
        hatch + Math.cos(a) * 1.225,
        2.162 + Math.sin(a) * 1.225,
        hatchZ + 0.611,
        0.106,
        0.108,
        0.104,
      );
    }
    for (let i = -3; i <= 3; i++) {
      const x = hatch + i * 0.257;
      const h = Math.sqrt(1.104 - (i * 0.257) ** 2);
      part(ink, x, 2.162, hatchZ + 0.721, 0.097, h * 2, 0.104);
    }
    part(ink, hatch, 2.162, hatchZ + 0.741, 2.184, 0.097, 0.096);
    halo(0xff5513, hatch, 2.162, hatchZ + 0.858, 5.39, 5.237);
    halo(0xf05a1c, hatch, 1.76, hatchZ + 1.073, 3.121, 3.82);
    for (let j = 0; j < 2; j++) {
      const x = 7.213 + j * 0.439;
      const c = j === 0 ? brass : rust;
      pipe(c, [x, 0.259, -2.31], [x, 0.259, 3.313], 0.265);
      pipe(c, [x, 0.252, -2.315], [x, 0.744, -2.66], 0.274);
      pipe(c, [x, 0.741, -2.66], [x, 0.746, -4.66], 0.274);
      for (let z = -2; z < 3.21; z += 0.728)
        pipe(iron, [x, 0.26, z], [x, 0.26, z + 0.112], 0.315);
    }
    for (let i = 0; i < 12; i++) {
      const z = -5.14 - i * 0.694;
      part(ink, 6.879, 2.121, z, 0.161, 4.243, 0.273);
      for (let k = 0; k < 2; k++)
        part(brass, 6.773, 0.728 + k * 0.366, z, 0.098, 0.115, 0.56);
      if (i % 3 === 0) light(orange, 6.812, 3.46, z, 0.131, 0.526, 0.674);
      part(0x542925, 6.959, 5.873, z, 0.333, 2.812, 0.637);
    }
    for (const k of sides) {
      const x = 5.24 * k,
        z = -12.89;
      cable([k * 11.65, 8.4, z], [x, 6.46, z], 1.049);
      part(iron, x, 7.375, z, 0.118, 5.449, 0.094);
      part(steel, x, 4.844, z, 0.692, 0.516, 0.406);
      part(ochre, x, 4.688, z + 0.217, 0.653, 0.169, 0.091);
      strut(ink, [x, 4.63, z], [x, 4.272, z], 0.116);
      strut(ink, [x, 4.29, z], [x + 0.155 * k, 4.16, z], 0.107);
      strut(ink, [x + 0.155 * k, 4.16, z], [x + 0.302 * k, 4.34, z], 0.088);
    }
    for (let i = 0; i < 241; i++) {
      const x = pick(sides) * (5.79 - rand() ** 4 * 5.71),
        z = rand() * 14 - 10;
      part(
        pick([0x191924, 0x352e32, 0x5d4235]),
        x,
        0.009,
        z,
        0.041 + rand() * 0.115,
        0.022,
        0.059,
        box,
        lit,
        rand() * 0.264,
      ).rotation.y = rand() * pi;
    }
  }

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
  // Soft falling powder at the pass, sputtering cinders on the casting floor.
  const cloud = new T.BufferGeometry();
  const coords = new Float32Array((winter ? 830 : 354) * 3);
  for (let i = 0; i < coords.length; i += 3) {
    coords[i] = winter
      ? (rand() - 0.5) * 28
      : pick(sides) * (3.93 + rand() * 5.38);
    coords[i + 1] = rand() * 13;
    coords[i + 2] = rand() * 26 - 20;
    if (!winter && i % 4 === 0) {
      coords[i] = (rand() - 0.5) * 3.72;
      coords[i + 2] = -18 + rand() * 6;
    }
  }
  cloud.setAttribute("position", new T.BufferAttribute(coords, 3));
  const weather = new T.Points(
    cloud,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        common +
        `varying float amount;
      void main(){
        vec3 p=position;
        float angle=p.z*13.73+p.x*4.23;
        float t=clock*(.76+.26*sin(angle)+.24*cos(5.23*angle));
        p.y=mod(p.y+t*mix(2.56,-1.53,ice),13.);
        p.x+=mix(.43,1.29,ice)*sin(angle+t)+.163*cos(angle-t*2.6);
        p.z+=.34*sin(angle-t);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float depth=max(.1,-v.z);
        float brightness=.47+.36*sin(angle+t*2.)+.29*cos(angle+t);
        gl_PointSize=clamp((49.+17.*sin(angle))/depth,1.36,5.34);
        amount=mix(smoothstep(0.,.76,brightness),.246+.56*brightness,ice);
        amount*=smoothstep(2.,6.,depth)*smoothstep(0.,.47,p.y);
      }`,
      fragmentShader:
        common +
        `varying float amount;
      void main(){
        vec2 offset=gl_PointCoord-.5;
        offset.x*=mix(1.42,1.,ice);
        gl_FragColor=vec4(mix(vec3(1.,.51,.127),vec3(.81,.92,1.),ice),amount*(1.-smoothstep(.023,.23,dot(offset,offset))));
      }`,
    }),
  );
  S.add(weather);
  return (t, cam, low) => {
    clock.value = t;
    key.castShadow = R.shadowMap.enabled;
    sky.position.copy(cam.position);
    cloud.setDrawRange(0, Math.floor(coords.length / (low ? 9 : 3)));
  };
}
