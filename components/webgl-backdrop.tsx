'use client';

import { useEffect, useRef } from 'react';

const BG_VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const BG_FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_resolution;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.02;
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 uv = v_uv * aspect;
  vec2 mousePos = u_mouse * aspect;

  vec2 parallax = (u_mouse - 0.5) * 0.14;
  vec2 p = uv + parallax;
  float t = u_time * 0.16;

  vec2 q = vec2(
    fbm(p * 1.5 + vec2(0.0, t)),
    fbm(p * 1.5 + vec2(5.2, -t * 0.8))
  );
  float f = fbm(p * 1.65 + 1.35 * q + vec2(t * 0.25, -t * 0.15));

  // Cream, Beige, Warm Yellow, Brushed Gold
  vec3 cream      = vec3(1.000, 0.992, 0.968); // #FFFDF7
  vec3 beige      = vec3(0.953, 0.925, 0.875); // #F3ECE0
  vec3 warmYellow = vec3(0.996, 0.945, 0.776); // #FEF1C6
  vec3 gold       = vec3(0.831, 0.627, 0.145); // #D4A025
  vec3 deepGold   = vec3(0.647, 0.435, 0.047); // #A56F0C

  vec3 col = mix(cream, beige, smoothstep(0.20, 0.64, f));
  col = mix(col, warmYellow, smoothstep(0.45, 0.82, f) * 0.85);
  col = mix(col, gold, smoothstep(0.74, 0.98, f) * 0.22);

  // Crisp topographic gold contour lines
  float contour = abs(fract(f * 11.0) - 0.5);
  float line = 1.0 - smoothstep(0.0, 0.05, contour);
  col = mix(col, deepGold, line * 0.12);

  // Interactive pointer gold illumination
  float dist = distance(uv, mousePos);
  float glow = exp(-dist * 2.4) * 0.24;
  col = mix(col, gold, glow);

  gl_FragColor = vec4(col, 1.0);
}
`;

const PARTICLE_VERTEX_SHADER = `
attribute vec3 a_pos;
attribute float a_size;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_resolution;
varying float v_alpha;

void main() {
  vec3 p = a_pos;
  p.y += sin(u_time * 0.8 + a_pos.x * 3.0) * 0.06;
  p.x += cos(u_time * 0.6 + a_pos.y * 2.5) * 0.05;

  // 3D pointer parallax
  vec2 offset = (u_mouse - 0.5) * (0.18 + a_pos.z * 0.12);
  p.xy += offset;

  float depth = 1.2 + a_pos.z * 0.5;
  vec2 projected = p.xy / depth;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  projected.x /= max(aspect * 0.62, 1.0);

  gl_Position = vec4(projected, 0.0, 1.0);
  gl_PointSize = a_size * (1.35 - a_pos.z * 0.35);
  v_alpha = 0.42 + 0.38 * sin(u_time * 1.4 + a_pos.x * 7.0);
}
`;

const PARTICLE_FRAGMENT_SHADER = `
precision mediump float;
varying float v_alpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.08, d);
  // Warm gold & obsidian-gold particle core
  vec3 goldCore = vec3(0.792, 0.541, 0.016);
  gl_FragColor = vec4(goldCore, soft * v_alpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function linkProgram(gl: WebGLRenderingContext, vsSource: string, fsSource: string) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return { prog, vs, fs };
}

export function WebGLBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'low-power' });
    if (!gl) return;

    const bg = linkProgram(gl, BG_VERTEX_SHADER, BG_FRAGMENT_SHADER);
    const pts = linkProgram(gl, PARTICLE_VERTEX_SHADER, PARTICLE_FRAGMENT_SHADER);
    if (!bg || !pts) return;

    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    // Generate deterministic 3D gold dust constellation
    const count = 68;
    const particleData = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const rx = (s1 - Math.floor(s1)) * 2.2 - 1.1;
      const ry = (s2 - Math.floor(s2)) * 2.0 - 1.0;
      const rz = (s3 - Math.floor(s3)) * 1.4 - 0.7;
      const size = 4.5 + (s3 - Math.floor(s3)) * 7.5;
      particleData[i * 4] = rx;
      particleData[i * 4 + 1] = ry;
      particleData[i * 4 + 2] = rz;
      particleData[i * 4 + 3] = size;
    }

    const ptBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ptBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, particleData, gl.STATIC_DRAW);

    const bgPos = gl.getAttribLocation(bg.prog, 'a_position');
    const bgTime = gl.getUniformLocation(bg.prog, 'u_time');
    const bgMouse = gl.getUniformLocation(bg.prog, 'u_mouse');
    const bgRes = gl.getUniformLocation(bg.prog, 'u_resolution');

    const ptPos = gl.getAttribLocation(pts.prog, 'a_pos');
    const ptSize = gl.getAttribLocation(pts.prog, 'a_size');
    const ptTime = gl.getUniformLocation(pts.prog, 'u_time');
    const ptMouse = gl.getUniformLocation(pts.prog, 'u_mouse');
    const ptRes = gl.getUniformLocation(pts.prog, 'u_resolution');

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    let rafId = 0;
    const start = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.floor(parent.clientWidth * dpr));
      const height = Math.max(1, Math.floor(parent.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      mouse.tx = (event.clientX - rect.left) / rect.width;
      mouse.ty = 1.0 - (event.clientY - rect.top) / rect.height;
    };

    const render = (now: number) => {
      resize();
      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.y += (mouse.ty - mouse.y) * 0.06;
      const elapsed = (now - start) * 0.001;

      // Pass 1: Silk & topographic contour background
      gl.disable(gl.BLEND);
      gl.useProgram(bg.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.enableVertexAttribArray(bgPos);
      gl.vertexAttribPointer(bgPos, 2, gl.FLOAT, false, 0, 0);
      if (ptSize >= 0) gl.disableVertexAttribArray(ptSize);
      gl.uniform1f(bgTime, elapsed);
      gl.uniform2f(bgMouse, mouse.x, mouse.y);
      gl.uniform2f(bgRes, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 2: 3D Gold particle constellation
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pts.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, ptBuffer);
      gl.enableVertexAttribArray(ptPos);
      gl.vertexAttribPointer(ptPos, 3, gl.FLOAT, false, 16, 0);
      if (ptSize >= 0) {
        gl.enableVertexAttribArray(ptSize);
        gl.vertexAttribPointer(ptSize, 1, gl.FLOAT, false, 16, 12);
      }
      gl.uniform1f(ptTime, elapsed);
      gl.uniform2f(ptMouse, mouse.x, mouse.y);
      gl.uniform2f(ptRes, canvas.width, canvas.height);
      gl.drawArrays(gl.POINTS, 0, count);

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      gl.deleteProgram(bg.prog);
      gl.deleteShader(bg.vs);
      gl.deleteShader(bg.fs);
      gl.deleteProgram(pts.prog);
      gl.deleteShader(pts.vs);
      gl.deleteShader(pts.fs);
      gl.deleteBuffer(quadBuffer);
      gl.deleteBuffer(ptBuffer);
    };
  }, []);

  return <canvas ref={canvasRef} className="jt-webgl-canvas" aria-hidden="true" />;
}
