import * as T from "three";

// Each site owns its lighting and batches. The live actors and combat
// coordinates stay in the same space when the squad changes locations.
export function buildDistrict(S, R, index) {
  const port = index === 2;
  let seed = 4528 + index;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const V = (...xyz) => new T.Vector3(...xyz);
  const time = { value: 0 };
  const pi = Math.PI;
  const iron = 0x263443,
    coal = 0x131922,
    rust = 0x9c4731,
    brass = 0xbd8942,
    ivory = 0xd5be95;
  const fog = port ? 0xc57c6f : 0x517cab;
  S.background = new T.Color(fog);
  S.fog = new T.FogExp2(fog, port ? 0.016 : 0.019);
  S.add(
    new T.HemisphereLight(
      port ? 0xffe1c9 : 0xb1cfee,
      port ? 0x835349 : 0x6a6273,
      1.59,
    ),
  );
  const key = new T.DirectionalLight(
    port ? 0xffad6a : 0x87d9ff,
    port ? 5.8 : 4.75,
  );
  key.position.set(port ? 9 : -7, 15, -24);
  key.castShadow = R.shadowMap.enabled;
  Object.assign(key.shadow.camera, {
    left: -15,
    right: 15,
    top: 15,
    bottom: -15,
    far: 60,
  });
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.00024;
  key.shadow.normalBias = 0.025;
  const fill = new T.DirectionalLight(
    port ? 0x99cfff : 0xffad72,
    port ? 1.58 : 1.63,
  );
  fill.position.set(port ? -8 : 6, 4, 4);
  S.add(key, fill);

  // One periodic texture drives the cloud deck, chipped paint and wet paving.
  const n = 256,
    cells = Float32Array.from({ length: n * n }, random);
  const noiseData = new Uint8Array(n * n * 4);
  function noise(x, y, m) {
    let i = x | 0,
      j = y | 0,
      u = x - i,
      v = y - j,
      ii = (i + 1) % m,
      jj = (j + 1) % m;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return (
      ((1 - u) * cells[i + j * n] + u * cells[ii + j * n]) * (1 - v) +
      ((1 - u) * cells[i + jj * n] + u * cells[ii + jj * n]) * v
    );
  }
  for (let k = 0; k < cells.length; k++) {
    let t = 0;
    for (let m = 4; m <= n; m *= 2)
      t +=
        noise(((k % n) * m) / n, ((k >> 8) * m) / n, m) * Math.pow(4 / m, 0.66);
    noiseData[k * 4] = Math.min(255, t * 98);
    noiseData[k * 4 + 1] = cells[k] * 255;
    noiseData[k * 4 + 3] = 255;
  }
  const grain = new T.DataTexture(noiseData, n, n, T.RGBAFormat);
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.needsUpdate = true;
  const uniforms = {
    grain: { value: grain },
    time,
    port: { value: port ? 1 : 0 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(119, 24, 12),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec3 ray;
      uniform sampler2D grain;
      uniform float time, port;
      void main(){
        vec3 v=normalize(ray);
        vec2 p=v.xy/max(.01,-v.z);
        vec2 s=p-mix(vec2(-.158,.09),vec2(.088,.067),port);
        float d=length(s);
        vec2 uv=vec2(p.x*.645+time*.0013,p.y*2.24+.39);
        float density=texture2D(grain,uv).r+.29*texture2D(grain,uv*3.34).r;
        float cloud=smoothstep(.51,.814,density+.21*p.y);
        vec3 edge=mix(vec3(.042,.129,.208),vec3(1.08,.145,.039),port);
        vec3 top=mix(vec3(.001,.006,.039),vec3(.095,.025,.088),port);
        vec3 sky=mix(edge,top,smoothstep(-.027,.212,p.y));
        sky=mix(sky,top,cloud*.92);
        float star=texture2D(grain,p*1.72).g;
        sky+=step(.951,star)*(1.-port)*(1.-cloud)*.46;
        vec3 light=mix(vec3(.08,.36,.7),vec3(1.94,.33,.066),port);
        sky+=light*exp(-8.*d)*(.24+1.7*(1.-cloud));
        sky+=light*.51*exp(-5.3*d)*abs(.4-density);
        float disc=1.-smoothstep(.024,.025,d);
        sky+=mix(vec3(.8,1.5,2.3),vec3(7.,2.9,.65),port)*disc*(1.5-.69*density);
        sky+=light*2.*exp(-39.*d);
        sky=mix(mix(vec3(.105,.205,.28),vec3(1.,.29,.107),port),sky,smoothstep(-.05,.044,p.y));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.renderOrder = 8;
  S.add(sky);
  const floor = new T.MeshLambertMaterial();
  floor.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader =
      "varying vec3 wp;\n" +
      s.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      "varying vec3 wp; uniform sampler2D grain; uniform float time,port;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
      vec2 p=wp.xz;
      vec2 a=texture2D(grain,p*vec2(.14,.27)).rg;
      vec2 b=texture2D(grain,p*vec2(.53,1.07)).rg;
      float wet=smoothstep(.45,.59,a.r+b.r*.26-.083);
      float grit=a.g*.4+b.g*.6;
      float stripe=1.-smoothstep(.043,.063,abs(abs(p.x)-5.72));
      stripe+=port*(1.-smoothstep(.063,.084,abs(abs(p.x)-2.11)))*step(.62,mod(p.y,1.5));
      float seam=max(step(2.07,mod(p.x+1.04,2.095)),step(2.07,mod(p.y,2.095)));
      vec3 tar=mix(vec3(.021,.032,.048),vec3(.056,.063,.067),port);
      vec3 eye=normalize(wp-cameraPosition);
      float dx=eye.x-mix(-.158,.088,port)+.34*(b.r-.5)+.12*(a.g-.5);
      vec3 beam=mix(vec3(.07,.32,.58),vec3(1.38,.294,.076),port);
      float spec=exp(-14.*abs(dx));
      float side=exp(-1.4*abs(abs(p.x)-6.21+1.6*(b.r-.46)));
      vec3 sheen=vec3(.097,.194,.29)+beam*(2.1*spec)+vec3(1.69,.54,.12)*side;
      if(port>.5 && p.y< -12.2){
        float waves=texture2D(grain,p*vec2(.181,.73)+time*.049).r;
        diffuseColor.rgb=vec3(.038,.071,.086);
        totalEmissiveRadiance=beam*(.23+spec*1.56)*(.26+.66*waves)*smoothstep(.34,.66,waves+.12*grit);
      }else{
        diffuseColor.rgb=mix(tar,vec3(.74,.44,.123),stripe*smoothstep(.6,.81,b.r+.41*grit));
        diffuseColor.rgb*=.25+grit*.66+.58*b.r-.32*seam;
        totalEmissiveRadiance=sheen*(.025+.192*wet)*pow(1.+eye.y,2.)*(.53+.6*grit);
      }
    `,
      );
  };
  const ground = new T.Mesh(new T.PlaneGeometry(110, 100), floor);
  ground.position.set(0, -0.012, -20);
  ground.rotation.x = -pi / 2;
  ground.receiveShadow = true;
  S.add(ground);

  const box = new T.BoxGeometry(),
    round = new T.CylinderGeometry(0.5, 0.5, 1, 16),
    plate = new T.PlaneGeometry();
  const lit = new T.MeshLambertMaterial(),
    unlit = new T.MeshBasicMaterial();
  lit.onBeforeCompile = (s) => {
    s.uniforms.grain = uniforms.grain;
    s.vertexShader =
      "varying vec3 surface;\n" +
      s.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nsurface=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      "varying vec3 surface;uniform sampler2D grain;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 uv=vec2(surface.x+.69*surface.z,surface.y+.108*surface.z);
      vec2 a=texture2D(grain,uv*vec2(.61,.24)).rg;
      vec2 b=texture2D(grain,uv*1.53).rg;
      diffuseColor.rgb*=(.41+.75*a.r+.31*b.g+.13*b.r)*(.34+.66*smoothstep(0.,.81,surface.y));
      diffuseColor.rgb*=1.-.67*smoothstep(.78,.86,b.r+a.r*.296);
    `,
      );
  };
  function texture(w, h, paint) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    paint(cv.getContext("2d"));
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  const fade = texture(128, 128, (c) => {
    const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    [1, 0.54, 0.24, 0.099, 0.036, 0].forEach((alpha, i) =>
      gradient.addColorStop(i / 5, "rgba(255,255,255," + alpha + ")"),
    );
    c.fillStyle = gradient;
    c.fillRect(0, 0, 128, 128);
  });
  const glow = new T.MeshBasicMaterial({
    map: fade,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  });
  const shadow = new T.MeshBasicMaterial({
    map: fade,
    transparent: true,
    depthWrite: false,
  });
  const batches = new Map();
  function add(c, x, y, z, w, h, d, g = box, roll = 0, m = lit, yaw = 0) {
    if (!batches.has(m)) batches.set(m, new Map());
    const batch = batches.get(m);
    if (!batch.has(g)) batch.set(g, []);
    const o = new T.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.set(0, yaw, roll, "YXZ");
    batch.get(g).push([o, c]);
    return o;
  }
  const halo = (x, y, z, w, h, c) => add(c, x, y, z, w, h, 1, plate, 0, glow);
  const shade = (x, z, w, d) =>
    (add(0x03080d, x, 0.001, z, w, d, 1, plate, 0, shadow).rotation.x =
      -pi / 2);
  const light = (x, y, z, w, h, c = 0xffdc96) =>
    add(c, x, y, z, w, h, 0.04, box, 0, unlit);
  function beam(c, a, b, w, d = w) {
    const u = V(...a),
      v = V(...b),
      mid = u.clone().lerp(v, 0.5);
    const o = add(c, mid.x, mid.y, mid.z, w, u.distanceTo(v), d);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), v.sub(u).normalize());
  }
  function wire(a, b, dip = 1) {
    const start = V(...a),
      end = V(...b);
    let p = a;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10,
        q = start.clone().lerp(end, t);
      q.y -= 4 * dip * t * (1 - t);
      beam(coal, p, q.toArray(), 0.026);
      p = q.toArray();
    }
  }
  function sign(word, x, y, z, w, h, bg, fg) {
    const map = texture(512, 128, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 512, 128);
      c.strokeStyle = c.fillStyle = fg;
      c.lineWidth = 4;
      c.strokeRect(6, 6, 500, 116);
      c.font = "900 88px sans-serif";
      c.textAlign = "center";
      c.fillText(word, 256, 95, 464);
      for (let i = 0; i < 1800; i++) {
        c.fillStyle = random() > 0.4 ? "#3630273d" : "#26262873";
        c.fillRect(random() * 512, random() * 128, 8 * random(), 2 * random());
      }
    });
    add(0xffffff, x, y, z, w, h, 1, plate, 0, new T.MeshBasicMaterial({ map }));
  }
  function lamp(x, y, z, c = 0xffbd74) {
    add(coal, x, y + 0.135, z, 0.47, 0.17, 0.45);
    light(x, y, z, 0.32, 0.16);
    halo(x, y, z + 0.223, 3.19, 2.74, c);
    halo(x, y - 0.85, z + 0.172, 1.89, 2.84, 0x97501f);
    shade(x, z, 3, 4);
  }
  // Rail and quay defences share the hit-zone height of the forecourt.
  for (const x of [-5.1, -1.7, 1.7, 5.1]) {
    shade(x, -7.56, 5, 2.26);
    add(0x717470, x, 0.46, -7.7, 2.18, 0.69, 0.43);
    add(0x454e51, x, 0.16, -7.7, 2.18, 0.23, 0.68);
    add(0x999991, x, 0.805, -7.7, 2.13, 0.03, 0.4);
    add(coal, x, 0.492, -7.47, 2.08, 0.36, 0.05);
    for (let i = -2; i <= 2; i++)
      add(
        port ? 0xf2854c : 0xe4a142,
        x + i * 0.39,
        0.49,
        -7.433,
        0.206,
        0.369,
        0.02,
        box,
        -0.49,
      );
    for (const k of [-1, 1])
      add(iron, x + 0.79 * k, 0.075, -7.7, 0.38, 0.15, 0.64);
    for (let j = 0; j < 26; j++)
      add(
        pick([0x353939, 0x686656]),
        x + random() * 2 - 0.99,
        0.29 + random() * 0.43,
        -7.412,
        0.018 + random() * 0.043,
        0.009 + random() * 0.024,
        0.015,
      );
    halo(x, 1.2, -9.47, 8.8, 5, port ? 0x533434 : 0x30435d);
  }
  function crate(x, z, size = 1, h = 0) {
    const y = h + size * 0.5;
    add(0x725034, x, y, z, size, size, size);
    for (const k of [-1, 1]) {
      add(0xa57c50, x + k * 0.46 * size, y, z, 0.106, size, size + 0.11);
      add(0xa57c50, x, y + k * 0.45 * size, z, size, 0.108, size + 0.095);
    }
    add(0x946b42, x, y, z + size * 0.523, size * 1.14, 0.12, 0.061, box, 0.785);
    shade(x, z, 3 * size, 2 * size);
  }
  function barrel(x, z, c) {
    add(c, x, 0.47, z, 0.684, 0.95, 0.684, round);
    for (const y of [0.051, 0.3, 0.65, 0.93])
      add(iron, x, y, z, 0.715, 0.056, 0.715, round);
    add(ivory, x, 0.51, z, 0.69, 0.13, 0.69, round);
    shade(x, z, 1.61, 1.48);
  }
  if (!port) {
    halo(-5.76, 2.99, -23, 14.76, 6.13, 0x284971);
    halo(2.65, 2.14, -17, 11.36, 5.87, 0x21436a);
    // Bank of terraced workshops and twin coal stacks.
    for (let x = -56; x < 57; x += 5.2) {
      const h = 2.96 + random() * (x < 0 && x > -13 ? 1.08 : 3.084);
      const z = -34 - random() * 17;
      add(0x142230, x, h * 0.5, z, 6.4, h, 7);
      add(iron, x, h, z, 6.48, 0.28, 7.72);
      add(0x182132, x, h + 0.394, z, 6.872, 0.172, 9.009, box, 0.169);
      for (let j = 0; j < 7; j++) {
        const a = x - 2.718 + j * 0.905;
        add(0x142230, a, h - 0.247 + j * 0.071, z, 0.932, 0.793 + j * 0.14, 7);
      }
      for (let j = -2; j <= 2; j++) {
        add(0x0d1c21, x + j * 0.91, h - 1.668, z + 3.551, 0.712, 2.713, 0.08);
        if (random() > 0.43) {
          for (let b = 0; b < 3; b++)
            light(
              x + j * 0.91,
              h - 0.76 - b * 0.482,
              z + 3.619,
              0.627,
              0.371,
              pick([0xec9248, 0x93521f, 0xcc6e32]),
            );
        }
      }
      if (random() < 0.64) add(coal, x, h + 0.48, z, 0.74, 1.57, 0.87);
    }
    for (const [x, z, h] of [
      [5, -38, 11.52],
      [8, -42, 14],
      [-21, -41, 13],
      [24, -40, 18],
    ]) {
      add(iron, x, h * 0.5, z, 1.38, h, 1.38, round);
      add(coal, x, h - 0.57, z, 1.53, 0.31, 1.53, round);
      add(coal, x, h, z, 1.6, 0.23, 1.6, round);
      light(x, h + 0.14, z, 0.14, 0.23, 0xff4223);
      halo(x, h + 0.18, z + 0.2, 2.21, 2.4, 0x882608);
      for (let y = 6; y < h - 1; y += 1.05)
        add(0x151925, x, y, z, 1.51, 0.09, 1.51, round);
    }
    // Open lattice truss above the far tracks. Keep a window for the moon.
    for (let x = -24; x <= 24; x += 8) {
      add(iron, x, 2.74, -25, 0.31, 5.47, 0.42);
      for (const k of [-1, 1])
        beam(iron, [x, 3.73, -25], [x + k * 1.68, 5.49, -25], 0.194);
      add(coal, x, 5.001, -25, 1.04, 0.84, 0.73);
      light(x, 4.991, -24.61, 0.64, 0.12, 0xffbc78);
      halo(x, 4.991, -24.42, 3.4, 2, 0x883c0f);
    }
    for (let j = 0; j < 2; j++) {
      const y = 4.694 + j * 0.896;
      add(coal, 0, y, -25, 48, 0.19, 0.42);
      for (let x = -24; x < 24; x += 2.21) {
        const x0 = x + j * 1.105;
        beam(iron, [x0, y, -25], [x0 + 1.105, 5.59 - j * 0.896, -25], 0.108);
      }
    }
    // Standard gauge lines with flush rail tops through the combat lane.
    for (const x of [-7.95, 0]) {
      for (let z = -29; z <= 10; z += 0.68) {
        add(0x3c3530, x, -0.018, z, 2.22, 0.037, 0.193);
        for (let k of [-1, 1])
          add(0x58504b, x + k * 0.846, 0.017, z, 0.114, 0.042, 0.138);
      }
      for (let k of [-1, 1]) {
        add(coal, x + k * 0.752, 0.009, -9, 0.134, 0.042, 43);
        add(0x7f8389, x + k * 0.752, 0.035, -9, 0.062, 0.014, 43);
      }
    }
    // Emerald locomotive. The smokebox clock, brass pipes and buffers
    // are separate silhouettes so the engine also holds up in the scope.
    const green = 0x1e6153,
      x = -7.95,
      z = -3.008;
    function disc(c, x, y, z, w, d, m = lit) {
      const o = add(c, x, y, z, w, d, w, round, 0, m);
      o.rotation.x = pi * 0.5;
    }
    shade(x, -5.94, 5.54, 14);
    add(coal, x, 0.68, z - 4.22, 2.3, 0.75, 8.43);
    add(green, x, 1.27, z - 4.34, 3.18, 0.43, 8.71);
    add(0xb23222, x, 1.1, z + 0.066, 3.14, 0.417, 0.38);
    for (let k of [-1, 1]) {
      disc(coal, x + k * 1.11, 1.11, z + 0.34, 0.388, 0.36);
      disc(iron, x + k * 1.11, 1.11, z + 0.55, 0.48, 0.11);
      for (let i = 0; i < 5; i++) {
        const zh = z - 0.637 - 1.314 * i;
        add(iron, x + 1.08 * k, 0.61, zh, 1.19, 0.33, 1.19, round).rotation.z =
          pi * 0.5;
        add(
          coal,
          x + 1.262 * k,
          0.61,
          zh,
          1.046,
          0.08,
          1.046,
          round,
        ).rotation.z = pi * 0.5;
        for (let a = 0; a < 5; a++)
          add(
            0x61312b,
            x + 1.318 * k,
            0.61,
            zh,
            0.054,
            1.04,
            0.057,
          ).rotation.x = (pi * a) / 5;
      }
      add(0xbc6e48, x + 1.36 * k, 0.53, z - 3.273, 0.157, 0.119, 5.68);
      for (let j = 0; j < 8; j++)
        add(coal, x + 1.43 * k, 1.728, z - 0.75 * j, 0.034, 0.48, 0.034);
      add(brass, x + 1.43 * k, 1.97, z - 2.68, 0.044, 0.054, 5.47);
      lamp(x + k * 1.3, 1.643, z + 0.192);
    }
    disc(green, x, 2.463, z - 3.49, 2.19, 6.62);
    for (let i = 0; i < 5; i++)
      disc(brass, x, 2.463, z - 1.47 - i * 1.17, 2.24, 0.098);
    disc(coal, x, 2.463, z - 0.62, 2.234, 1.28);
    disc(brass, x, 2.463, z + 0.048, 2.044, 0.076);
    disc(0x1c2931, x, 2.463, z + 0.127, 1.948, 0.121);
    for (let a = 0; a < 12; a++) {
      const t = (pi * a) / 6;
      disc(
        0x807361,
        x + 0.86 * Math.sin(t),
        2.463 + 0.86 * Math.cos(t),
        z + 0.212,
        0.111,
        0.067,
      );
    }
    disc(brass, x, 2.39, z + 0.246, 0.34, 0.177);
    add(iron, x, 2.39, z + 0.299, 0.09, 1.18, 0.069, box, -0.59);
    add(iron, x, 2.39, z + 0.314, 1.18, 0.09, 0.069, box, -0.59);
    sign("A  718", x, 2.917, z + 0.345, 0.862, 0.254, "#161f25", "#eec27b");
    for (let i = 0; i < 2; i++) {
      const zc = z - 0.59 - 2.31 * i;
      add(i ? brass : coal, x, 3.8 - i * 0.24, zc, 0.64, 1.038, 0.64, round);
      add(
        i ? green : iron,
        x,
        4.185 - i * 0.48,
        zc,
        0.803,
        0.178,
        0.803,
        round,
      );
      add(coal, x, 3.577, zc, 0.82, 0.139, 0.82, round);
    }
    add(green, x, 2.651, z - 7.131, 3.187, 2.823, 2.821);
    add(iron, x, 4.135, z - 7.131, 3.402, 0.182, 3.075);
    for (let j = 0; j < 3; j++)
      add(
        0x30271d,
        x + 1.358,
        j * 0.577 + 0.36,
        z - 0.216,
        0.476,
        0.105,
        0.436,
      );
    for (const k of [-1, 1]) {
      add(iron, x + k * 1.116, 3.381, z - 5.637, 0.062, 0.938, 0.069);
      add(iron, x + k * 1.116, 3.381, z - 5.637, 0.79, 0.062, 0.069);
    }
    for (let k of [-1, 1]) {
      light(x + k * 1.116, 3.385, z - 5.688, 0.667, 0.884, 0xfdb657);
      halo(x + k * 1.116, 3.369, z - 5.491, 2.667, 2.24, 0xff812a);
    }
    // Timber signal box over a brick loading dock.
    const ox = 10.65;
    // Sidings continue behind the foreground locomotive.
    for (let i = 0; i < 3; i++) {
      const zt = -15.79 - i * 8.16;
      add(coal, x, 0.62, zt, 2.69, 0.785, 7.388);
      add(0x35524f, x, 1.695, zt, 3.009, 1.741, 7.224);
      for (let j = 0; j < 9; j++)
        add(iron, x + 1.515, 1.69, zt - 3.46 + j * 0.861, 0.084, 1.75, 0.071);
      add(iron, x, 2.578, zt, 3.157, 0.144, 7.294);
    }
    add(0x673d36, ox, 1.465, -7.433, 7.88, 2.947, 7.722);
    for (let i = 0; i < 108; i++) {
      add(
        pick([0x58302b, 0x804f47, 0x4d3937]),
        ox + (random() - 0.5) * 7.47,
        0.136 + Math.floor(random() * 13) * 0.201,
        -3.556,
        0.396,
        0.155,
        0.051,
      );
    }
    add(0x396050, ox, 4.1, -7.433, 8, 2.5, 7.855);
    for (let i = 0; i < 3; i++) {
      add(0x102032, 8.316 + i * 2.471, 1.306, -3.47, 1.46, 2.305, 0.173);
      add(iron, 8.316 + i * 2.471, 1.169, -3.317, 1.118, 2.123, 0.151);
    }
    for (let i = 0; i < 10; i++) {
      const xx = 7.24 + i * 0.765;
      light(
        xx,
        4.544,
        -3.466,
        0.672,
        1.168,
        pick([0xf5be7b, 0xffb665, 0x4e423e, 0xef9134]),
      );
      if (i % 3 === 0) halo(xx, 4.416, -3.332, 3.58, 3.89, 0xb06227);
      add(coal, xx - 0.262, 4.546, -3.401, 0.034, 1.27, 0.061);
      add(0x4a2e29, xx, 4.024, -3.372, 0.58, random() * 0.61, 0.063);
    }
    add(iron, ox, 4.856, -3.367, 7.932, 0.049, 0.116);
    for (let j = 0; j < 2; j++) {
      const y = 2.899 + 2.46 * j;
      add(coal, ox, y, -7.23, 8.99, 0.26, 8.652);
      add(0xb49b65, ox, y - 0.131, -7.23, 9.068, 0.066, 8.68);
    }
    add(iron, ox, 5.93, -7.221, 8.629, 1.18, 4.271).rotation.x = 0.248;
    for (let i = 0; i < 9; i++) {
      const z = -3.919 - i * 0.788;
      add(coal, 6.634, 4.54, z, 0.142, 1.277, 0.746);
      add(
        pick([0xba6d39, 0xffb459, 0x451f14]),
        6.537,
        4.524,
        z,
        0.052,
        1.11,
        0.53,
        box,
        0,
        unlit,
      );
      add(iron, 6.438, 4.923, z, 0.078, 0.069, 0.788);
      add(iron, 6.438, 4.511, z - 0.368, 0.144, 1.144, 0.129);
      add(iron, 6.438, 1.394, z - 0.369, 0.451, 2.851, 0.201);
      add(0x221821, 6.629, 1.447, z, 0.216, 2.15, 0.616);
      for (let k = 0; k < 3; k++)
        add(0x4a4a3f, 6.485, 0.727 + k * 0.661, z, 0.138, 0.054, 0.729);
      if (i % 2 === 0)
        beam(iron, [6.55, 2.93, z], [6.55, 2.25, z - 0.867], 0.108);
    }
    sign("ASHFORD", 8.29, 3.472, -3.382, 3.111, 0.681, "#1b342f", "#efd994");
    lamp(7.289, 2.548, -3.046);
    lamp(9.978, 2.548, -3.046);
    for (const xx of [-9.75, 8.164]) {
      add(iron, xx, 4.37, -15, 0.177, 8.74, 0.238);
      add(coal, xx, 8.024, -15, 2.4, 0.172, 0.271);
      for (let k of [-1, 1])
        add(iron, xx + k * 0.964, 8.233, -15, 0.131, 0.297, 0.127);
    }
    for (let k of [-1, 1])
      wire(
        [-9.75 + k * 0.963, 8.39, -15],
        [8.164 + k * 0.963, 8.39, -15],
        0.89 + k * 0.104,
      );
    // Track signal with protective hoods and a maintenance ladder.
    add(iron, 5.514, 2.798, -12.144, 0.135, 5.612, 0.144);
    add(iron, 5.05, 2.174, -12.144, 0.067, 4.36, 0.067);
    for (let i = 0; i < 14; i++)
      add(iron, 5.267, 0.24 + i * 0.302, -12.144, 0.452, 0.03, 0.06);
    add(coal, 5.446, 5.129, -12.05, 1.028, 1.834, 0.316);
    for (let i = 0; i < 2; i++) {
      const y = 5.49 - i * 0.79;
      disc(0x374352, 5.437, y, -11.872, 0.721, 0.32);
      disc(i ? 0x172321 : 0xff3114, 5.437, y, -11.628, 0.542, 0.19, unlit);
      add(iron, 5.437, y + 0.333, -11.647, 0.739, 0.11, 0.64);
    }
    halo(5.437, 5.49, -11.48, 2.811, 2.627, 0xff3421);
    barrel(6.59, -2.147, rust);
    barrel(7.42, -2.191, 0x375345);
    crate(8.332, -2.513, 1.31);
  } else {
    // Morning tide. The far shore and shipping silhouettes sit behind
    // a strip of animated water, visible just above the barricades.
    const brown = 0x703732,
      sea = 0x1b4b53,
      gold = 0xc9853f;
    // Headland receding through haze, leaving a notch for the sun.
    const ridge = new T.DodecahedronGeometry(1);
    for (let i = -16; i < 17; i++) {
      let x = i * 4.7;
      const h = (0.88 + Math.abs(i - 1) * 0.399) * (1.34 + 0.93 * random());
      add(0x333545, x, -0.81, -68, 8, h, 7, ridge, random() * 0.42);
    }
    halo(4, 1.24, -39, 44, 9, 0x603015);
    for (let x = -74; x <= 74; x += 3.9) {
      const y = 1.16 + random() * (3.55 + 0.082 * Math.abs(x));
      const z = -54 - random() * 14;
      if (x > -3 && x < 12) continue;
      add(0x273640, x, y * 0.5, z, 6, y, 5);
      add(0x192123, x, y + 0.12, z, 6.371, 0.25, 5.31);
      add(0x192123, x - 2.974, y + 0.224, z, 0.179, 0.12, 5.48);
      if (y > 2) {
        for (let k = -2; k <= 2; k++) {
          add(0x142330, x + k, y - 0.931, z + 2.501, 0.737, 1.337, 0.138);
          if (random() > 0.7)
            light(x + k, y - 0.931, z + 2.611, 0.532, 1.14, 0xea823a);
        }
      }
      if (random() > 0.59) add(iron, x, y + 0.75, z, 0.41, 2.48, 0.46);
    }
    function crane(x, z, h, dir, paint) {
      const r = h / 7.6;
      const arm = 9.24 * r,
        dx = dir * r,
        top = h + 2.58 * r;
      for (let j of [-1, 1]) {
        const p = x + j * 2.87 * r;
        add(iron, p, 0.54 * r, z, 1.17 * r, 1.11 * r, 2.5 * r);
        beam(paint, [p, 0, z], [x + j * 1.15 * r, h, z], 0.53 * r, 1.53 * r);
        beam(
          iron,
          [p - dir * 0.12 * r, 1 * r, z + 1.13 * r],
          [x + j * 1.15 * r, h, z + 0.86 * r],
          0.14 * r,
        );
        beam(
          paint,
          [p, 1.06 * r, z],
          [x - j * 1.17 * r, h, z],
          0.135 * r,
          0.15 * r,
        );
        beam(iron, [x + 2 * r * j, h, z], [x, top, z], 0.156 * r);
        beam(
          coal,
          [x, top, z],
          [x + (j > 0 ? arm * dir : -3.35 * dx), h + 0.65 * r, z],
          0.057 * r,
        );
      }
      add(iron, x, h - 0.97 * r, z, 5.14 * r, 0.422 * r, 2.212 * r);
      add(paint, x, h - 0.53 * r, z, 4.31 * r, 0.41 * r, 2.112 * r);
      add(paint, x - 2.84 * dx, h - 0.49 * r, z, 2 * r, 1.39 * r, 1.19 * r);
      add(coal, x - 3.01 * dx, h - 0.86 * r, z, 0.51 * r, 1.92 * r, 1.47 * r);
      for (let j of [0, 1]) {
        add(
          paint,
          x + 2.915 * dx,
          h + j * 0.83 * r,
          z,
          12.66 * r,
          0.18 * r,
          0.55 * r,
        );
        for (let i = -3; i < 9; i += 2)
          beam(
            paint,
            [x + (i + j) * dx, h + j * 0.83 * r, z],
            [x + (i + j + 1) * dx, h + (1 - j) * 0.83 * r, z],
            0.137 * r,
          );
      }
      add(
        iron,
        x + 1.48 * dx,
        h - 1.257 * r,
        z + 1.61 * r,
        1.67 * r,
        1.62 * r,
        1.75 * r,
      );
      for (const j of [-1, 1])
        light(
          x + (1.48 + j * 0.359) * dx,
          h - 0.987 * r,
          z + 2.526 * r,
          0.61 * r,
          0.79 * r,
          0xffc176,
        );
      halo(x + 1.48 * dx, h - 1.19 * r, z + 2.79 * r, 4 * r, 2.6 * r, 0x824016);
      light(x, top, z, 0.2 * r, 0.25 * r, 0xff311a);
      halo(x, top, z + 0.16 * r, 2.6 * r, 2.6 * r, 0xdb2113);
      const hook = x + arm * dir;
      for (const j of [-1, 1])
        beam(
          coal,
          [hook + j * 0.18 * r, h + 0.812 * r, z],
          [hook + j * 0.062 * r, h - 1.72 * r, z],
          0.041 * r,
        );
      add(coal, hook, h - 1.91 * r, z, 0.242 * r, 0.53 * r, 0.33 * r);
      add(paint, hook, h - 2.03 * r, z, 0.32 * r, 0.13 * r, 0.38 * r);
      beam(
        iron,
        [hook, h - 2.16 * r, z],
        [hook + 0.18 * r, h - 2.37 * r, z],
        0.071 * r,
      );
      beam(
        iron,
        [hook + 0.18 * r, h - 2.37 * r, z],
        [hook + 0.29 * r, h - 2.16 * r, z],
        0.071 * r,
      );
    }
    crane(-24, -47, 9.629, 1, iron);
    crane(33, -43, 8.79, -1, brown);
    crane(13.1, -20.45, 6.36, -1, gold);
    // A cargo steamer with a fo'c'sle, flags and stays leading to the bow.
    const z = -30.131;
    add(coal, -9, 0.92, z, 18.57, 1.87, 4.13);
    add(rust, -9, 0.294, z + 0.021, 18.75, 0.59, 4.176);
    add(iron, -8.82, 2.056, z, 19, 0.469, 4.15);
    add(iron, 0.316, 2.03, z, 1.325, 1.21, 4.1, box, -0.65);
    add(ivory, -8.6, 2.318, z + 0.02, 18.19, 0.105, 4.21);
    add(0xaba899, -9.75, 3.276, z, 4.57, 2.03, 3.444);
    add(iron, -9.75, 4.36, z, 5.24, 0.277, 3.87);
    add(rust, -9.75, 4.97, z, 1.35, 1.348, 1.39, round);
    add(iron, -9.75, 5.57, z, 1.409, 0.55, 1.444, round);
    add(iron, -9.75, 3.792, z + 1.794, 4.54, 0.631, 0.168);
    for (let i = 0; i < 6; i++)
      light(
        -11.58 + i * 0.732,
        3.82,
        z + 1.91,
        0.589,
        0.439,
        i % 2 ? 0xf0a446 : 0xb55323,
      );
    for (let i = 0; i < 12; i++) {
      add(iron, -15 + i * 1.29, 1.43, z + 2.114, 0.3, 0.29, 0.052);
      if (i % 3 === 0)
        light(-15 + i * 1.29, 1.43, z + 2.185, 0.185, 0.185, 0xffb653);
    }
    for (let i = 0; i < 11; i++)
      add(iron, -15 + i * 1.482, 2.537, z + 2.114, 0.047, 0.529, 0.06);
    add(iron, -7.58, 2.78, z + 2.114, 14.918, 0.066, 0.069);
    halo(-4, 0.123, -27, 16, 0.594, 0x985629);
    for (let i = 0; i < 5; i++) {
      add(iron, -6.108 + i * 1.28, 2.787, z, 1.189, 1.03, 3.977);
      add(0x39535e, -6.108 + i * 1.28, 3.337, z, 1.19, 0.09, 3.91);
    }
    add(coal, -4.01, 4.89, z, 0.157, 5.1, 0.217);
    add(coal, -4.01, 6.73, z, 2.68, 0.106, 0.14);
    add(rust, -3.377, 7.173, z, 1.22, 0.504, 0.067, box, -0.15);
    wire([-9.84, 5.64, z], [-4.01, 7.36, z], 0.49);
    wire([-4.01, 7.36, z], [0.68, 2.42, z], 0.15);
    // Quay wall, low waterline bollards, pilings and mooring lines.
    add(iron, 0, 0.117, -12.227, 38, 0.237, 0.45);
    for (const xx of [-12, -8, -4, 0, 4, 8, 12]) {
      add(0x48312a, xx, 0.34, -12.251, 0.496, 0.734, 0.49, round);
      add(iron, xx, 0.671, -12.251, 0.612, 0.138, 0.603, round);
      if (xx < 12) wire([xx, 0.56, -12.251], [xx + 4, 0.56, -12.251], 0.32);
    }
    function container(x, y, z, c) {
      add(c, x, y + 1.39, z, 3.83, 2.737, 6.67);
      for (let j of [-1, 1]) {
        add(iron, x + j * 1.97, y + 1.415, z, 0.13, 2.832, 6.77);
        for (let i = 0; i < 2; i++) {
          const xx = x + j * (0.28 + i * 1.22);
          add(iron, xx, y + 1.39, z + 3.455, 0.082, 2.56, 0.085);
          for (let k of [0, 1, 2])
            add(brass, xx, y + 0.453 + k * 1.013, z + 3.508, 0.15, 0.107, 0.12);
          add(
            iron,
            x + j * 1.959,
            y + 0.091 + i * 2.645,
            z,
            0.197,
            0.178,
            6.89,
          );
        }
        for (let i = 0; i < 25; i++)
          add(
            i % 4 ? c : iron,
            x + j * 1.964,
            y + 1.39,
            z - 3.121 + 0.26 * i,
            0.111,
            2.55,
            0.111,
          );
        add(iron, x + j * 0.956, y + 1.413, z + 3.388, 0.282, 0.106, 0.054);
      }
      add(iron, x, y + 1.398, z + 3.43, 0.068, 2.797, 0.15);
      for (let i = 0; i < 14; i++)
        add(c, x - 1.679 + 0.26 * i, y + 1.406, z + 3.369, 0.144, 2.61, 0.087);
      for (const i of [0, 1])
        add(iron, x, y + 0.071 + i * 2.692, z + 3.416, 4.07, 0.164, 0.149);
      shade(x, z, 6.61, 13.52);
    }
    container(-8.68, 0, -6.938, sea);
    container(-8.68, 2.834, -6.938, 0xa44530);
    container(-12.93, 0, -6.49, rust);
    container(-8.68, 0, -13.22, 0x924035);
    sign(
      "BW   •   06",
      -8.169,
      3.991,
      -3.21,
      2.193,
      0.568,
      "#803a26",
      "#f5cf91",
    );
    container(10.91, 0, -8.534, sea);
    container(15.01, 0, -8.675, 0x704337);
    crate(7.57, -6.41, 1.698);
    crate(7.57, -6.41, 1.41, 1.71);
    crate(8.126, -4.49, 1.41);
    crate(-6.472, -1.622, 0.813);
    barrel(-7.18, -1.164, rust);
    barrel(6.53, -3.009, 0x47443e);
    barrel(7.07, -2.352, 0x454f53);
    barrel(7.85, -2.6, rust);
    // Rescue post with painted life ring and sodium pier light.
    const ringX = 7.142;
    add(iron, ringX, 2.316, -4.613, 0.19, 4.657, 0.183);
    add(iron, ringX - 0.423, 4.52, -4.613, 1.14, 0.134, 0.146);
    beam(iron, [ringX, 3.882, -4.613], [ringX - 0.71, 4.52, -4.613], 0.078);
    lamp(ringX - 0.842, 4.249, -4.488);
    add(0x554337, ringX, 1.828, -4.481, 1.384, 1.52, 0.123);
    for (let i = 0; i < 24; i++) {
      const a = (i * pi) / 12;
      add(
        i % 6 < 2 ? ivory : 0xe25624,
        ringX + 0.51 * Math.cos(a),
        1.873 + 0.51 * Math.sin(a),
        -4.348,
        0.184,
        0.148,
        0.147,
        box,
        a,
      );
    }
    wire([ringX, 4.618, -4.613], [15.023, 5.43, -8], 0.794);
    for (let j of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const xx = 6.398 * j,
          zz = 0.33 + i * 2.29;
        add(iron, xx, 0.393, zz, 0.891, 0.79, 0.89, round);
        add(0xcb8741, xx, 0.616, zz, 0.901, 0.132, 0.905, round);
        add(iron, xx, 0.835, zz, 1.111, 0.177, 1.115, round);
        shade(xx, zz, 2, 2);
        if (i < 2) wire([xx, 0.69, zz], [xx, 0.69, zz + 2.29], 0.32);
      }
    }
  }
  // Ground scatter sits outside the central lines of sight. Both sides
  // retain contact shadows even with the adaptive graphics setting.
  for (let i = 0; i < 22; i++) {
    const x = (random() > 0.5 ? 1 : -1) * (5.78 + random() * 0.873);
    const z = -0.42 + random() * 6.27;
    shade(x, z, 0.83, 0.45);
    for (let j = 0; j < 9; j++) {
      const tilt = (random() - 0.5) * 1.34,
        height = 0.079 + 0.231 * random();
      const xx = x + (random() - 0.5) * 0.148;
      const zz = z + (random() - 0.5) * 0.12;
      const xTip = xx + Math.sin(tilt) * height;
      const yTip = Math.cos(tilt) * height;
      beam(
        pick([0x898136, 0x767437, 0x835c31, 0x484a28]),
        [xx, -0.009, zz],
        [xTip, yTip, zz],
        0.013,
        0.009,
      );
      if (random() < 0.15)
        add(0xc6803a, xTip, yTip, zz, 0.029, 0.055, 0.031, box, -tilt);
    }
  }
  for (let i = 0; i < 265; i++) {
    const x = (random() > 0.5 ? 1 : -1) * (6.74 - random() ** 3 * 6.74),
      z = 8 - random() * 18.5;
    const w = 0.027 + 0.21 * random() ** 3;
    add(
      pick([0x232933, 0x5a5549, 0x866749, 0x393739]),
      x,
      0.007,
      z,
      w,
      0.029,
      0.035 + random() * 0.046,
      box,
      random() * 0.059,
      lit,
      random() * pi,
    );
  }
  for (const [mat, geos] of batches) {
    for (const [g, items] of geos) {
      const mesh = new T.InstancedMesh(g, mat, items.length);
      mesh.castShadow = mesh.receiveShadow = mat === lit;
      items.forEach(([o, c], i) => {
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, new T.Color(c));
      });
      S.add(mesh);
    }
  }

  // Steam spirals out from the pressure valves at the yard. At the quay
  // only the steamer's stack smokes. Animate the quads on the GPU.
  const plumes = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float time;
      uniform float port;
      varying vec2 q;
      varying float opacity;
      void main(){
        q=uv-.5;
        float n=float(gl_InstanceID);
        float life=fract(n*.618+time*(.27-.121*port));
        float vent=step(8.,n);
        opacity=sin(3.14159*life)*(.31-.13*vent);
        float size=(life*.871+.119)*(3.5+port*1.7);
        vec3 centre=port>.5?vec3(-9.75,5.71,-30.131):
          mix(vec3(-7.95,4.286,-3.598),vec3(-6.64,.55,-3.01),vent);
        centre.x+=(.67+.45*life+1.25*port)*life+.3*life*sin(n);
        centre.y+=life*(3.75-2.75*vent+.68*port);
        centre.z+=.863*life;
        vec4 p=modelViewMatrix*vec4(centre,1.);
        p.xy+=q*size*vec2(1.,1.-vent*.49);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D grain;
      uniform float time,port;
      varying vec2 q;
      varying float opacity;
      void main(){
        float cloud=texture2D(grain,q*.78-time*.063).r;
        float f=1.-smoothstep(.08,.52,length(q)+.27*(.56-cloud));
        vec3 c=mix(vec3(.22,.32,.41),vec3(.15,.064,.063),port);
        gl_FragColor=vec4(c*(.39+.93*cloud),opacity*f);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const smoke = new T.InstancedMesh(plate, plumes, port ? 8 : 16);
  smoke.frustumCulled = false;
  S.add(smoke);

  // Loose flecks picked up in the wind. Keep the middle clear for tracers.
  const flecks = new T.BufferGeometry();
  const offsets = new Float32Array(144 * 3);
  for (let i = 0; i < offsets.length; i += 3) {
    offsets[i] = (random() < 0.5 ? -1 : 1) * (3.96 + random() * 6.81);
    offsets[i + 1] = random() * 7.42;
    offsets[i + 2] = random() * 20 - 14.5;
  }
  flecks.setAttribute("position", new T.BufferAttribute(offsets, 3));
  const ash = new T.Points(
    flecks,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float time;
      varying float flicker;
      void main(){
        vec3 a=position;
        float phase=time*.93+a.y+a.x*9.;
        a.y=mod(a.y+time*.486,7.42);
        a.x+=.57*sin(phase*.85)+.21*cos(phase);
        a.z+=cos(phase);
        flicker=smoothstep(.18,.92,sin(phase))*min(1.,a.y*2.);
        vec4 p=modelViewMatrix*vec4(a,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(-28./p.z,1.,4.);
      }`,
      fragmentShader: `
      varying float flicker;
      void main(){
        vec2 xy=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.654,.22,flicker*(1.-smoothstep(.07,.29,dot(xy,xy))));
      }`,
    }),
  );
  S.add(ash);

  return (t, cam, low) => {
    smoke.count = port || low ? 8 : 16;
    ash.visible = !low;
    key.castShadow = R.shadowMap.enabled;
    time.value = t;
    sky.position.copy(cam.position);
  };
}
