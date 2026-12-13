// Fictional winter weather, independent of the viewer's civil clock and of
// wildlife RNG. One sample works after a week asleep; nothing runs offscreen.
const clear  ={state:'clear', snow:0,   wind:.14, veil:0,   clear:1,   cloud:.08};
const flurry ={state:'flurry',snow:.26, wind:.30, veil:.06, clear:.54, cloud:.46};
const light  ={state:'light', snow:.56, wind:.54, veil:.28, clear:.16, cloud:.72};
const heavy  ={state:'heavy', snow:1,   wind:1,   veil:1,   clear:0,   cloud:1};

export function winterWeatherPreset(kind,out={}){
  switch(kind){
    case 'clear': return Object.assign(out,clear);
    case 'flurry':return Object.assign(out,flurry);
    case 'light': return Object.assign(out,light);
    case 'heavy': return Object.assign(out,heavy);
    default:throw new RangeError('Unknown winter weather preset: '+kind);
  }
}

function noise(i){
  let x=Math.imul(i^(i>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
function airMass(i){
  const n=noise(i);
  if(n<.46)return clear;
  if(n<.66)return flurry;
  // Leave some lighter air between two heavy showers.
  return n<.86||noise(i-1)>=.86?light:heavy;
}
function ease(x){
  const v=Math.min(1,Math.max(0,x));
  return v*v*(3-2*v);
}
const mix=(a,b,p)=>a+(b-a)*p;
const span=47*60;

export function winterWeather(seconds,out={}){
  const t=Number.isFinite(seconds)?seconds:0;
  // Crossing time varies by +/-7 min (33–61 min between fronts). Including
  // cloud lead/lag, each blend finishes well before the next sampling window.
  const i=Math.round(t/span);
  const offset=t-i*span-(noise(i+19379)-.5)*840;
  const a=airMass(i-1),b=airMass(i);
  const p=ease((offset+300)/600);
  const arriving=b.snow>a.snow;
  // Clouds start gathering six minutes before the first flakes; the sky
  // stays veiled after the last ones. Sunlight follows cloud, not snowfall.
  const sky=ease((offset+300+(arriving?360:-360))/600);
  out.cloud=mix(a.cloud,b.cloud,sky);
  out.clear=mix(a.clear,b.clear,sky);
  // Small swells within a shower, without turning a dry spell into drizzle.
  const j=Math.floor(t/353);
  const swell=.88+.12*mix(noise(j+607),noise(j+608),ease((t-j*353)/353));
  out.wind=mix(a.wind,b.wind,p)*swell;
  out.snow=mix(a.snow,b.snow,p)*swell;
  out.veil=mix(a.veil,b.veil,arriving?p*p:p*(2-p))*swell*swell;
  // Diagnostic label only. Draw with the continuous fields above.
  out.state=out.snow===0?'clear':out.snow<.4?'flurry':out.snow<.76?'light':'heavy';
  return out;
}
