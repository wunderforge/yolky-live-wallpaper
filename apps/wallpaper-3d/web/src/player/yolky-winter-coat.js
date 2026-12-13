import * as T from 'three';

// A tiny brushed nap, not a second shell. Brush in rest coordinates, so
// the strokes move with the skinned coat, never with the camera or floor.
// Mipmaps coalesce the strands at ordinary wallpaper scale.
let nap;
function brushedNap(){
  if(nap)return nap;
  const N=128, pixels=new Uint8Array(N*N);
  let seed=37;
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  pixels.fill(128);
  // Overlapping tapered locks, rather than continuous stripes. Wrap all
  // four edges so downsampling never introduces a seam across the ruff.
  for(let i=0;i<3100;i++){
    const x=next()*N,y=next()*N,slope=(next()-.5)*.43;
    const tone=(next()-.39)*139,len=6+Math.floor(next()*14);
    for(let t=0;t<len;t++){
      const at=((y+t)&127)*N+((x+t*slope)&127);
      const weight=1-Math.abs(t*2/len-1);
      pixels[at]=Math.round(pixels[at]*(1-weight)+(128+tone)*weight);
    }
  }
  nap=new T.DataTexture(pixels,N,N,T.RedFormat);
  nap.wrapS=nap.wrapT=T.RepeatWrapping;nap.magFilter=T.LinearFilter;
  nap.generateMipmaps=true;nap.minFilter=T.LinearMipmapLinearFilter;nap.needsUpdate=true;
  return nap;
}

export function winterCoat(shader){
  shader.uniforms.ylNap={value:brushedNap()};
  shader.vertexShader='varying vec3 ylBind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    ylBind=position;
  `);
  shader.fragmentShader='varying vec3 ylBind;\nuniform sampler2D ylNap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    // +Z is towards the nose. Don't frost the eyes, brows, muzzle or feet.
    vec3 furP=ylBind;
    float cheek=smoothstep(.145,.27,abs(furP.x));
    float mane=1.-smoothstep(.42,.64,furP.z);
    float coat=smoothstep(.24,.56,furP.y)*max(mane,cheek*(1.-smoothstep(.80,.92,furP.z)));
    float flow=abs(furP.x)+.17*furP.y*furP.y+.22*furP.z;
    vec2 brush=vec2(flow,furP.y-.39*furP.z);
    float nap=texture2D(ylNap,brush*vec2(1.54,1.31)).r-.50;
    float graze=1.-clamp(dot(normal,geometryViewDir),0.,1.);
    float sheen=coat*graze*graze;
    outgoingLight+=coat*nap*(vec3(.044)+.22*diffuseColor.rgb)
                 +sheen*(vec3(.039,.043,.051)+.09*diffuseColor.rgb);
    #include <opaque_fragment>
  `);
}
