import {melbourneCivil} from './sky-preview.js';
import {winterWeather} from './winter-weather.js';

export const labSeasons=Object.freeze(['spring','summer','autumn','winter']);
const profiles=Object.freeze({
 spring:{month:9,offset:11,green:1,autumn:0,meadowWarmth:.28,groundFrost:.14,warmth:.47,homeFire:.7,waterIce:.06,flower:1,ridgeDry:.18,cover:.13},
 summer:{month:11,offset:11,green:.86,autumn:0,meadowWarmth:1,groundFrost:0,warmth:1,homeFire:0,waterIce:0,flower:.57,ridgeDry:1,cover:0},
 autumn:{month:3,offset:10,green:.53,autumn:1,meadowWarmth:.60,groundFrost:.04,warmth:.30,homeFire:1,waterIce:.02,flower:.04,ridgeDry:.58,cover:.02},
 winter:{month:6,offset:10,green:.14,autumn:0,meadowWarmth:.05,groundFrost:.76,warmth:0,homeFire:1,waterIce:1,flower:0,ridgeDry:0,cover:.84},
});
const conditions={
 spring:{state:'clear',snow:0,wind:.20,veil:.035,clear:.70,cloud:.31},
 summer:{state:'clear',snow:0,wind:.12,veil:0,clear:.95,cloud:.12},
 autumn:{state:'clear',snow:0,wind:.36,veil:.028,clear:.70,cloud:.26},
 winter:{state:'flurry',snow:.28,wind:.35,veil:.095,clear:.47,cloud:.53},
};
export function seasonLabProfile(name,now=Date.now(),out={}){
 if(!labSeasons.includes(name))return null;
 const {month,offset,...profile}=profiles[name];
 const year=melbourneCivil(now).year;
 return Object.assign(out,profile,{name,lab:true,day:Date.UTC(year,month,15),second:Date.UTC(year,month,15,15-offset)/1000});
}
export function seasonLabWeather(name,out){
 if(!labSeasons.includes(name))return false;
 return Object.assign(out,conditions[name]);
}

// Calendar is independent from the preview's simulated hour and the household's
// monotonic deadlines. Melbourne's meteorological seasons change at midnight
// on Mar/Jun/Sep/Dec 1, not at UTC midnight or at a solstice.
export function melbourneSeason(ms=Date.now()){
 const {month}=melbourneCivil(ms);
 return ['summer','autumn','winter','spring'][Math.floor((month%12)/3)];
}

// Reuse the accepted seasonal art without a preview clock, preview meal or
// new save. "lab" selects the shader variant, not access to preview controls.
export function calendarProfile(name){
 if(!labSeasons.includes(name))return null;
 const {month,offset,...style}=profiles[name];
 return {...style,name,lab:true,calendar:true};
}

// Keep the same drifting air masses, with no pretend sensor/forecast data.
// Warm months bring passing cloud and breeze, not snow or frozen lakes.
export function seasonalWeather(name,second,out={}){
 winterWeather(second,out);
 if(name!=='winter'){
   const summer=name==='summer';
   out.cloud*=summer?.62:.84;
   out.wind*=summer?.60:.83;
   out.veil*=summer?.10:.24;
   out.clear=1-out.cloud;
   out.snow=0;out.state=out.cloud>.44?'cloudy':'clear';
 }
 return out;
}
