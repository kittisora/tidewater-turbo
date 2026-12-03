// GLSL ES 3.00 sources for the three programs: lit geometry (world, cars, signs), the sky dome
// drawn as one screen triangle, and soft sprites (smoke, sparks, skid marks, light pools).

export const LIT_VERTEX = `#version 300 es
in vec3 a_pos;
in vec3 a_normal;
in vec4 a_color;
in vec2 a_uv;
uniform mat4 u_viewProj;
uniform mat4 u_model;
out vec3 v_normal;
out vec4 v_color;
out vec2 v_uv;
out vec3 v_world;
void main() {
  vec4 world = u_model * vec4(a_pos, 1.0);
  v_world = world.xyz;
  v_normal = mat3(u_model) * a_normal;
  v_color = a_color;
  v_uv = a_uv;
  gl_Position = u_viewProj * world;
}`;

export const LIT_FRAGMENT = `#version 300 es
precision highp float;
in vec3 v_normal;
in vec4 v_color;
in vec2 v_uv;
in vec3 v_world;
uniform sampler2D u_tex;
uniform vec3 u_sunDir;
uniform vec3 u_sunColor;
uniform vec3 u_skyAmbient;
uniform vec3 u_groundAmbient;
uniform vec3 u_fogColor;
uniform vec2 u_fogRange;
uniform vec3 u_eye;
uniform vec4 u_tint;
uniform vec3 u_headPos;
uniform vec3 u_headDir;
uniform float u_headOn;
uniform float u_time;
uniform float u_alpha;
out vec4 outColor;
void main() {
  vec3 base = v_color.rgb * texture(u_tex, v_uv).rgb * u_tint.rgb;
  vec3 n = normalize(v_normal);
  vec3 toEye = u_eye - v_world;
  float dist = length(toEye);
  vec3 viewDir = toEye / max(dist, 0.001);
  if (dot(n, viewDir) < 0.0) n = -n;
  float diffuse = max(dot(n, u_sunDir), 0.0);
  float hemi = n.y * 0.5 + 0.5;
  vec3 light = u_sunColor * diffuse + mix(u_groundAmbient, u_skyAmbient, hemi);
  vec3 h = normalize(u_sunDir + viewDir);
  float spec = pow(max(dot(n, h), 0.0), 40.0) * u_tint.a;
  // The leading car's headlights: a soft cone of warm light ahead of it, felt mostly at night.
  vec3 toFrag = v_world - u_headPos;
  float hd = length(toFrag);
  float cone = dot(toFrag / max(hd, 0.001), u_headDir);
  float beam = u_headOn * smoothstep(0.82, 0.97, cone) * clamp(1.0 - hd / 75.0, 0.0, 1.0) * step(0.5, hd);
  light += vec3(1.0, 0.92, 0.75) * beam * 1.8;
  vec3 color = base * light + u_sunColor * spec;
  // Vertex alpha below 1 marks glowing surfaces: lamps, windows, lava, neon.
  float glow = 1.0 - v_color.a;
  color = mix(color, base * 1.25, glow);
  float fog = clamp((dist - u_fogRange.x) / (u_fogRange.y - u_fogRange.x), 0.0, 1.0);
  fog = fog * fog * (3.0 - 2.0 * fog);
  outColor = vec4(mix(color, u_fogColor, fog * (1.0 - glow * 0.5)), u_alpha);
}`;

export const SKY_VERTEX = `#version 300 es
in vec2 a_pos;
out vec2 v_ndc;
void main() {
  v_ndc = a_pos;
  gl_Position = vec4(a_pos, 0.99999, 1.0);
}`;

export const SKY_FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_ndc;
uniform vec3 u_right;
uniform vec3 u_up;
uniform vec3 u_forward;
uniform vec2 u_tan;
uniform vec3 u_zenith;
uniform vec3 u_horizon;
uniform vec3 u_sunDir;
uniform vec3 u_sunColor;
uniform float u_stars;
uniform float u_clouds;
uniform float u_time;
out vec4 outColor;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec3 dir = normalize(u_forward + v_ndc.x * u_tan.x * u_right + v_ndc.y * u_tan.y * u_up);
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 color = mix(u_horizon, u_zenith, pow(h, 0.55));
  float s = max(dot(dir, u_sunDir), 0.0);
  color += u_sunColor * (pow(s, 900.0) * 3.0 + pow(s, 14.0) * 0.28 + pow(s, 3.0) * 0.08);
  if (u_clouds > 0.0 && dir.y > 0.0) {
    vec2 uv = dir.xz / (dir.y + 0.12) * 1.6 + vec2(u_time * 0.01, 0.0);
    float c = noise(uv) * 0.6 + noise(uv * 2.3) * 0.3 + noise(uv * 5.1) * 0.1;
    c = smoothstep(0.52, 0.85, c) * u_clouds * smoothstep(0.0, 0.25, dir.y);
    color = mix(color, mix(u_horizon, vec3(1.0), 0.65), c);
  }
  if (u_stars > 0.0 && dir.y > 0.0) {
    vec2 g = floor(dir.xz / (dir.y + 0.35) * 260.0);
    float r = hash(g);
    color += vec3(step(0.9965, r) * u_stars * smoothstep(0.02, 0.3, dir.y) * (0.5 + 0.5 * hash(g + 3.1)));
  }
  outColor = vec4(color, 1.0);
}`;

/**
 * The speed pass, drawn over the finished frame (with SKY_VERTEX's screen triangle): the picture is
 * smeared outward from the point the car is heading for, more toward the edges and more the faster
 * the car goes, and the corners darken, so speed shows in a still frame.
 */
export const SPEED_FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_ndc;
uniform sampler2D u_scene;
uniform float u_strength;
uniform vec2 u_center;
out vec4 outColor;
void main() {
  vec2 uv = v_ndc * 0.5 + 0.5;
  vec2 d = uv - u_center;
  float r = length(d * vec2(1.6, 1.0));
  float k = u_strength * smoothstep(0.16, 0.8, r) * 0.11;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    sum += texture(u_scene, uv - d * k * (float(i) / 11.0)).rgb;
  }
  vec3 color = sum / 12.0;
  color *= 1.0 - 0.3 * u_strength * smoothstep(0.5, 1.15, r);
  outColor = vec4(color, 1.0);
}`;

export const SPRITE_VERTEX = `#version 300 es
in vec3 a_pos;
in vec2 a_uv;
in vec4 a_color;
uniform mat4 u_viewProj;
out vec2 v_uv;
out vec4 v_color;
void main() {
  v_uv = a_uv;
  v_color = a_color;
  gl_Position = u_viewProj * vec4(a_pos, 1.0);
}`;

export const SPRITE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_uv;
in vec4 v_color;
uniform float u_mode;
out vec4 outColor;
void main() {
  float a;
  if (u_mode < 0.5) {
    // Round soft puff.
    float r = length(v_uv * 2.0 - 1.0);
    a = 1.0 - smoothstep(0.15, 1.0, r);
  } else {
    // Strip with soft long edges (skid marks, blob shadows).
    float e = abs(v_uv.x * 2.0 - 1.0);
    float l = abs(v_uv.y * 2.0 - 1.0);
    a = (1.0 - smoothstep(0.55, 1.0, e)) * (1.0 - smoothstep(0.7, 1.0, l * u_mode * 0.5));
  }
  outColor = vec4(v_color.rgb, v_color.a * a);
}`;
