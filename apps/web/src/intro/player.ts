import { type FaceMap, scene as animation, timeline } from './scene';

interface Clip {
  shapes: { color: number; matrix: number[] }[][];
  poses: {
    skin: number;
    rim: number;
    cubes: number[][];
    effects: { group: number; matrix: number[] }[];
  }[];
}

// Each sample contains a 3x3 basis and a translation for each visible part.
// The packed clip stores signed 16-bit values in little-endian order.
export function unpack(encoded: string): Clip {
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  let index = 0;

  const read = (): number => {
    const n = view.getInt16(index, true);

    index += 2;

    return n;
  };

  const transform = (): number[] =>
    Array.from({ length: 12 }, (_, k) => read() / (k < 9 ? 6400 : 800));
  const list = <T>(fn: () => T): T[] => Array.from({ length: read() }, fn);
  const shapes = list(() =>
    list(() => ({ color: read(), matrix: transform() })),
  );
  const poses = Array.from({ length: timeline.last + 1 }, () => ({
    skin: read(),
    rim: read() / 10000,
    cubes: Array.from({ length: 8 }, transform),
    effects: list(() => ({ group: read(), matrix: transform() })),
  }));

  if (index !== bytes.length) {
    throw Error('Incomplete animation clip');
  }

  return { shapes, poses };
}

export async function play(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  onFade: (opacity: number) => void,
): Promise<void> {
  const {
    sources,
    maps,
    palette,
    clip,
    joined,
    stonePose,
    stoneFaces,
    landing,
    changes,
    closing,
  } = animation;
  const size = Math.min(
    920,
    Math.max(1, Math.round(canvas.clientWidth * devicePixelRatio)),
  );

  canvas.width = canvas.height = size;
  const context = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    powerPreference: 'low-power',
  });

  if (!context) {
    throw Error('WebGL unavailable');
  }

  const gl = context;

  signal.addEventListener(
    'abort',
    () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
    { once: true },
  );
  const { shapes, poses } = unpack(clip);
  const textures = await Promise.all(
    sources.map(async (src) => {
      const img = new Image();

      img.src = src;
      await img.decode();
      signal.throwIfAborted();
      const t = gl.createTexture();

      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

      return t;
    }),
  );

  function link(vertex: string, fragment: string): WebGLProgram {
    const program = gl.createProgram();

    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type);

      if (!s) {
        throw Error('WebGL shader unavailable');
      }

      gl.shaderSource(s, source);
      gl.compileShader(s);

      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw Error(gl.getShaderInfoLog(s) ?? 'Shader compilation failed');
      }

      gl.attachShader(program, s);
    }

    gl.bindAttribLocation(program, 0, 'point');
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw Error(gl.getProgramInfoLog(program) ?? 'Shader linking failed');
    }

    return program;
  }

  const scene = link(
    `
  attribute vec3 point, normal, tint;
  attribute vec2 uv, mid;
  uniform vec3 center;
  uniform float radius;
  uniform mat3 basis;
  varying vec2 texcoord, tile, limitUV;
  varying vec3 dye;
  varying float lighting;
  void main(){
    vec3 p=center+radius*basis*point-vec3(.65,8.75,.65);
    vec3 n=normalize(basis*normal);
    lighting=dot(n*n,vec3(.6,n.y>0.0?1.:.5,.8));
    texcoord=uv;
    tile=mid;
    limitUV=abs(uv-mid)*.9375;
    dye=tint;
    gl_Position=vec4(dot(p,vec3(-.70710678,0.,-.70710678))/19.35,
                     dot(p,vec3(-.35355339,.86602540,.35355339))/19.35,
                     dot(p,vec3(-.61237244,-.5,.61237244))/64.,1.);
  }`,
    `
  precision mediump float;
  uniform sampler2D skin;
  uniform float tileRadius, material;
  uniform vec3 color;
  varying vec2 texcoord, tile, limitUV;
  varying vec3 dye;
  varying float lighting;
  void main(){
    vec2 bounds=min(limitUV,vec2(tileRadius));
    vec3 albedo=texture2D(skin,clamp(texcoord,tile-bounds,tile+bounds)).rgb;
    gl_FragColor=vec4(material<.5?albedo*lighting:material<1.5?color:dye,1.);
  }`,
  );
  const post = link(
    `
  attribute vec2 point;
  varying vec2 st;
  void main(){gl_Position=vec4(point,0.,1.);st=point*.5+.5;}
`,
    `
  precision highp float;
  uniform float power, wave, strength, warmth;
  uniform vec3 hue;
  uniform vec2 focus;
  varying vec2 st;
  void main(){
    vec2 p=st-.5;
    vec3 flash=mix(vec3(.32,.85,1.),vec3(1.,.61,.21),warmth);
    float d=length(p);
    float edge=d-wave;
    float ring=(1.-smoothstep(.0,.004,abs(edge)))*.67+.34*exp(-abs(edge)*45.);
    float ray=strength>0.0?pow(max(0.,cos(atan(p.y,p.x)*23.+.9)),18.)*smoothstep(.23,.48,d):0.;
    vec3 bg=vec3(17.,18.,20.)/255.;
    float glow=exp(-dot(st-focus,st-focus)*28.)*(1.-smoothstep(.30,.49,d));
    bg+=hue*power*.22*glow;
    bg+=flash*strength*(ring+.2*ray+.14*exp(-d*d*5.))*(1.-smoothstep(.36,.49,d));
    gl_FragColor=vec4(bg,1.);
  }`,
  );

  function buffer(array: number[]): WebGLBuffer {
    const b = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(array), gl.STATIC_DRAW);

    return b;
  }

  const quad = buffer([-1, -1, 3, -1, -1, 3]);
  const X = [1, 0, 0],
    Y = [0, 1, 0],
    Z = [0, 0, 1],
    neg = (a: number[]): number[] => a.map(v => -v);
  const planes: [keyof FaceMap, number[], number[], number[]][] = [
    ['north', neg(Z), neg(X), neg(Y)],
    ['east', X, neg(Z), neg(Y)],
    ['south', Z, X, neg(Y)],
    ['west', neg(X), Z, neg(Y)],
    ['up', Y, X, Z],
    ['down', neg(Y), X, neg(Z)],
  ];
  const data: number[] = [];
  const stride = 13;

  function emit(map: FaceMap, resolution: number, transform?: number[], tint = [0, 0, 0]): void {
    for (const [name, n, u, v] of planes) {
      const rect = map[name];

      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [0, 1],
        [1, 0],
        [1, 1],
      ]) {
        const p = n.map((x, i) => x + (2 * a - 1) * u[i] + (2 * b - 1) * v[i]);
        const pt = transform
          ? X.map(
              (_, k) =>
                transform[9 + k]
                + p[0] * transform[k]
                + p[1] * transform[k + 3]
                + p[2] * transform[k + 6],
            )
          : p;

        // The fifth component rotates the UV corners in quarter turns.
        let s = a,
          t = b;

        for (let turn = 0; turn < (rect[4] ?? 0); turn++) {
          [s, t] = [1 - t, s];
        }

        data.push(
          ...pt,
          ...n,
          rect[2 * s] / resolution,
          rect[2 * t + 1] / resolution,
          (rect[0] + rect[2]) / (2 * resolution),
          (rect[1] + rect[3]) / (2 * resolution),
          ...tint,
        );
      }
    }
  }

  maps.forEach((rects, i) => emit(rects, i < 8 ? 16 : 64));
  const logoStart = data.length / stride;

  landing.forEach(rects => emit(rects, 16));
  const endStart = data.length / stride;

  closing.forEach(rects => emit(rects, 16));
  const layouts = [0, logoStart, endStart];
  const alternateBedrock = textures[textures.length - 1];
  const joinedFace = data.length / stride;

  const full = [0, 0, 16, 16];

  emit({ north: full, east: full, south: full, west: full, up: full, down: full }, 16);
  const stoneStart = data.length / stride;

  stoneFaces.forEach(rects => emit(rects, 16));
  const ranges = shapes.map((group) => {
    const first = data.length / stride;

    for (const box of group) {
      emit(
        maps[0],
        16,
        box.matrix,
        palette[box.color].map(c => c / 255),
      );
    }

    return [first, data.length / stride - first] as const;
  });
  const geometry = buffer(data);
  const channels = ([
    ['point', 3, 0],
    ['normal', 3, 3],
    ['uv', 2, 6],
    ['mid', 2, 8],
    ['tint', 3, 10],
  ] as const).map(([name, size, offset]) => [
    gl.getAttribLocation(scene, name),
    size,
    offset,
  ]);
  const locations = (program: WebGLProgram, names: string): Record<string, WebGLUniformLocation | null> =>
    Object.fromEntries(
      names.split(' ').map(s => [s, gl.getUniformLocation(program, s)]),
    );
  const geom = locations(
    scene,
    'basis center radius material color tileRadius',
  );
  const fx = locations(post, 'power wave strength warmth hue focus');

  const colors = [
    [0.5, 0.72, 1],
    [0.12, 0.87, 1],
    [0.33, 0.95, 0.45],
    [1, 0.17, 0.12],
    [1, 0.72, 0.07],
    [0.77, 0.27, 1],
    [0.05, 1, 0.6],
    [1, 0.7, 0.27],
    [1, 0.46, 0.17],
    [1, 0.47, 0.12],
    [1, 0.32, 0.11],
    [1, 0.13, 0.31],
  ];

  function transform(m: number[]): void {
    gl.uniformMatrix3fv(geom.basis, false, m.slice(0, 9));
    gl.uniform3fv(geom.center, m.slice(9));
  }

  // A layer turn preserves the corner direction in each cube's local axes.
  // Retract only the inset edges when the seven shells meet.
  const corners = poses[0].cubes.map(m => [
    Math.sign(m[9]),
    Math.sign(m[10] - 8),
    Math.sign(m[11]),
  ]);

  function outline(cube: number[], corner: number[], radius: number, seal: number): void {
    const inset = (radius - 1) * seal * 0.5;

    if (inset) {
      const m = cube.slice();

      for (let i = 0; i < 3; i++) {
        m[9 + i]
          += inset
            * (cube[i] * corner[0]
              + cube[3 + i] * corner[1]
              + cube[6 + i] * corner[2]);
      }

      transform(m);
    }

    gl.uniform1f(geom.radius, radius - inset);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }

  const { fps, release, logo, impact, fadeStart, fadeEnd, last } = timeline;

  function draw(index: number): void {
    const { skin, rim, cubes, effects } = poses[index];

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(post);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const landing = index >= impact - 1;
    const flashFrame = landing ? impact - 1 : release,
      phase = Math.min(
        1,
        Math.max(0, (index - flashFrame) / (landing ? 17 : 12)),
      );
    const strength
      = landing
        ? Math.min(1, phase * 9) * (1 - phase) ** 2
        : Math.sin(phase * Math.PI) * 0.74;
    const energy = Math.min(
      1,
      Math.max(0, (index - release + 1) / 9),
      Math.max(0, (last - index) / 10),
      0.17 + Math.max(0, Math.abs(index - logo) - 5) / 8,
    );
    const [x, y, z] = cubes[7].slice(9);

    gl.uniform1f(fx.power, energy);
    gl.uniform3fv(fx.hue, colors[skin]);
    gl.uniform2f(
      fx.focus,
      0.5 - ((x + z - 1.3) * 0.7071) / 38.7,
      0.5 + ((y - 8.75) * 0.866 + (z - x) * 0.35355) / 38.7,
    );
    gl.uniform1f(fx.wave, 0.21 + 0.35 * (1 - (1 - phase) ** 2));
    gl.uniform1f(fx.strength, strength);
    gl.uniform1f(fx.warmth, landing ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(scene);
    gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry);

    for (const [i, n, offset] of channels) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, offset * 4);
    }

    const merged = joined[index],
      socket = stonePose[index];
    const blocks = merged ? [merged.pose] : cubes;

    // The cube mesh winds clockwise. Keep hidden textures out of antialiased edges.
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.uniform1f(geom.material, 0);
    gl.uniform1f(geom.radius, merged ? 8.01 : 1);
    gl.uniform1f(geom.tileRadius, merged ? 7.5 / 16 : 3.5 / 16);
    gl.bindTexture(gl.TEXTURE_2D, textures[0]);

    if (socket) {
      gl.bindTexture(gl.TEXTURE_2D, alternateBedrock);
      gl.uniform1f(geom.tileRadius, 7.5 / 16);

      for (const [i, piece] of socket.shapes.entries()) {
        transform(piece);
        gl.drawArrays(gl.TRIANGLES, stoneStart + i * 36, 36);
      }
    }

    for (let i = socket ? 7 : 0; i < blocks.length; i++) {
      const variant = i === 7 ? skin : 0;

      if (i === 7 && !variant) {
        gl.bindTexture(gl.TEXTURE_2D, textures[0]);
      }

      if (variant) {
        gl.bindTexture(gl.TEXTURE_2D, textures[variant]);
        gl.uniform1f(geom.tileRadius, 3.5 / 64);
      }

      transform(blocks[i]);

      if (merged || i === 7) {
        gl.drawArrays(
          gl.TRIANGLES,
          merged ? joinedFace : (i + variant) * 36,
          36,
        );
        continue;
      }

      // Interior faces can also change while the joined shell covers them.
      for (const [face, [alternateAt, vanillaAt]] of changes[i].entries()) {
        const layout = index < alternateAt ? 0 : index < vanillaAt ? 1 : 2;

        gl.bindTexture(gl.TEXTURE_2D, layout === 1 ? alternateBedrock : textures[0]);
        gl.drawArrays(gl.TRIANGLES, layouts[layout] + i * 36 + face * 6, 6);
      }
    }

    // Draw only the rear faces of each outline.
    gl.cullFace(gl.BACK);
    gl.uniform1f(geom.material, 1);

    if (socket) {
      transform(socket.root);
      gl.uniform1f(geom.radius, 8.255);
      gl.uniform3f(geom.color, 0.032, 0.035, 0.086);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
      gl.uniform1f(geom.radius, 8.475);
      gl.uniform3fv(geom.color, [0.83, 0.93, 1]);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }

    const progress = Math.min(
      1,
      Math.max(0, (13 - Math.abs(index - logo)) / 5),
    );
    const seal = progress * progress * (3 - 2 * progress);
    const approach = Math.min(1, Math.max(0, (index - (impact - 4)) / 4));
    const dock = merged ? 0 : approach * approach * (3 - 2 * approach);

    for (const [i, cube] of blocks.entries()) {
      if (socket && i !== 7) {
        continue;
      }

      transform(cube);

      const join = i === 7 ? dock : Math.max(seal, dock);

      gl.uniform3f(geom.color, 0.032, 0.035, 0.086);
      outline(cube, corners[i], merged ? 8.255 * merged.outer : 1.06375, join);
      gl.uniform3fv(
        geom.color,
        i === 7
          ? [1 - 0.17 * dock, 0.9 + 0.03 * dock, 0.58 + 0.42 * dock]
          : [0.83, 0.93, 1],
      );
      outline(
        cube,
        corners[i],
        merged ? 8.475 * merged.outer : 1.11875 * (rim + (1 - rim) * dock),
        join,
      );
    }

    gl.disable(gl.CULL_FACE);
    gl.uniform1f(geom.radius, 1);
    gl.uniform1f(geom.material, 2);

    for (const { group, matrix } of effects) {
      transform(matrix);
      gl.drawArrays(gl.TRIANGLES, ...ranges[group]);
    }

    gl.disable(gl.DEPTH_TEST);

    for (const [i] of channels) {
      gl.disableVertexAttribArray(i);
    }
  }

  let previous = -1,
    start: number | undefined;

  await new Promise<void>((resolve) => {
    let request: number;

    function tick(time: number): void {
      start ??= time;
      const position = ((time - start) * fps) / 1000;
      const frame = Math.min(last, Math.round(position));

      if (previous !== frame) {
        draw(frame);
      }

      if (previous === -1) {
        canvas.dataset.ready = 'true';
      }

      // Sample the fade on the same clock as the cube, including between poses.
      if (position >= fadeStart) {
        const t = Math.min(1, (position - fadeStart) / (fadeEnd - fadeStart));

        onFade(1 - t * t * (3 - 2 * t));
      }

      previous = frame;

      if (position < fadeEnd) {
        request = requestAnimationFrame(tick);
      } else {
        resolve();
      }
    }

    signal.addEventListener(
      'abort',
      () => {
        cancelAnimationFrame(request);
        resolve();
      },
      { once: true },
    );
    request = requestAnimationFrame(tick);
  });
}
