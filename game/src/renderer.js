// The WebGL 2 renderer: compiles the programs, uploads meshes and canvas textures, and draws a
// frame in order: sky, lit opaque meshes, then blended sprites; at speed the frame goes to an
// off-screen target first and a last pass smears it outward (SPEED_FRAGMENT). It knows nothing
// about racing.
import { LIT_FRAGMENT, LIT_VERTEX, SKY_FRAGMENT, SKY_VERTEX, SPEED_FRAGMENT, SPRITE_FRAGMENT, SPRITE_VERTEX } from './shaders.js';
import { mat4 } from './math3d.js';

/** Floats per vertex of a lit mesh: position 3, normal 3, colour 4, uv 2. */
export const LIT_STRIDE = 12;
/** Floats per vertex of a sprite: position 3, uv 2, colour 4. */
export const SPRITE_STRIDE = 9;
const SPRITE_CAPACITY = 24000;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`shader: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

function link(gl, vertex, fragment) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`program: ${gl.getProgramInfoLog(program)}`);
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i += 1) {
    const info = gl.getActiveUniform(program, i);
    uniforms[info.name] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms, attrib: (name) => gl.getAttribLocation(program, name) };
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const lit = link(gl, LIT_VERTEX, LIT_FRAGMENT);
  const sky = link(gl, SKY_VERTEX, SKY_FRAGMENT);
  const sprite = link(gl, SPRITE_VERTEX, SPRITE_FRAGMENT);
  const speed = link(gl, SKY_VERTEX, SPEED_FRAGMENT);
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  const identityModel = mat4();
  const size = { width: 1, height: 1 };

  // The sky is one triangle that covers the screen.
  const skyVao = gl.createVertexArray();
  gl.bindVertexArray(skyVao);
  const skyBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const skyPos = sky.attrib('a_pos');
  gl.enableVertexAttribArray(skyPos);
  gl.vertexAttribPointer(skyPos, 2, gl.FLOAT, false, 0, 0);

  // Sprites share one streaming buffer, refilled for every batch.
  const spriteVao = gl.createVertexArray();
  gl.bindVertexArray(spriteVao);
  const spriteBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, SPRITE_CAPACITY * SPRITE_STRIDE * 4, gl.DYNAMIC_DRAW);
  const spriteAttribs = [['a_pos', 3, 0], ['a_uv', 2, 12], ['a_color', 4, 20]];
  for (const [name, n, offset] of spriteAttribs) {
    const loc = sprite.attrib(name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, SPRITE_STRIDE * 4, offset);
  }
  gl.bindVertexArray(null);

  function createTexture(source, { repeat = false, mipmap = true } = {}) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (mipmap) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    return texture;
  }

  const white = document.createElement('canvas');
  white.width = white.height = 4;
  const wctx = white.getContext('2d');
  wctx.fillStyle = '#fff';
  wctx.fillRect(0, 0, 4, 4);
  const whiteTexture = createTexture(white, { mipmap: false });

  /** Upload interleaved lit vertices (LIT_STRIDE floats each) and 32-bit indices. */
  function createMesh(vertices, indices) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    const layout = [['a_pos', 3, 0], ['a_normal', 3, 12], ['a_color', 4, 24], ['a_uv', 2, 40]];
    for (const [name, n, offset] of layout) {
      const loc = lit.attrib(name);
      if (loc < 0) continue;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, LIT_STRIDE * 4, offset);
    }
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, vbo, ibo, count: indices.length };
  }

  function deleteMesh(mesh) {
    if (!mesh) return;
    gl.deleteVertexArray(mesh.vao);
    gl.deleteBuffer(mesh.vbo);
    gl.deleteBuffer(mesh.ibo);
  }

  function resize(pixelRatio) {
    const ratio = Math.min(pixelRatio || window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    size.width = width;
    size.height = height;
    return size;
  }

  let frameEnv = null;
  let frameCamera = null;
  const head = { pos: [0, -1000, 0], dir: [1, 0, 0], on: 0 };

  // The off-screen target for the speed pass: a multisampled colour and depth buffer drawn into,
  // resolved into a texture the pass reads. Made (and remade) at the canvas size when first needed.
  const target = { width: 0, height: 0, msaa: null, color: null, depth: null, resolve: null, texture: null };
  let frameBlur = 0;
  const blurCenter = [0.5, 0.55];

  function ensureTarget() {
    if (target.width === size.width && target.height === size.height) return;
    if (target.msaa) {
      gl.deleteFramebuffer(target.msaa);
      gl.deleteRenderbuffer(target.color);
      gl.deleteRenderbuffer(target.depth);
      gl.deleteFramebuffer(target.resolve);
      gl.deleteTexture(target.texture);
    }
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    target.msaa = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.msaa);
    target.color = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, target.color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, size.width, size.height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, target.color);
    target.depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, target.depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, size.width, size.height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, target.depth);
    target.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size.width, size.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    target.resolve = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.resolve);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    target.width = size.width;
    target.height = size.height;
  }

  /**
   * How strong the speed pass is this frame (0 draws straight to the screen) and where on screen
   * (0..1, y up) the car is heading. Set before beginFrame.
   */
  function setSpeedBlur(strength, cx = 0.5, cy = 0.55) {
    frameBlur = Math.max(0, Math.min(1, strength));
    blurCenter[0] = cx;
    blurCenter[1] = cy;
  }

  /** Finish the frame: with the speed pass on, resolve the off-screen frame and smear it to the screen. */
  function endFrame() {
    if (frameBlur <= 0.01) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.msaa);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.resolve);
    gl.blitFramebuffer(0, 0, size.width, size.height, 0, 0, size.width, size.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, size.width, size.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(speed.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.uniform1i(speed.uniforms.u_scene, 0);
    gl.uniform1f(speed.uniforms.u_strength, frameBlur);
    gl.uniform2f(speed.uniforms.u_center, blurCenter[0], blurCenter[1]);
    gl.bindVertexArray(skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  function setHeadlights(pos, dir, on) {
    head.pos[0] = pos[0]; head.pos[1] = pos[1]; head.pos[2] = pos[2];
    head.dir[0] = dir[0]; head.dir[1] = dir[1]; head.dir[2] = dir[2];
    head.on = on;
  }

  /** Clear, paint the sky for `camera` under `env`, and prepare the lit program's shared uniforms. */
  function beginFrame(camera, env, time) {
    frameEnv = env;
    frameCamera = camera;
    if (frameBlur > 0.01) {
      ensureTarget();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.msaa);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, size.width, size.height);
    gl.clearColor(env.fogColor[0], env.fogColor[1], env.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);

    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(sky.program);
    const u = sky.uniforms;
    gl.uniform3fv(u.u_right, camera.basis.right);
    gl.uniform3fv(u.u_up, camera.basis.up);
    gl.uniform3fv(u.u_forward, camera.basis.forward);
    gl.uniform2f(u.u_tan, camera.tanX, camera.tanY);
    gl.uniform3fv(u.u_zenith, env.zenith);
    gl.uniform3fv(u.u_horizon, env.horizon);
    gl.uniform3fv(u.u_sunDir, env.sunDir);
    gl.uniform3fv(u.u_sunColor, env.sunDisc);
    gl.uniform1f(u.u_stars, env.stars);
    gl.uniform1f(u.u_clouds, env.clouds);
    gl.uniform1f(u.u_time, time);
    gl.bindVertexArray(skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(lit.program);
    const l = lit.uniforms;
    gl.uniformMatrix4fv(l.u_viewProj, false, camera.viewProj);
    gl.uniform3fv(l.u_sunDir, env.sunDir);
    gl.uniform3fv(l.u_sunColor, env.sunColor);
    gl.uniform3fv(l.u_skyAmbient, env.skyAmbient);
    gl.uniform3fv(l.u_groundAmbient, env.groundAmbient);
    gl.uniform3fv(l.u_fogColor, env.fogColor);
    gl.uniform2f(l.u_fogRange, env.fogNear, env.fogFar);
    gl.uniform3fv(l.u_eye, camera.eye);
    gl.uniform3fv(l.u_headPos, head.pos);
    gl.uniform3fv(l.u_headDir, head.dir);
    gl.uniform1f(l.u_headOn, head.on);
    gl.uniform1f(l.u_time, time);
    gl.uniform1f(l.u_alpha, 1);
    gl.uniform1i(l.u_tex, 0);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Draw one lit mesh with a texture (white when none), a model matrix and an rgb tint plus shine. */
  function drawMesh(mesh, texture, model, tint) {
    if (!mesh || mesh.count === 0) return;
    const l = lit.uniforms;
    gl.bindTexture(gl.TEXTURE_2D, texture || whiteTexture);
    gl.uniformMatrix4fv(l.u_model, false, model || identityModel);
    if (tint) gl.uniform4f(l.u_tint, tint[0], tint[1], tint[2], tint[3]);
    else gl.uniform4f(l.u_tint, 1, 1, 1, 0.05);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
  }

  /** Draw a lit mesh see-through (`alpha` 0..1), blended over what is already drawn. */
  function drawTranslucent(mesh, texture, model, tint, alpha) {
    const l = lit.uniforms;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.uniform1f(l.u_alpha, alpha);
    drawMesh(mesh, texture, model, tint);
    gl.uniform1f(l.u_alpha, 1);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  /**
   * Draw `vertexCount` sprite vertices from `data` (SPRITE_STRIDE floats each). mode 0 is a round
   * puff, 1 a strip, 2 a soft box; additive blending for light, alpha blending otherwise.
   */
  function drawSprites(data, vertexCount, mode, additive) {
    if (vertexCount === 0) return;
    const count = Math.min(vertexCount, SPRITE_CAPACITY);
    gl.useProgram(sprite.program);
    gl.uniformMatrix4fv(sprite.uniforms.u_viewProj, false, frameCamera.viewProj);
    gl.uniform1f(sprite.uniforms.u_mode, mode);
    gl.enable(gl.BLEND);
    if (additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.bindVertexArray(spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * SPRITE_STRIDE);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(lit.program);
  }

  return {
    gl,
    size,
    whiteTexture,
    resize,
    createTexture,
    createMesh,
    deleteMesh,
    beginFrame,
    endFrame,
    setSpeedBlur,
    drawMesh,
    drawTranslucent,
    drawSprites,
    setHeadlights,
    get env() {
      return frameEnv;
    },
  };
}
