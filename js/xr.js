// The virtual TV. The game is rendered once, flat, and the finished picture is drawn on a rectangle in the room,
// so the game never pays for two eyes. An optional quad layer lets the headset draw that rectangle itself.
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('no answer from the headset')), ms))]);
export class TV {
  // The quad layer is sharper but has not been proven on a real headset yet, so it is opt-in: add ?layer=1 to the address.
  static useLayer = new URLSearchParams(location.search).get('layer') === '1';
  constructor(renderer, gl) { this.r = renderer; this.gl = gl; this.session = null; this.size = 3.4; this.dist = 2.7; this.lift = 0; this.held = null; this.c = [0, 0, -2.7]; this.face = [0, 0, 0]; }
  static async support() { const x = navigator.xr; if (!x) return { vr: false, ar: false }; const q = m => x.isSessionSupported(m).catch(() => false); const [vr, ar] = await Promise.all([q('immersive-vr'), q('immersive-ar')]); return { vr, ar }; }
  // Nothing in here may wait on the headset once the session exists: until the first frame is drawn the player
  // only sees the system's loading dots, and some answers never come before that frame.
  async enter(mode, w, h, onEnd, step = () => {}) {
    const gl = this.gl; this.w = w; this.h = h; this.mode = mode; this.hz = 72; step('asking the headset for a session');
    const s = await navigator.xr.requestSession(mode, { optionalFeatures: TV.useLayer ? ['layers', 'local'] : ['local'] });
    s.addEventListener('end', () => { this.session = null; this.layer = null; this.base = null; this.binding = null; if (this.fb) { gl.deleteFramebuffer(this.fb); this.fb = null; } this.held = null; onEnd(); });
    try {
      step('preparing graphics'); if (gl.makeXRCompatible) await soon(gl.makeXRCompatible(), 3000);
      step('finding the room'); this.space = await soon(s.requestReferenceSpace('local'), 3000).catch(() => null) || await s.requestReferenceSpace('viewer');
      step('making the screen'); if (TV.useLayer) this.tryLayer(s, w, h); if (!this.layer) this.useBase(s);
    } catch (e) { s.end().catch(() => {}); throw e; }
    this.session = s; step('waiting for the first picture'); return s;
  }
  // called once pictures are flowing
  setRate() { const s = this.session; try { const rates = s.supportedFrameRates ? Array.from(s.supportedFrameRates) : []; const want = rates.includes(72) ? 72 : rates[0]; this.hz = want || s.frameRate || 72; if (want && s.frameRate !== want) s.updateTargetFrameRate(want).catch(() => { this.hz = s.frameRate || 72; }); } catch { this.hz = 72; } }
  tryLayer(s, w, h) {
    if (typeof XRWebGLBinding === 'undefined') return; const gl = this.gl;
    try {
      this.binding = new XRWebGLBinding(s, gl); this.layer = this.binding.createQuadLayer({ space: this.space, viewPixelWidth: w, viewPixelHeight: h, layout: 'mono', colorFormat: gl.RGBA8, transform: this.xf(), width: this.size / 2, height: this.size * h / w / 2 });
      try { this.layer.quality = 'text-optimized'; } catch { /* older browser */ } s.updateRenderState({ layers: [this.layer] }); this.fb = gl.createFramebuffer();
    } catch (e) { console.warn('quad layer unavailable, using fallback', e); this.layer = null; }
  }
  useBase(s) { this.layer = null; this.base = new XRWebGLLayer(s, this.gl, { antialias: false, alpha: true, depth: false, stencil: false, framebufferScaleFactor: 1.25 }); try { this.base.fixedFoveation = 0; } catch { /* not supported */ } s.updateRenderState({ baseLayer: this.base }); this.makeQuad(); }
  // The screen is a centre (c) and the point it faces (face), so wherever it is put it stays upright and turned to the player.
  xf() {
    const [cx, cy, cz] = this.c, dx = cx - this.face[0], dy = cy - this.face[1], dz = cz - this.face[2], flat = Math.hypot(dx, dz); if (flat > .02) this.yaw = Math.atan2(-dx, -dz);
    const a = (this.yaw || 0) / 2, e = Math.atan2(dy, flat) / 2, sy = Math.sin(a), cs = Math.cos(a), sx = Math.sin(e), cx2 = Math.cos(e);
    return new XRRigidTransform({ x: cx, y: cy, z: cz }, { x: cs * sx, y: sy * cx2, z: -sy * sx, w: cs * cx2 });
  }
  place() { // apply a changed size or distance
    const d = this.c.map((v, i) => v - this.face[i]), l = Math.hypot(...d) || 1; this.c = d.map((v, i) => this.face[i] + v / l * this.dist); this.push();
  }
  push() { if (!this.layer) return; this.layer.transform = this.xf(); this.layer.width = this.size / 2; this.layer.height = this.size * this.h / this.w / 2; }
  // put the screen in front of wherever the player is looking now, as high (lift, an angle) and as far away as they last had it
  recenter(frame) {
    const p = frame?.getViewerPose(this.space); if (!p) return; const m = p.transform.matrix, o = p.transform.position, yaw = Math.atan2(m[8], m[10]), f = Math.cos(this.lift) * this.dist;
    this.face = [o.x, o.y, o.z]; this.c = [o.x - Math.sin(yaw) * f, o.y + Math.sin(this.lift) * this.dist, o.z - Math.cos(yaw) * f]; this.push();
  }
  // Hold a grip and the screen hangs on that hand like something at the end of a stick. That hand's joystick pulls it
  // nearer or pushes it away, and makes it smaller or bigger. Returns 'grab' or 'drop' when that happens.
  grab(frame, dt, allowed) {
    const srcs = [...this.session.inputSources], down = s => (s.gamepad?.buttons[1]?.value || 0) > .5 || !!s.gamepad?.buttons[1]?.pressed; let ev = null;
    if (this.held && (!allowed || !srcs.includes(this.held.src) || !down(this.held.src))) { this.held = null; const d = this.c.map((v, i) => v - this.face[i]); this.dist = Math.hypot(...d); this.lift = Math.asin(d[1] / this.dist); ev = 'drop'; }
    const was = this.grips || new Set(); this.grips = new Set(srcs.filter(down));
    const start = !this.held && allowed && !ev ? srcs.find(s => this.grips.has(s) && !was.has(s)) : null, src = this.held?.src || start; if (!src) return ev;
    const pose = frame.getPose(src.targetRaySpace, this.space), head = frame.getViewerPose(this.space); if (!pose || !head) return ev; const m = pose.transform.matrix, hp = head.transform.position, h = [m[12], m[13], m[14]];
    if (start) { const d = this.c.map((v, i) => v - h[i]); this.held = { src, off: [0, 4, 8].map(k => d[0] * m[k] + d[1] * m[k + 1] + d[2] * m[k + 2]) }; ev = 'grab'; }
    const H = this.held, ax = src.gamepad.axes, sx = ax.length >= 4 ? ax[2] : ax[0] || 0, sy = ax.length >= 4 ? ax[3] : ax[1] || 0, live = v => Math.abs(v) < .25 ? 0 : v;
    const X = Math.abs(sx) > Math.abs(sy); if (X) this.size = Math.max(1, Math.min(8, this.size * Math.exp(live(sx) * dt * .9))); else { const k = Math.exp(-live(sy) * dt * 1.1), l = Math.hypot(...H.off) * k; if (l > .6 && l < 9) H.off = H.off.map(v => v * k); }
    const to = [0, 1, 2].map(r => h[r] + H.off[0] * m[r] + H.off[1] * m[4 + r] + H.off[2] * m[8 + r]), hd = [hp.x, hp.y, hp.z], near = Math.hypot(...to.map((v, i) => v - hd[i])); if (near < .6) return ev;
    const s = 1 - Math.exp(-16 * dt); this.c = this.c.map((v, i) => v + (to[i] - v) * s); this.face = this.face.map((v, i) => v + (hd[i] - v) * s); this.push(); return ev;
  }
  makeQuad() { // fallback for browsers without layers: draw the picture as a textured rectangle for each eye
    if (this.prog) return; const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }; const p = this.prog = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nuniform mat4 P,V,M;uniform vec2 S;out vec2 u;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);u=q;gl_Position=P*V*M*vec4((q-.5)*S,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;in vec2 u;uniform sampler2D t;uniform float G;uniform vec2 S;out vec4 c;void main(){vec2 e=min(u,1.-u)/fwidth(u);float a=clamp(min(e.x,e.y),0.,1.);vec3 p=texture(t,u).rgb;vec2 q=min(u,1.-u)*S;p=mix(p,vec3(1.,.36,.13),G*(1.-smoothstep(.012,.016,min(q.x,q.y))));c=vec4(p*a,a);}')); gl.linkProgram(p); this.loc = Object.fromEntries(['P', 'V', 'M', 'S', 't', 'G'].map(n => [n, gl.getUniformLocation(p, n)])); this.vao = gl.createVertexArray();
  }
  // copy the finished picture (a three render target) to the headset
  present(frame, rt) {
    const gl = this.gl, src = this.r.properties.get(rt);
    if (this.layer) {
      const sub = this.binding.getSubImage(this.layer, frame), v = sub.viewport; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src.__webglFramebuffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sub.colorTexture, 0); gl.colorMask(true, true, true, true); gl.blitFramebuffer(0, 0, rt.width, rt.height, v.x, v.y, v.x + v.width, v.y + v.height, gl.COLOR_BUFFER_BIT, rt.width === v.width ? gl.NEAREST : gl.LINEAR);
    } else {
      const pose = frame.getViewerPose(this.space); gl.bindFramebuffer(gl.FRAMEBUFFER, this.base.framebuffer); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (pose) { gl.useProgram(this.prog); gl.bindVertexArray(this.vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.r.properties.get(rt.texture).__webglTexture); gl.uniform1i(this.loc.t, 0); gl.uniformMatrix4fv(this.loc.M, false, this.xf().matrix); gl.uniform1f(this.loc.G, this.held ? 1 : 0); gl.uniform2f(this.loc.S, this.size, this.size * this.h / this.w); for (const v of pose.views) { const vp = this.base.getViewport(v); gl.viewport(vp.x, vp.y, vp.width, vp.height); gl.uniformMatrix4fv(this.loc.P, false, v.projectionMatrix); gl.uniformMatrix4fv(this.loc.V, false, v.transform.inverse.matrix); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.bindVertexArray(null); }
    }
    this.r.resetState();
  }
}
