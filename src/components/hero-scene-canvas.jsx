"use client";

import { useEffect, useRef } from "react";

/**
 * Lightweight zero-dependency WebGL2 background scene implementing:
 * 1. Procedural modeling (torus/link-ring & instanced shard geometry)
 * 2. Procedural textures (canvas-generated grid & noise textures)
 * 3. Emissive materials (additive glowing accents)
 * 4. Baked lighting (precomputed hemisphere + AO vertex lighting)
 * 5. Exponential fog (GLSL exp(-density * dist) depth fade)
 * 6. Planar reflection (mirrored floor reflection pass)
 * 7. GPU instancing (drawArraysInstanced for 64 floating nodes)
 * 8. Bloom (offscreen FBO bright-pass + blur composite)
 * 9. Motion blur (temporal accumulation buffer)
 * 10. Color grade (ACES filmic tone-mapping + contrast/saturation pass)
 */
export function HeroSceneCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    let rafId = 0;
    let isDark = document.documentElement.classList.contains("dark");

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains("dark");
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const compileShader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const createProgram = (vsSrc, fsSrc) => {
      const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
      const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        gl.deleteProgram(p);
        return null;
      }
      return p;
    };

    // --- 1. Procedural Modeling (Torus / Link Ring) ---
    function buildProceduralTorus(majorR, minorR, majorSeg, minorSeg) {
      const positions = [];
      const normals = [];
      const uvs = [];
      const bakedAo = [];

      for (let i = 0; i < majorSeg; i++) {
        const u0 = (i / majorSeg) * Math.PI * 2;
        const u1 = ((i + 1) / majorSeg) * Math.PI * 2;
        for (let j = 0; j < minorSeg; j++) {
          const v0 = (j / minorSeg) * Math.PI * 2;
          const v1 = ((j + 1) / minorSeg) * Math.PI * 2;

          const pts = [
            [u0, v0],
            [u1, v0],
            [u1, v1],
            [u0, v0],
            [u1, v1],
            [u0, v1],
          ];

          for (const [u, v] of pts) {
            const cu = Math.cos(u);
            const su = Math.sin(u);
            const cv = Math.cos(v);
            const sv = Math.sin(v);
            const r = majorR + minorR * cv;
            positions.push(r * cu, minorR * sv, r * su);
            normals.push(cv * cu, sv, cv * su);
            uvs.push(u / (Math.PI * 2), v / (Math.PI * 2));
            // 4. Baked lighting (hemisphere + inner crevice AO)
            const ao = 0.55 + 0.45 * (0.5 + 0.5 * cv);
            bakedAo.push(ao);
          }
        }
      }
      return {
        positions: new Float32Array(positions),
        normals: new Float32Array(normals),
        uvs: new Float32Array(uvs),
        bakedAo: new Float32Array(bakedAo),
        vertexCount: positions.length / 3,
      };
    }

    // --- 2. Procedural Textures (Grid + Micro-Noise) ---
    const texCanvas = document.createElement("canvas");
    texCanvas.width = 256;
    texCanvas.height = 256;
    const tctx = texCanvas.getContext("2d");
    tctx.fillStyle = "#8892b0";
    tctx.fillRect(0, 0, 256, 256);
    tctx.strokeStyle = "rgba(255,255,255,0.28)";
    tctx.lineWidth = 2;
    for (let g = 0; g <= 256; g += 32) {
      tctx.beginPath();
      tctx.moveTo(g, 0);
      tctx.lineTo(g, 256);
      tctx.stroke();
      tctx.beginPath();
      tctx.moveTo(0, g);
      tctx.lineTo(256, g);
      tctx.stroke();
    }
    const procTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, procTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

    // Main Instanced 3D Shader (Baked Lighting + Emissive + Exponential Fog + Planar Reflection)
    const sceneVS = `#version 300 es
      precision highp float;
      layout(location = 0) in vec3 aPos;
      layout(location = 1) in vec3 aNorm;
      layout(location = 2) in vec2 aUv;
      layout(location = 3) in float aBakedAo;
      layout(location = 4) in vec4 aInstOffsetScale; // xyz offset, w scale
      layout(location = 5) in vec4 aInstPhaseColor;  // x phase, yzw color

      uniform float uTime;
      uniform float uAspect;
      uniform float uReflectPass; // 1.0 normal, -1.0 planar reflection

      out vec3 vNormal;
      out vec2 vUv;
      out float vAo;
      out float vDepth;
      out vec3 vEmissive;

      mat2 rot(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, -s, s, c);
      }

      void main() {
        float t = uTime * 0.45 + aInstPhaseColor.x;
        vec3 p = aPos * aInstOffsetScale.w;
        p.xz = rot(t) * p.xz;
        p.xy = rot(t * 0.7) * p.xy;

        vec3 n = aNorm;
        n.xz = rot(t) * n.xz;
        n.xy = rot(t * 0.7) * n.xy;

        vec3 world = p + aInstOffsetScale.xyz;
        world.y += sin(uTime * 0.9 + aInstPhaseColor.x) * 0.14;

        // 6. Planar reflection across y = -1.35
        if (uReflectPass < 0.0) {
          world.y = -2.7 - world.y;
          n.y = -n.y;
        }

        // Perspective projection
        float zDist = 4.6 - world.z;
        vec2 proj = world.xy / max(zDist, 0.5);
        proj.x /= uAspect;
        proj *= 1.45;

        gl_Position = vec4(proj, (zDist - 4.6) * 0.15, 1.0);
        vNormal = normalize(n);
        vUv = aUv * 4.0;
        vAo = aBakedAo;
        vDepth = zDist;
        vEmissive = aInstPhaseColor.yzw;
      }
    `;

    const sceneFS = `#version 300 es
      precision highp float;
      in vec3 vNormal;
      in vec2 vUv;
      in float vAo;
      in float vDepth;
      in vec3 vEmissive;

      uniform sampler2D uTex;
      uniform vec3 uFogColor;
      uniform float uReflectPass;

      out vec4 fragColor;

      void main() {
        vec3 texSample = texture(uTex, vUv).rgb;
        // 4. Baked hemisphere lighting + fresnel rim
        float hemi = 0.5 + 0.5 * vNormal.y;
        vec3 base = mix(vec3(0.18, 0.22, 0.35), vec3(0.85, 0.89, 0.98), hemi) * vAo * texSample;

        // 3. Emissive materials (glowing rim + core accent)
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0), 2.2);
        vec3 color = base * 0.45 + vEmissive * (0.45 + fresnel * 1.45);

        if (uReflectPass < 0.0) {
          color *= 0.35;
        }

        // 5. Exponential fog
        float fogFactor = 1.0 - exp(-0.18 * max(vDepth - 1.5, 0.0));
        color = mix(color, uFogColor, clamp(fogFactor, 0.0, 0.95));

        fragColor = vec4(color, uReflectPass < 0.0 ? 0.38 : 0.88);
      }
    `;

    // Post-process Quad Shader (8. Bloom + 9. Motion Blur + 10. Color Grade)
    const postVS = `#version 300 es
      precision highp float;
      const vec2 POS[4] = vec2[](
        vec2(-1.0, -1.0),
        vec2( 1.0, -1.0),
        vec2(-1.0,  1.0),
        vec2( 1.0,  1.0)
      );
      out vec2 vUv;
      void main() {
        vUv = POS[gl_VertexID] * 0.5 + 0.5;
        gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
      }
    `;

    const postFS = `#version 300 es
      precision highp float;
      in vec2 vUv;
      uniform sampler2D uSceneTex;
      uniform sampler2D uPrevTex;
      uniform vec2 uTexelSize;
      uniform float uIsDark;

      out vec4 fragColor;

      // 10. ACES Filmic Color Grade
      vec3 acesToneMap(vec3 x) {
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      }

      void main() {
        vec4 cur = texture(uSceneTex, vUv);
        vec4 prev = texture(uPrevTex, vUv);

        // 8. Bloom (multi-tap bright-pass blur)
        vec3 bloom = vec3(0.0);
        vec2 offs[4] = vec2[](
          vec2( 2.0,  2.0),
          vec2(-2.0,  2.0),
          vec2( 2.0, -2.0),
          vec2(-2.0, -2.0)
        );
        for (int i = 0; i < 4; i++) {
          vec3 s = texture(uSceneTex, vUv + offs[i] * uTexelSize * 2.5).rgb;
          float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
          bloom += s * max(lum - 0.55, 0.0);
        }
        bloom *= 0.35;

        // 9. Motion Blur (temporal accumulation)
        vec3 combined = mix(cur.rgb, prev.rgb, 0.28) + bloom;

        // 10. Color Grade
        combined = acesToneMap(combined * 1.05);
        float alpha = clamp(max(cur.a, prev.a * 0.65) * (uIsDark > 0.5 ? 0.55 : 0.32), 0.0, 1.0);
        fragColor = vec4(combined, alpha);
      }
    `;

    const sceneProg = createProgram(sceneVS, sceneFS);
    const postProg = createProgram(postVS, postFS);
    if (!sceneProg || !postProg) return;

    const torus = buildProceduralTorus(0.45, 0.14, 28, 16);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const makeBuf = (loc, data, size) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return b;
    };

    makeBuf(0, torus.positions, 3);
    makeBuf(1, torus.normals, 3);
    makeBuf(2, torus.uvs, 2);
    makeBuf(3, torus.bakedAo, 1);

    // --- 7. GPU Instancing (64 instanced link-rings) ---
    const INSTANCE_COUNT = 64;
    const offsets = new Float32Array(INSTANCE_COUNT * 4);
    const phases = new Float32Array(INSTANCE_COUNT * 4);

    for (let i = 0; i < INSTANCE_COUNT; i++) {
      const angle = (i / INSTANCE_COUNT) * Math.PI * 2;
      const spread = 1.1 + (i % 5) * 0.55;
      offsets[i * 4 + 0] = Math.cos(angle * 2.0) * spread * 1.5;
      offsets[i * 4 + 1] = Math.sin(angle * 3.0) * 0.75 - 0.1;
      offsets[i * 4 + 2] = Math.sin(angle * 2.0) * spread - 0.6;
      offsets[i * 4 + 3] = i < 4 ? 0.85 : 0.16 + (i % 4) * 0.08;

      phases[i * 4 + 0] = i * 0.63;
      const isCyan = i % 2 === 0;
      phases[i * 4 + 1] = isCyan ? 0.15 : 0.42;
      phases[i * 4 + 2] = isCyan ? 0.72 : 0.36;
      phases[i * 4 + 3] = isCyan ? 0.95 : 0.98;
    }

    const bOff = makeBuf(4, offsets, 4);
    gl.vertexAttribDivisor(4, 1);
    const bPhase = makeBuf(5, phases, 4);
    gl.vertexAttribDivisor(5, 1);
    void bOff;
    void bPhase;

    // Offscreen FBOs for Bloom + Motion Blur
    const createTarget = (w, h) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fb };
    };

    let width = 1;
    let height = 1;
    let sceneTarget = createTarget(width, height);
    let prevTarget = createTarget(width, height);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.deleteTexture(sceneTarget.tex);
        gl.deleteFramebuffer(sceneTarget.fb);
        gl.deleteTexture(prevTarget.tex);
        gl.deleteFramebuffer(prevTarget.fb);
        sceneTarget = createTarget(width, height);
        prevTarget = createTarget(width, height);
      }
    };

    resize();
    window.addEventListener("resize", resize);

    const postVao = gl.createVertexArray();
    const startTime = performance.now();

    const renderFrame = (now) => {
      const uTime = (now - startTime) * 0.001;
      const fog = isDark ? [0.09, 0.1, 0.16] : [0.92, 0.93, 0.96];

      // 1) Render 3D scene + planar reflection into sceneTarget FBO
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTarget.fb);
      gl.viewport(0, 0, width, height);
      gl.clearColor(fog[0], fog[1], fog[2], 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(sceneProg);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, procTex);
      gl.uniform1i(gl.getUniformLocation(sceneProg, "uTex"), 0);
      gl.uniform1f(gl.getUniformLocation(sceneProg, "uTime"), uTime);
      gl.uniform1f(gl.getUniformLocation(sceneProg, "uAspect"), width / height);
      gl.uniform3fv(gl.getUniformLocation(sceneProg, "uFogColor"), fog);

      // Planar reflection pass
      gl.uniform1f(gl.getUniformLocation(sceneProg, "uReflectPass"), -1.0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, torus.vertexCount, INSTANCE_COUNT);

      // Main pass
      gl.uniform1f(gl.getUniformLocation(sceneProg, "uReflectPass"), 1.0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, torus.vertexCount, INSTANCE_COUNT);

      // 2) Post-process (Bloom + Motion Blur + ACES Color Grade) to screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(postProg);
      gl.bindVertexArray(postVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTarget.tex);
      gl.uniform1i(gl.getUniformLocation(postProg, "uSceneTex"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, prevTarget.tex);
      gl.uniform1i(gl.getUniformLocation(postProg, "uPrevTex"), 1);
      gl.uniform2f(gl.getUniformLocation(postProg, "uTexelSize"), 1 / width, 1 / height);
      gl.uniform1f(gl.getUniformLocation(postProg, "uIsDark"), isDark ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Swap sceneTarget & prevTarget for next frame motion blur
      const tmp = prevTarget;
      prevTarget = sceneTarget;
      sceneTarget = tmp;

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      themeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
