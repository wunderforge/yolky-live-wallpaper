import * as T from 'three';

// The outer roll catches light; the dimple lets the background show through.
// Bake once per scene, not per tap. A loose, asymmetric edge avoids smoke
// rings, and a crescent of cool grey keeps the light plume visible on snow.
export function chimneyVapour(){
 const N=64,pixels=new Uint8Array(N*N*4),smooth=T.MathUtils.smoothstep;
 for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++){
   const x=(i+.5)*2/N-1,y=(j+.5)*2/N-1;
   const a=Math.atan2(y,x),r=Math.hypot(x,y)/(1+.066*Math.sin(3*a+.8)+.044*Math.cos(5*a-.35)+.025*Math.sin(7*a));
   const bowl=Math.hypot(x+.12+y*.25,(y-.065)*1.39),roll=smooth(bowl,.035,.535);
   const light=(.65+.35*roll)*(.55+.45*smooth(y,-.56,.42))*(1-smooth(r,.54,.91));
   pixels[k++]=Math.round(142+111*light);
   pixels[k++]=Math.round(163+87*light);
   pixels[k++]=Math.round(188+55*light);
   pixels[k++]=Math.round((148+75*roll)*(1-smooth(r,.43,.92)));
 }
 const tex=new T.DataTexture(pixels,N,N);
 tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
 return tex;
}
