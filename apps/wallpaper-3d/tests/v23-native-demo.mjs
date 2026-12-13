import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
const activity=file('android/PreviewActivity.java','utf8');
const bridge=file('android/SnowWebView.java','utf8');
const allowed=new Set(Array.from(bridge.matchAll(/case "([^"]+)":/g),m=>m[1]));
for(const name of ['keys','wx','sky','alpine']){
 const options=activity.match(new RegExp('String\\[\\] '+name+'=\\{([^}]+)\\}'))?.[1];
 assert.ok(options,'test cannot locate the native list '+name);
 for(const [_,key] of options.matchAll(/"([^"]*)"/g))assert.ok(!key||allowed.has(key),key+' silently reset to live');
}
assert.match(bridge,/&world=alpine&quality=/);
for(const language of ['values','values-zh']){
 const s=file('android/res/'+language+'/alpine_strings.xml','utf8');
 for(const key of ['review_alpine','alpine_overview','alpine_bakery','alpine_walk','alpine_shore','alpine_bears','alpine_traveller','alpine_traveller_camp','alpine_camp_setup','alpine_camp_tend','alpine_camp_pack'])assert.ok(s.includes('name="'+key+'"'));
}
console.log('PASS all Android weather, astronomy and Alpine scene options reach their actual WebView modes');
