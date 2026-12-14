// 只对星尘取样。保留一张清晰底片，在两级较小的纹理上提取近光与漫射光。
Evergreen.bloom = function (gl) {
  const vertex = `
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner*.5+.5;
      gl_Position=vec4(corner,0.,1.);
    }`;
  const passes = [];
  function make(source) {
    const program = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 uv; uniform sampler2D image;' + source],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    passes.push(program);
    return program;
  }

  const reduce = make(`
    uniform vec2 stride;
    void main() {
      vec2 opposite=vec2(stride.x,-stride.y);
      vec3 a=texture2D(image,uv-stride).rgb+texture2D(image,uv+stride).rgb;
      vec3 b=texture2D(image,uv-opposite).rgb+texture2D(image,uv+opposite).rgb;
      gl_FragColor=vec4((a+b)*.25,1.);
    }`);
  const blur = make(`
    uniform vec2 stride;
    void main(){
      vec3 c=texture2D(image,uv).rgb*.24;
      for(int i=1;i<=3;i++){
        vec2 delta=(2.*float(i)-.65)*stride;
        float weight=i==1?.22:i==2?.119:.041;
        c+=weight*(texture2D(image,uv+delta).rgb+texture2D(image,uv-delta).rgb);
      }
      gl_FragColor=vec4(c,1.);
    }`);
  const combine = make(`
    uniform sampler2D sharp, soft;
    uniform float gain;
    uniform vec2 center;
    uniform vec3 light;
    void main(){
      vec3 base=texture2D(sharp,uv).rgb;
      vec3 radiance=texture2D(image,uv).rgb;
      vec3 glow=texture2D(soft,uv).rgb;
      float area=dot(glow,vec3(.23,.69,.08));
      vec3 veil=(.17+.85*smoothstep(.016,.131,area))*glow;
      float radius=length(uv-center);
      float energy=exp(-16.*radius)+.094*exp(-6.*radius)+.69*exp(-51.*radius);
      vec3 iris=light*energy*vec3(1.39,.94,.94);
      base=mix(base,radiance,.33*min(gain,1.));
      vec3 reflected=1.-exp(-gain*(radiance*.36+veil*.96+iris));
      vec3 color = base+(1.-base)*reflected;
      gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)));
    }`);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const uniforms = new Map(
    passes.map((program) => [
      program,
      Object.fromEntries(
        ['corner', 'image', 'stride', 'sharp', 'soft', 'gain', 'center', 'light'].map((name) => [
          name,
          name === 'corner' ? gl.getAttribLocation(program, name) : gl.getUniformLocation(program, name),
        ])
      ),
    ])
  );

  const color = Evergreen.colors.light.match(/[a-f0-9]{2}/gi).map((v) => parseInt(v, 16) / 255);
  function target() {
    const texture = gl.createTexture(),
      buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { texture, buffer };
  }
  const full = target(),
    mid = target(),
    half = target(),
    work = target();

  function allocate(surface, w, h) {
    surface.w = w;
    surface.h = h;
    gl.bindTexture(gl.TEXTURE_2D, surface.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, surface.buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, surface.texture, 0);
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  }
  function begin() {
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight;
    if (w !== full.w || h !== full.h) {
      const smallW = Math.max(1, Math.round(w / 4)),
        smallH = Math.max(1, Math.round(h / 4));
      if (
        !allocate(full, w, h) ||
        !allocate(mid, Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2))) ||
        !allocate(half, smallW, smallH) ||
        !allocate(work, smallW, smallH)
      ) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return false;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, full.buffer);
    return true;
  }
  function sample(index, surface, location) {
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.bindTexture(gl.TEXTURE_2D, surface.texture);
    gl.uniform1i(location, index);
  }
  function draw(program, source, dest, x, y, gain = 0) {
    const loc = uniforms.get(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dest ? dest.buffer : null);
    gl.viewport(0, 0, (dest || full).w, (dest || full).h);
    gl.useProgram(program);
    gl.enableVertexAttribArray(loc.corner);
    gl.vertexAttribPointer(loc.corner, 2, gl.FLOAT, false, 0, 0);
    sample(0, source, loc.image);
    if (program === combine) {
      sample(1, full, loc.sharp);
      sample(2, half, loc.soft);
      gl.uniform1f(loc.gain, gain);
      gl.uniform2f(loc.center, x, y);
      gl.uniform3fv(loc.light, color);
    } else gl.uniform2f(loc.stride, x / source.w, y / source.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(loc.corner);
  }
  function end(gain, ratio, cx, cy) {
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    draw(reduce, full, mid, 0.5, 0.5);
    draw(reduce, mid, half, 0.5, 0.5);
    draw(blur, half, work, ratio * 0.82, 0);
    draw(blur, work, half, 0, ratio * 0.82);
    draw(combine, mid, null, cx, cy, gain);
    gl.activeTexture(gl.TEXTURE0);
  }
  return { begin, end };
};
