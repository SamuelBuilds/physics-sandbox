// Draws every particle as a round dot, in a single WebGL draw call.
const VERTEX_SHADER = `#version 300 es
in float x;
in float y;
in float prevX;
in float prevY;
uniform vec2 screen;      // CSS pixels
uniform float blend;      // 0 = previous physics step, 1 = current step
uniform float dotSize;    // device pixels
uniform float radius;     // CSS pixels
void main() {
  vec2 p = mix(vec2(prevX, prevY), vec2(x, y), blend);
  // After a bounce the previous position is beyond the wall, so stop at the wall.
  p = min(max(p, vec2(radius)), screen - radius) / screen;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  gl_PointSize = dotSize;
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float; // must match the vertex shader, because they share dotSize
uniform float dotSize;
out vec4 colour;
void main() {
  float fromEdge = (0.5 - distance(gl_PointCoord, vec2(0.5))) * dotSize;
  float alpha = clamp(fromEdge, 0.0, 1.0);
  colour = vec4(vec3(1.0, 0.706, 0.329) * alpha, alpha);
}`;

const FIELDS = ['x', 'y', 'prevX', 'prevY'];

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    throw new Error(`Shader: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

export function createRenderer(canvas, { maxParticles }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) throw new Error('WebGL 2 is not available');

  let buffers;
  let uniforms;
  let pixelRatio = 1;
  let width = 1;
  let height = 1;

  function setUp() {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Shader link: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);

    buffers = FIELDS.map((name) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, maxParticles * 4, gl.DYNAMIC_DRAW);
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 1, gl.FLOAT, false, 0, 0);
      return buffer;
    });

    uniforms = {
      screen: gl.getUniformLocation(program, 'screen'),
      blend: gl.getUniformLocation(program, 'blend'),
      dotSize: gl.getUniformLocation(program, 'dotSize'),
      radius: gl.getUniformLocation(program, 'radius'),
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.063, 0.078, 0.110, 1);
  }

  function resize(newWidth, newHeight, newPixelRatio) {
    width = Math.max(1, newWidth);
    height = Math.max(1, newHeight);
    pixelRatio = newPixelRatio;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
  }

  function draw(world, blend) {
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (world.count === 0) return;
    for (let f = 0; f < FIELDS.length; f++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[f]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, world[FIELDS[f]], 0, world.count);
    }
    gl.uniform2f(uniforms.screen, width, height);
    gl.uniform1f(uniforms.blend, blend);
    gl.uniform1f(uniforms.radius, world.radius);
    gl.uniform1f(uniforms.dotSize, world.radius * 2 * pixelRatio);
    gl.drawArrays(gl.POINTS, 0, world.count);
  }

  // Phones may take the graphics context away while the page is in the background.
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', setUp);

  setUp();
  return { resize, draw };
}
