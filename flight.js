/* Самолёт и инверсионный след.
   Самолёт летит слева направо, след рисуется за ним, а после вылета за край
   рассеивается. Новый пролёт начинается с чистого неба. */
{
  const layer = document.getElementById("flight");
  const jet = document.getElementById("jet");          // canvas с кадрами самолёта
  const jctx = jet.getContext("2d");
  // Спрайт: 43 кадра лёгкого виража (6 в ряд). По ходу пролёта кадры
  // плавно сменяют друг друга, крыло постепенно заходит.
  const FRAMES = 43, COLS = 6, ASPECT = 384 / 1420;
  const small = innerWidth < 700;
  const sheet = new Image();
  sheet.src = small ? "assets/jet-frames-s.webp" : "assets/jet-frames.webp";
  const FW = small ? 440 : 760, FH = small ? 119 : 206;
  const canvas = document.getElementById("trail");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });

  const FRAG = `
  precision highp float;
  uniform vec2 uRes;      // размер слоя, css px
  uniform float uDpr, uX, uY, uSlope, uV, uS, uT, uFade, uSeed;

  float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  float fbm(vec2 p){
    float a = .5, s = 0.;
    for (int i = 0; i < 5; i++){ s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; }
    return s;
  }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
    float d = uX - p.x;                       // расстояние за двигателем
    if (d < 0.) { gl_FragColor = vec4(0); return; }
    float age = d / uV;                       // сколько секунд назад здесь был самолёт
    float dy = (p.y - (uY + uSlope * d)) / uS;

    // струя расширяется: сначала быстро, потом медленно
    float w = .010 + .030 * (1. - exp(-age * .7)) + .0085 * age;
    if (abs(dy) > w * 3.6 + .03) { gl_FragColor = vec4(0); return; }

    vec2 q = vec2(p.x / uS + uSeed, dy);
    float old = smoothstep(.2, 5., age);

    // воздух мягко сносит след и закручивает его края (масштаб шума постоянный по длине)
    float t = uT * .05;
    dy += (noise(vec2(q.x * 1.7, t)) - .5) * w * 1.1 * old;
    vec2 m = vec2(q.x, dy);
    vec2 curl = vec2(fbm(m * 9. + vec2(0., t)), fbm(m * 9. + vec2(31., -t))) - .48;
    m += curl * w * 1.5 * old;

    // две струи от двух двигателей постепенно сливаются
    float gap = .013 + .010 * old, jw = w * mix(.62, .95, old);
    float a1 = (m.y - gap) / jw, a2 = (m.y + gap) / jw;
    float body = max(exp(-a1*a1), exp(-a2*a2));
    body = mix(body, max(body, exp(-m.y*m.y/(w*w))), old);

    // мелкие клубы у самолёта, крупные вдали
    vec2 l = vec2(-.012, .016);                 // объём: солнце слева снизу
    float n1 = fbm(m * 34.), n2 = fbm(m * 13. + 5.);
    float n = mix(n1, n2, old);
    float lit = n - mix(fbm((m + l * .6) * 34.), fbm((m + l) * 13. + 5.), old);

    // плотная середина, рваные края
    float puff = smoothstep(mix(.10, .30, old), mix(.45, .92, old), n + body * .42 - .10);
    float a = body * mix(1., puff, .35 + .6 * old);

    a *= smoothstep(.36, .62, d / uS);                  // пар появляется не сразу за соплом
    a *= mix(.92, .34, smoothstep(0., 9., age));        // и постепенно тает

    float f = clamp(uFade * 1.9 - p.x / uRes.x * .9, 0., 1.);   // рассеивание, старая часть первой
    a *= smoothstep(f * 1.05 - .22, f * 1.05 + .10, n + .18 * body) * (1. - f);

    float edge = min(p.y, uRes.y - p.y) / uS;
    a *= smoothstep(0., .07, edge);

    vec3 col = mix(vec3(.76, .83, .93), vec3(1., .985, .955), clamp(.72 + lit * 2.1, 0., 1.));
    a = clamp(a, 0., .95);
    gl_FragColor = vec4(col * a, a);
  }`;

  let U = null;
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      U = {};
      for (const n of ["uRes", "uDpr", "uX", "uY", "uSlope", "uV", "uS", "uT", "uFade", "uSeed"]) U[n] = gl.getUniformLocation(pr, n);
    } else console.warn("trail shader:", gl.getProgramInfoLog(pr));
  }

  const DISSOLVE = 4.5, PAUSE = 1.5;
  // сопло двигателя на кадре (доли кадра): в начале и в конце виража
  const ENG0 = { x: 0.588, y: 0.82 }, ENG1 = { x: 0.637, y: 0.84 };
  let W, H, S, dpr, slope, T, v;

  function resize() {
    W = layer.clientWidth; H = layer.clientHeight; S = jet.offsetWidth;
    dpr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.5);
    jet.width = Math.round(S * dpr); jet.height = Math.round(S * ASPECT * dpr);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    slope = Math.min(0.03, (0.16 * S) / W);   // лёгкий набор высоты
    T = 7 + W / 640;                          // длительность пролёта, с
    v = (W + S) / T;
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
  }

  let time = -0.8, clock = 0, seed = 3.7;
  function draw() {
    const left = -S + v * Math.max(time, 0);            // левый край самолёта
    const h = S * ASPECT;

    // кадр виража по ходу пролёта, между соседними кадрами плавный переход
    const p = Math.min(Math.max((left + S) / (W + S), 0), 1);
    const e = p * p * (3 - 2 * p);
    const fpos = e * (FRAMES - 1), f0 = Math.floor(fpos), k = fpos - f0;
    const f1 = Math.min(f0 + 1, FRAMES - 1);
    const src = (i) => [(i % COLS) * FW, Math.floor(i / COLS) * FH, FW, FH];
    jctx.clearRect(0, 0, jet.width, jet.height);
    jctx.globalAlpha = 1;
    jctx.drawImage(sheet, ...src(f0), 0, 0, jet.width, jet.height);
    if (k > 0.01) { jctx.globalAlpha = k; jctx.drawImage(sheet, ...src(f1), 0, 0, jet.width, jet.height); }
    const eng = { x: ENG0.x + (ENG1.x - ENG0.x) * e, y: ENG0.y + (ENG1.y - ENG0.y) * e };
    const top = H * 0.44 - h / 2 - slope * (left + S / 2 - W / 2);
    jet.style.visibility = left < W ? "visible" : "hidden";
    jet.style.transform = `translate3d(${left}px, ${top}px, 0) rotate(${-Math.atan(slope)}rad)`;
    if (!U) return;
    gl.uniform2f(U.uRes, W, H);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uX, left + S * eng.x);
    gl.uniform1f(U.uY, top + h * eng.y);
    gl.uniform1f(U.uSlope, slope);
    gl.uniform1f(U.uV, v);
    gl.uniform1f(U.uS, S);
    gl.uniform1f(U.uT, clock);
    gl.uniform1f(U.uSeed, seed);
    gl.uniform1f(U.uFade, time < 0 ? 1 : Math.min(Math.max((time - T) / DISSOLVE, 0), 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);     // вкладка была скрыта: продолжаем с того же места
    last = now; time += dt; clock += dt;
    if (time > T + DISSOLVE + PAUSE) { time = 0; clock = 0; seed = 1 + Math.random() * 40; }
    draw();
    requestAnimationFrame(frame);
  }

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = () => {
    resize();
    new ResizeObserver(() => { resize(); draw(); }).observe(layer);
    if (still) { time = T * 0.62; clock = 4; draw(); }
    else requestAnimationFrame((t) => { last = t; frame(t); });
  };
  sheet.decode().then(start, start);
}
