import { ShaderMaterial, Vector2, type Texture, type Vector4 } from 'three';
import type { Uniform } from '../frame';
import { CLOUD_SHADOW_GLSL, NOISE_GLSL } from '../render/atmosphere';
import { EDGE_REACH } from './PoolShape';

interface WaterOptions {
  time: Uniform<number>;
  edgeDistance: Texture;
  size: Vector2;
  /** x, z, idade e força de cada ondinha. */
  ripples: Vector4[];
  /** x, z, raio e presença de cada planta que está boiando. */
  floaters: Vector4[];
}

export const createWaterMaterial = ({
  time,
  edgeDistance,
  size,
  ripples,
  floaters,
}: WaterOptions) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: time,
      uEdge: { value: edgeDistance },
      uSize: { value: size },
      uRipples: { value: ripples },
      uFloaters: { value: floaters },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main(){ vWorld = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.); }`,
    fragmentShader: `
      uniform float uTime; varying vec3 vWorld;
      uniform sampler2D uEdge; uniform vec2 uSize;
      uniform vec4 uRipples[${ripples.length}]; uniform vec4 uFloaters[${floaters.length}];
      ${NOISE_GLSL}
      ${CLOUD_SHADOW_GLSL}
      vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      // teia de luz do fundo
      float web(vec2 p, float t){
        vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y), o = hash2(i + g); o = .5 + .38 * sin(t + 6.283 * o);
          float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d;
        }
        return b - a;
      }
      void main(){
        vec2 p = vWorld.xz;
        float edge = texture2D(uEdge, p / uSize + .5).r * ${EDGE_REACH.toFixed(2)} - .165;
        vec2 q = p + .05 * vec2(sin(p.y * 5. + uTime * 1.1), cos(p.x * 4.6 + uTime * .9));

        vec3 color = mix(vec3(.24, .78, .86), vec3(.07, .55, .77), smoothstep(.02, .46, edge));
        float alpha = .62;
        float w1 = web(q * 2.3, uTime * .9), w2 = web(q * 1.45 + 7., uTime * .6 + 2.);
        float aw = fwidth(w1) * .8 + .012;
        float lines = 1. - smoothstep(.055 - aw, .055 + aw, w1);
        color = mix(color, vec3(.62, .95, .97), lines * .75); alpha = mix(alpha, .9, lines);
        color = mix(color, vec3(.33, .84, .91), (1. - smoothstep(.10, .13, w2)) * .45);

        // ondinhas que se espalham
        for (int i = 0; i < ${ripples.length}; i++) {
          float age = uRipples[i].z; if (age >= 1.6) continue;
          float r = distance(p, uRipples[i].xy), fade = 1. - age / 1.6;
          for (int j = 0; j < 2; j++) {
            float radius = (age - .16 * float(j)) * .62 * uRipples[i].w;
            float ring = smoothstep(.030 * fade + .012, .0, abs(r - radius)) * step(.0, radius);
            color = mix(color, vec3(.93, 1., 1.), ring * fade); alpha = max(alpha, ring * fade);
          }
        }

        // espuma na borda
        float n = noise(p * 7. + uTime * .35) * .6 + noise(p * 15. - uTime * .3) * .4, e = .022 + .050 * n;
        float aa = fwidth(edge) + .004;
        float foam = 1. - smoothstep(e - aa, e + aa, edge);
        float foamLine = (1. - smoothstep(.010, .010 + aa, abs(edge - (.105 + .045 * n)))) * .6;
        color = mix(color, vec3(1.), max(foam, foamLine)); alpha = max(alpha, max(foam * .98, foamLine));

        // aro de espuma em volta de cada planta que está boiando
        for (int i = 0; i < ${floaters.length}; i++) {
          float there = uFloaters[i].w; if (there <= .01) continue;
          vec2 v = p - uFloaters[i].xy; float rp = length(v), an = atan(v.y, v.x);
          float R = uFloaters[i].z + .016 * sin(an * 5. + uTime * 1.6) + .010 * sin(an * 3. - uTime * 1.1) + .008 * sin(uTime * 2.1);
          float ar = fwidth(rp) + .004;
          color = mix(color, color * vec3(.62, .80, .86), (1. - smoothstep(R - .10, R, rp)) * there);
          float inner = 1. - smoothstep(.024, .024 + ar, abs(rp - R));
          float outer = (1. - smoothstep(.006, .006 + ar, abs(rp - R - .085))) * step(.35, .5 + .5 * sin(an * 2. + uTime * .8)) * .8;
          float ring = max(inner, outer) * there;
          color = mix(color, vec3(1.), ring); alpha = max(alpha, ring);
        }

        // brilhos
        vec2 c = floor(p * 2.6), fr = fract(p * 2.6) - .5; float h = hash(c);
        float blink = pow(max(0., sin(uTime * 1.3 + h * 40.)), 18.) * step(.62, h);
        vec2 af = abs(fr); float star = smoothstep(.030, .0, af.x * af.y * 9.) * smoothstep(.20, .0, length(fr));
        color = mix(color, vec3(1.), star * blink); alpha = max(alpha, star * blink);

        color *= cloudShadow(p, uTime);
        gl_FragColor = vec4(pow(color, vec3(2.2)), alpha);
        #include <colorspace_fragment>
      }`,
  });
