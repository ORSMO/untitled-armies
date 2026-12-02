(function(){
'use strict';

// The forge is intentionally data-only: the campaign UI owns inventory changes,
// while the battle engine consumes the resolved tactical profile.
const catalog={
 sword:{
  id:'sword',name:'Sword',baseWeapon:'sword',
  baseProfile:{reach:36,damage:1,handling:1,weight:1.55},
  baseWeapons:{
   shortsword:{name:'Short sword',profile:{reach:31,damage:.91,handling:.83,weight:1}},
   sword:{name:'Arming sword',profile:{reach:36,damage:1,handling:1,weight:1.55}},
   greatsword:{name:'Greatsword',profile:{reach:47,damage:1.25,handling:1.24,weight:3.35}}
  },
  parts:{
   blade:[
    {id:'short',name:'Short blade',reach:-3,damage:.92,handling:1.08,weight:-.18,cost:{gold:2,iron:1}},
    {id:'arming',name:'Arming blade',reach:0,damage:1,handling:1,weight:0,cost:{gold:3,iron:2}},
    {id:'long',name:'Long blade',reach:3,damage:1.03,handling:.96,weight:.12,cost:{gold:4,iron:3}},
    {id:'broad',name:'Broad blade',reach:1,damage:1.1,handling:.91,weight:.28,cost:{gold:5,iron:3}}
   ],
   guard:[
    {id:'plain',name:'Plain guard',reach:0,damage:0,handling:1.02,weight:-.08,cost:{gold:1,iron:1}},
    {id:'cross',name:'Cross guard',reach:0,damage:1.02,handling:1,weight:.08,cost:{gold:2,iron:1}},
    {id:'swept',name:'Swept guard',reach:0,damage:1.04,handling:.97,weight:.18,cost:{gold:3,iron:2}},
    {id:'ring',name:'Ring guard',reach:0,damage:1.06,handling:.93,weight:.24,cost:{gold:4,iron:2}}
   ],
   grip:[
    {id:'cord',name:'Cord grip',reach:0,damage:0,handling:1.06,weight:-.08,cost:{gold:1,timber:1}},
    {id:'leather',name:'Leather wrap',reach:0,damage:1.04,handling:1.03,weight:0,cost:{gold:2,timber:1}},
    {id:'ribbed',name:'Ribbed grip',reach:0,damage:1.06,handling:1,weight:.06,cost:{gold:2,timber:1,tools:1}},
    {id:'long',name:'Long grip',reach:1,damage:1.08,handling:.96,weight:.16,cost:{gold:3,timber:2,tools:1}}
   ],
   pommel:[
    {id:'small',name:'Small pommel',reach:0,damage:.97,handling:1.04,weight:-.08,cost:{gold:1,iron:1}},
    {id:'round',name:'Round pommel',reach:0,damage:1,handling:1,weight:0,cost:{gold:2,iron:1}},
    {id:'weighted',name:'Weighted pommel',reach:0,damage:1.04,handling:.96,weight:.2,cost:{gold:3,iron:2}},
    {id:'counterweight',name:'Counterweight pommel',reach:0,damage:1.03,handling:1.04,weight:.12,cost:{gold:4,iron:2,tools:1}}
   ]
  }
 },
 spear:{
  id:'spear',name:'Spear',baseWeapon:'spear',
  baseProfile:{reach:65,damage:1.02,handling:1.04,weight:2},
  baseWeapons:{
   spear:{name:'Infantry spear',profile:{reach:65,damage:1.02,handling:1.04,weight:2}},
   pike:{name:'Long pike',profile:{reach:89,damage:1.13,handling:1.28,weight:3.7}},
   lance:{name:'Cavalry lance',profile:{reach:56,damage:1.23,handling:1.24,weight:2.5}}
  },
  parts:{
   head:[
    {id:'leaf',name:'Leaf head',reach:0,damage:1.02,handling:1,weight:0,cost:{gold:2,iron:1}},
    {id:'narrow',name:'Narrow point',reach:0,damage:1.08,handling:1.02,weight:-.06,cost:{gold:3,iron:2}},
    {id:'broad',name:'Broad head',reach:0,damage:1.1,handling:.94,weight:.16,cost:{gold:4,iron:2}},
    {id:'winged',name:'Winged head',reach:1,damage:1.12,handling:.96,weight:.2,cost:{gold:5,iron:3,tools:1}}
   ],
   shaft:[
    {id:'short',name:'Short ash shaft',reach:-7,damage:0,handling:1.08,weight:-.24,cost:{gold:1,timber:1}},
    {id:'standard',name:'Ash shaft',reach:0,damage:0,handling:1,weight:0,cost:{gold:2,timber:2}},
    {id:'long',name:'Long ash shaft',reach:7,damage:0,handling:.94,weight:.2,cost:{gold:3,timber:3,tools:1}},
    {id:'reinforced',name:'Reinforced shaft',reach:3,damage:1.05,handling:.96,weight:.28,cost:{gold:4,timber:2,iron:1,tools:1}}
   ],
   butt:[
    {id:'plain',name:'Plain butt',reach:0,damage:0,handling:1.02,weight:-.06,cost:{gold:1}},
    {id:'ferrule',name:'Iron ferrule',reach:0,damage:1.03,handling:1,weight:.05,cost:{gold:2,iron:1}},
    {id:'weighted',name:'Weighted butt',reach:0,damage:1.08,handling:.94,weight:.2,cost:{gold:3,iron:1}},
    {id:'capped',name:'Steel cap',reach:0,damage:1.05,handling:.96,weight:.14,cost:{gold:4,iron:2,tools:1}}
   ]
  }
 },
 axe:{
  id:'axe',name:'Axe',baseWeapon:'axe',
  baseProfile:{reach:43,damage:1.38,handling:1.38,weight:3.8},
  baseWeapons:{
   axe:{name:'Battle axe',profile:{reach:43,damage:1.38,handling:1.38,weight:3.8}}
  },
  parts:{
   head:[
    {id:'hatchet',name:'Hatchet head',reach:-5,damage:.93,handling:1.12,weight:-.4,cost:{gold:2,iron:1}},
    {id:'bearded',name:'Bearded head',reach:0,damage:1,handling:1,weight:0,cost:{gold:3,iron:2}},
    {id:'broad',name:'Broad head',reach:1,damage:1.08,handling:.94,weight:.24,cost:{gold:4,iron:2}},
    {id:'crescent',name:'Crescent head',reach:2,damage:1.13,handling:.89,weight:.42,cost:{gold:6,iron:3,tools:1}}
   ],
   haft:[
    {id:'short',name:'Short haft',reach:-3,damage:.97,handling:1.08,weight:-.18,cost:{gold:1,timber:1}},
    {id:'standard',name:'Hickory haft',reach:0,damage:1,handling:1,weight:0,cost:{gold:2,timber:2}},
    {id:'long',name:'Long haft',reach:4,damage:1.02,handling:.94,weight:.2,cost:{gold:3,timber:3,tools:1}},
    {id:'reinforced',name:'Reinforced haft',reach:2,damage:1.06,handling:.93,weight:.3,cost:{gold:4,timber:2,iron:1,tools:1}}
   ],
   grip:[
    {id:'cord',name:'Cord grip',reach:0,damage:.96,handling:1.08,weight:-.08,cost:{gold:1,timber:1}},
    {id:'leather',name:'Leather wrap',reach:0,damage:1,handling:1.03,weight:0,cost:{gold:2,timber:1}},
    {id:'twohand',name:'Two-hand wrap',reach:0,damage:1.06,handling:.98,weight:.1,cost:{gold:3,timber:2,tools:1}},
    {id:'strapped',name:'Strapped grip',reach:0,damage:1.03,handling:1.05,weight:.08,cost:{gold:4,timber:1,iron:1,tools:1}}
   ]
  }
 },
 bow:{
  id:'bow',name:'Bow',baseWeapon:'bow',
  baseProfile:{range:1005,ideal:645,damage:1.28,draw:.62,reload:.64,weight:1.1,speed:520},
  baseWeapons:{
   bow:{name:'War bow',profile:{range:1005,ideal:645,damage:1.28,draw:.62,reload:.64,weight:1.1,speed:520,ammo:18,momentum:48,stamina:5,loft:46,twoHand:true}},
   horsebow:{name:'Compact horse bow',profile:{range:710,ideal:420,damage:1.02,draw:.43,reload:.52,weight:.65,speed:475,ammo:24,momentum:39,stamina:3.6,loft:53,twoHand:true}}
  },
  parts:{
   limbs:[
    {id:'compact',name:'Compact limbs',range:-35,ideal:-20,damage:.93,handling:1.08,weight:-.12,cost:{gold:2,timber:1}},
    {id:'balanced',name:'Balanced limbs',range:0,ideal:0,damage:1,handling:1,weight:0,cost:{gold:3,timber:2,tools:1}},
    {id:'long',name:'Long limbs',range:70,ideal:45,damage:1.04,handling:.93,weight:.18,cost:{gold:4,timber:3,tools:1}},
    {id:'war',name:'War limbs',range:45,ideal:30,damage:1.1,handling:.88,weight:.3,cost:{gold:6,timber:3,tools:2}}
   ],
   grip:[
    {id:'light',name:'Light grip',range:-10,ideal:-5,damage:.97,handling:1.07,weight:-.08,cost:{gold:1,timber:1}},
    {id:'ergonomic',name:'Ergonomic grip',range:0,ideal:0,damage:1.02,handling:1.03,weight:0,cost:{gold:2,timber:1}},
    {id:'reinforced',name:'Reinforced grip',range:12,ideal:8,damage:1.05,handling:.96,weight:.12,cost:{gold:3,timber:2,tools:1}},
    {id:'precision',name:'Precision grip',range:0,ideal:18,damage:1.04,handling:1,weight:.06,cost:{gold:4,timber:1,iron:1,tools:1}}
   ],
   string:[
    {id:'linen',name:'Linen string',range:-15,ideal:-5,damage:.96,handling:1.05,weight:-.02,cost:{gold:1,timber:1}},
    {id:'silk',name:'Silk string',range:20,ideal:10,damage:1.02,handling:1,weight:.02,cost:{gold:3,timber:1}},
    {id:'waxed',name:'Waxed string',range:10,ideal:0,damage:1,handling:1.08,weight:.04,cost:{gold:3,timber:1,tools:1}},
    {id:'braided',name:'Braided war string',range:35,ideal:20,damage:1.08,handling:.9,weight:.12,cost:{gold:5,timber:2,tools:1}}
   ]
  }
 },
 finishes:[
  {id:'quick',name:'Quick',damage:.96,handling:1.08,weight:.94,cost:{gold:3,iron:0,timber:0,tools:0}},
  {id:'balanced',name:'Balanced',damage:1,handling:1,weight:1,cost:{gold:5,iron:1,timber:0,tools:0}},
  {id:'heavy',name:'Heavy',damage:1.1,handling:.91,weight:1.1,cost:{gold:8,iron:2,timber:0,tools:1}}
 ]
};
// V2 is opt-in. Keep the V1 catalog byte-for-byte compatible for saved builds,
// presets, and bows; V2 tunes the old melee parts in a separate catalog copy.
const catalogV2=copy(catalog);
const v2Effects={
 sword:{
  blade:{short:[.94,.95,.93,.96],arming:[1,1,1,1],long:[1.02,1.02,1.04,1],broad:[1.06,1.08,1.07,1.02]},
  guard:{plain:[1,1,.98,.94],cross:[1,1.02,1.01,1.05],swept:[.98,1.01,1.01,1.06],ring:[1.02,1.04,1.03,1.10]},
  grip:{cord:[.95,.94,.95,.94],leather:[.99,.98,1,1],ribbed:[1,1.02,1.02,1.01],long:[1.02,1.06,1.04,1.02]},
  pommel:{small:[.96,.97,.96,.96],round:[1,1,1,1],weighted:[1.06,1.08,1.08,1.02],counterweight:[.95,.97,1.02,1.03]}
 },
 spear:{
  head:{leaf:[1,1,1,1],narrow:[.98,.98,1.05,1],broad:[1.05,1.05,1.08,.98],winged:[1.04,1.07,1.10,1.01]},
  shaft:{short:[.94,.93,.95,.94],standard:[1,1,1,1],long:[1.03,1.05,1.06,1],reinforced:[1.02,1.02,1.07,1.03]},
  butt:{plain:[.98,.98,.97,.96],ferrule:[1,1,1,1.02],weighted:[1.05,1.07,1.08,1.03],capped:[1.02,1.03,1.04,1.06]}
 },
 axe:{
  head:{hatchet:[.95,.92,.93,.94],bearded:[1,1,1,1],broad:[1.05,1.05,1.08,.98],crescent:[1.08,1.10,1.12,.96]},
  haft:{short:[.95,.94,.94,.94],standard:[1,1,1,1],long:[1.05,1.06,1.07,1],reinforced:[1.03,1.04,1.09,1.02]},
  grip:{cord:[.95,.93,.95,.94],leather:[.99,.98,1,1],twohand:[1.04,1.07,1.07,1.01],strapped:[.97,.97,1.02,1.05]}
 }
};
for(const category of ['sword','spear','axe']){
 for(const [slot,parts] of Object.entries(catalogV2[category].parts))for(const part of parts){
  // Retain every V1 part and its identity while damping stacked V1 multipliers.
  part.damage=1+((part.damage||1)-1)*.35;
  part.handling=1+((part.handling||1)-1)*.35;
  part.weight=(part.weight||0)*.62;
  if(Number.isFinite(part.reach))part.reach*=.78;
  const [recovery,stamina,impact,guard]=v2Effects[category][slot][part.id]||[1,1,1,1];
  Object.assign(part,{recovery,stamina,impact,guard});
 }
}
catalogV2.finishes=catalog.finishes.map(finish=>({...finish,
 damage:1+((finish.damage||1)-1)*.45,handling:1+((finish.handling||1)-1)*.45,
 weight:1+((finish.weight||1)-1)*.55,
 recovery:finish.id==='quick'?.95:finish.id==='heavy'?1.06:1,
 stamina:finish.id==='quick'?.95:finish.id==='heavy'?1.08:1,
 impact:finish.id==='quick'?.97:finish.id==='heavy'?1.05:1,
 guard:finish.id==='quick'?.94:finish.id==='heavy'?1.06:1
}));
catalogV2.sword.parts.blade.push(
 {id:'hollow',name:'Hollow-ground blade',reach:-1,damage:1.03,handling:1.03,weight:-.10,
  recovery:.94,stamina:.96,impact:.98,guard:1,cost:{gold:5,iron:3,tools:1},unlockId:'forge-part:valdoria-hollow-blade',source:'Valdoria'}
);
catalogV2.sword.parts.guard.push(
 {id:'knuckle',name:'Knuckle guard',reach:0,damage:.99,handling:.97,weight:.15,
  recovery:1.03,stamina:1.02,impact:1,guard:1.12,cost:{gold:5,iron:3,tools:1},unlockId:'forge-part:valdoria-knuckle-guard',source:'Valdoria'}
);
catalogV2.spear.parts.head.push(
 {id:'crowwing',name:'Crow-wing head',reach:2,damage:1.03,handling:.97,weight:.12,
  recovery:1.03,stamina:1.04,impact:1.12,guard:1.06,cost:{gold:6,iron:3,tools:1},unlockId:'forge-part:granitehall-crowwing-head',source:'Granitehall'}
);
catalogV2.spear.parts.shaft.push(
 {id:'socketed',name:'Socketed ash shaft',reach:4,damage:1,handling:.99,weight:.10,
  recovery:1.01,stamina:1.02,impact:1.06,guard:1.08,cost:{gold:5,timber:3,iron:1,tools:1},unlockId:'forge-part:granitehall-socketed-shaft',source:'Granitehall'}
);
catalogV2.axe.parts.head.push(
 {id:'longbeard',name:'Long-bearded head',reach:2,damage:1.03,handling:.98,weight:.16,
  recovery:1.04,stamina:1.02,impact:1.10,guard:1.02,cost:{gold:5,iron:3,tools:1},unlockId:'forge-part:frostheim-longbeard-head',source:'Frostheim'}
);
catalogV2.axe.parts.grip.push(
 {id:'frostbound',name:'Frost-bound leather wrap',reach:0,damage:1,handling:1.04,weight:.04,
  recovery:.97,stamina:.96,impact:1.01,guard:1.04,cost:{gold:4,timber:1,tools:1},unlockId:'forge-part:frostheim-frostbound-grip',source:'Frostheim'}
);
const baseCosts={
 sword:{gold:8,iron:2,timber:0,tools:1},
 spear:{gold:6,iron:1,timber:1,tools:1},
 axe:{gold:10,iron:3,timber:2,tools:1},
 bow:{gold:11,iron:0,timber:3,tools:1}
};
const presets=[
 {id:'recruit-sidearm',name:'Recruit’s sidearm',role:'infantry',unit:'Recruit infantry',baseWeapon:'sword',build:{category:'sword',blade:'short',guard:'plain',grip:'cord',pommel:'small',finish:'quick'}},
 {id:'shield-infantry',name:'Shield infantry sword',role:'infantry',unit:'Shield infantry',baseWeapon:'sword',build:{category:'sword',blade:'arming',guard:'cross',grip:'leather',pommel:'round',finish:'balanced'}},
 {id:'veteran-sword',name:'Veteran arming sword',role:'infantry',unit:'Veteran infantry',baseWeapon:'sword',build:{category:'sword',blade:'long',guard:'swept',grip:'ribbed',pommel:'counterweight',finish:'balanced'}},
 {id:'heavy-infantry',name:'Heavy infantry cleaver',role:'infantry',unit:'Heavy infantry',baseWeapon:'greatsword',build:{category:'sword',blade:'broad',guard:'ring',grip:'long',pommel:'weighted',finish:'heavy'}},
 {id:'archer-sidearm',name:'Archer’s short sword',role:'archer',unit:'Archer',baseWeapon:'shortsword',build:{category:'sword',blade:'short',guard:'plain',grip:'leather',pommel:'small',finish:'quick'}},
 {id:'cavalry-sword',name:'Cavalry arming sword',role:'cavalry',unit:'Cavalry',baseWeapon:'sword',build:{category:'sword',blade:'long',guard:'swept',grip:'leather',pommel:'counterweight',finish:'quick'}},
 {id:'recruit-spear',name:'Recruit’s spear',role:'infantry',unit:'Spear infantry',baseWeapon:'spear',build:{category:'spear',head:'leaf',shaft:'standard',butt:'plain',finish:'balanced'}},
 {id:'shield-spear',name:'Shieldwall spear',role:'infantry',unit:'Shield spearman',baseWeapon:'spear',build:{category:'spear',head:'narrow',shaft:'short',butt:'ferrule',finish:'quick'}},
 {id:'pike-infantry',name:'Long pike',role:'infantry',unit:'Pikeman',baseWeapon:'pike',build:{category:'spear',head:'narrow',shaft:'long',butt:'capped',finish:'heavy'}},
 {id:'cavalry-lance',name:'Cavalry spear',role:'cavalry',unit:'Cavalry lancer',baseWeapon:'lance',build:{category:'spear',head:'broad',shaft:'long',butt:'weighted',finish:'heavy'}},
 {id:'horse-archer-sidearm',name:'Horse archer’s spear',role:'horseArcher',unit:'Horse archer',baseWeapon:'spear',build:{category:'spear',head:'leaf',shaft:'short',butt:'plain',finish:'quick'}},
 {id:'recruit-axe',name:'Recruit’s hand axe',role:'infantry',unit:'Axe infantry',baseWeapon:'axe',build:{category:'axe',head:'hatchet',haft:'short',grip:'cord',finish:'quick'}},
 {id:'veteran-axe',name:'Veteran battle axe',role:'infantry',unit:'Veteran axe infantry',baseWeapon:'axe',build:{category:'axe',head:'broad',haft:'reinforced',grip:'strapped',finish:'balanced'}},
 {id:'heavy-axe',name:'Heavy crescent axe',role:'infantry',unit:'Heavy axe infantry',baseWeapon:'axe',build:{category:'axe',head:'crescent',haft:'long',grip:'twohand',finish:'heavy'}},
 {id:'foot-warbow',name:'Foot archer’s war bow',role:'archer',unit:'Foot archer',baseWeapon:'bow',build:{category:'bow',limbs:'long',grip:'ergonomic',string:'silk',finish:'balanced'}},
 {id:'veteran-warbow',name:'Veteran war bow',role:'archer',unit:'Veteran archer',baseWeapon:'bow',build:{category:'bow',limbs:'war',grip:'reinforced',string:'braided',finish:'heavy'}},
 {id:'light-archer-bow',name:'Light archer’s bow',role:'archer',unit:'Light archer',baseWeapon:'bow',build:{category:'bow',limbs:'compact',grip:'light',string:'waxed',finish:'quick'}},
 {id:'horsebow-mounted',name:'Mounted archer’s bow',role:'horseArcher',unit:'Horse archer',baseWeapon:'horsebow',build:{category:'bow',limbs:'compact',grip:'light',string:'waxed',finish:'quick'}}
];
const categories=['sword','spear','axe','bow'];
const finishById=Object.fromEntries(catalog.finishes.map(item=>[item.id,item]));
const finishByIdV2=Object.fromEntries(catalogV2.finishes.map(item=>[item.id,item]));
const presetById=Object.fromEntries(presets.map(item=>[item.id,item]));
const regionalPatterns=[
 {id:'valdoria-arming-sword',unlockId:'forge-pattern:valdoria-arming-sword',name:'Valdorian Arming Sword',
  style:'Hollow-ground arming sword',factionId:6,settlementId:48,sourceName:'Valdoria',difficulty:36,
  category:'sword',baseWeapon:'sword',parts:[
   {id:'forge-part:valdoria-hollow-blade',name:'Hollow-ground blade',slot:'blade',partId:'hollow'},
   {id:'forge-part:valdoria-knuckle-guard',name:'Knuckle guard',slot:'guard',partId:'knuckle'}
  ],build:{version:2,category:'sword',baseWeapon:'sword',blade:'hollow',guard:'knuckle',grip:'leather',pommel:'counterweight',
   finish:'balanced',quality:'standard',patternId:'valdoria-arming-sword',difficulty:36,name:'Valdorian Arming Sword'}},
 {id:'frostheim-bearded-axe',unlockId:'forge-pattern:frostheim-bearded-axe',name:'Frostheim Bearded Axe',
  style:'Long-bearded raider axe',factionId:1,settlementId:8,sourceName:'Frostheim',difficulty:40,
  category:'axe',baseWeapon:'axe',parts:[
   {id:'forge-part:frostheim-longbeard-head',name:'Long-bearded head',slot:'head',partId:'longbeard'},
   {id:'forge-part:frostheim-frostbound-grip',name:'Frost-bound leather wrap',slot:'grip',partId:'frostbound'}
  ],build:{version:2,category:'axe',baseWeapon:'axe',head:'longbeard',haft:'long',grip:'frostbound',
   finish:'balanced',quality:'standard',patternId:'frostheim-bearded-axe',difficulty:40,name:'Frostheim Bearded Axe'}},
 {id:'granitehall-winged-pike',unlockId:'forge-pattern:granitehall-winged-pike',name:'Granitehall Winged Pike',
  style:'Socketed winged pike',factionId:2,settlementId:18,sourceName:'Granitehall',difficulty:44,
  category:'spear',baseWeapon:'pike',parts:[
   {id:'forge-part:granitehall-crowwing-head',name:'Crow-wing head',slot:'head',partId:'crowwing'},
   {id:'forge-part:granitehall-socketed-shaft',name:'Socketed ash shaft',slot:'shaft',partId:'socketed'}
  ],build:{version:2,category:'spear',baseWeapon:'pike',head:'crowwing',shaft:'socketed',butt:'capped',
   finish:'heavy',quality:'standard',patternId:'granitehall-winged-pike',difficulty:44,name:'Granitehall Winged Pike'}}
].map(pattern=>Object.freeze({...pattern,parts:Object.freeze(pattern.parts.map(part=>Object.freeze(part))),
 build:Object.freeze(pattern.build)}));
function copy(value){return JSON.parse(JSON.stringify(value))}
function validId(list,id){return typeof id==='string'&&list.some(item=>item.id===id)}
function normalizeBuild(input){
 if(!input||typeof input!=='object'||!categories.includes(input.category))return null;
 const version=input.version===2?2:1;
 if(version===2&&input.category==='bow')return null;
 const sourceCatalog=version===2?catalogV2:catalog,category=sourceCatalog[input.category],parts={};
 for(const [slot,options] of Object.entries(category.parts)){
  if(!validId(options,input[slot]))return null;
  parts[slot]=input[slot];
 }
 if(!validId(sourceCatalog.finishes,input.finish))return null;
 if(version===2&&!Object.prototype.hasOwnProperty.call(category.baseWeapons,input.baseWeapon))return null;
 const build=version===2?{version:2,category:input.category,baseWeapon:input.baseWeapon,...parts,finish:input.finish,
  quality:input.quality==='fine'?'fine':'standard'}:{category:input.category,...parts,finish:input.finish};
 if(version===2&&typeof input.patternId==='string'&&regionalPatterns.some(pattern=>pattern.id===input.patternId)&&
  matchesPattern(build,regionalPatterns.find(pattern=>pattern.id===input.patternId)))build.patternId=input.patternId;
 if(typeof input.name==='string'){
  const name=input.name.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,32);
  if(name)build.name=name;
 }
 return build;
}
function defaultBuild(category){
 if(!categories.includes(category))return null;
 const parts=catalog[category].parts,result={category};
 for(const [slot,options] of Object.entries(parts))result[slot]=options[0].id;
 result.finish='balanced';
 return result;
}
function defaultBuildV2(category,baseWeapon){
 if(!['sword','spear','axe'].includes(category))return null;
 const base=baseWeapon||catalogV2[category].baseWeapon;
 if(!Object.prototype.hasOwnProperty.call(catalogV2[category].baseWeapons,base))return null;
 const parts=catalogV2[category].parts,result={version:2,category,baseWeapon:base};
 for(const [slot,options] of Object.entries(parts))result[slot]=options[0].id;
 result.finish='balanced';result.quality='standard';
 return normalizeBuild(result);
}
function getPreset(id){
 if(typeof id!=='string'||!Object.prototype.hasOwnProperty.call(presetById,id))return null;
 const preset=copy(presetById[id]),build=normalizeBuild({...preset.build,name:preset.name});
 return {...preset,build};
}
function listPresets(){return presets.map(({id,name,role,unit,baseWeapon})=>({id,name,role,unit,baseWeapon}))}
function resolvePreset(id){
 const preset=getPreset(id);
 return preset?resolve(preset.build,{baseWeapon:preset.baseWeapon}):null;
}
function qualityPreview(input,options={}){
 const build=normalizeBuild(input);
 if(!build||build.version!==2)return null;
 const smithing=finiteNumber(options.smithing)?clamp(options.smithing,0,100):0;
 const authored=regionalPatterns.find(pattern=>matchesPattern(build,pattern));
 const extraParts=Object.entries(catalogV2[build.category].parts).reduce((sum,[slot,parts])=>{
  const part=parts.find(item=>item.id===build[slot]);return sum+(part?.unlockId?4:0);
 },0);
 let difficulty=authored?.difficulty??(25+extraParts+(build.finish==='heavy'?5:0)+
  (['greatsword','pike','lance'].includes(build.baseWeapon)?7:0));
 difficulty=clamp(Math.round(difficulty),0,100);
 return {quality:smithing>=difficulty?'fine':'standard',smithing:Math.round(smithing),difficulty,
  margin:Math.round(smithing-difficulty),fineThreshold:difficulty};
}
function matchesPattern(build,pattern){
 if(!build||!pattern||build.version!==2||build.category!==pattern.category||build.baseWeapon!==pattern.baseWeapon||
  build.finish!==pattern.build.finish)return false;
 return Object.entries(catalogV2[build.category]?.parts||{}).every(([slot])=>build[slot]===pattern.build[slot]);
}
function finiteNumber(value){return typeof value==='number'&&Number.isFinite(value)}
function patternForEnemy(factionId,baseWeapon){
 const pattern=regionalPatterns.find(item=>item.factionId===factionId&&item.baseWeapon===baseWeapon&&
  Object.prototype.hasOwnProperty.call(catalogV2[item.category]?.baseWeapons||{},baseWeapon));
 return pattern?copy(pattern):null;
}
function regionalFor(factionId,baseWeapon,options={}){
 const pattern=regionalPatterns.find(item=>item.factionId===factionId&&item.baseWeapon===baseWeapon);
 if(!pattern)return null;
 const preview=qualityPreview(pattern.build,{smithing:options.smithing,difficulty:options.difficulty??pattern.difficulty});
 const quality=options.quality==='fine'||options.quality==='standard'?options.quality:preview.quality;
 const weapon=resolve({...pattern.build,quality},{...options,quality});
 return weapon?{...weapon,patternId:pattern.id,unlockId:pattern.unlockId,source:{factionId:pattern.factionId,
  settlementId:pattern.settlementId,name:pattern.sourceName},pattern:copy(pattern),qualityPreview:preview}:null;
}
function compounded(factors,min=.86,max=1.14){
 const product=factors.reduce((value,factor)=>value*(finiteNumber(factor)?factor:1),1);
 return clamp(1+(product-1)*.52,min,max);
}
function resolveV2(build,options={}){
 const category=catalogV2[build.category],finish=finishByIdV2[build.finish],baseWeapon=build.baseWeapon;
 const base=category.baseWeapons[baseWeapon],quality=options.quality==='fine'||options.quality==='standard'?options.quality:build.quality;
 const modifiers={damage:[],handling:[],recovery:[],stamina:[],impact:[],guard:[]};
 let measure=base.profile.reach,weight=base.profile.weight,cost={...baseCosts[build.category]},components=[];
 for(const [slot,slotOptions] of Object.entries(category.parts)){
  const part=slotOptions.find(item=>item.id===build[slot]);
  if(!part)return null;
  measure+=part.reach||0;weight+=part.weight||0;
  for(const key of Object.keys(modifiers))modifiers[key].push(part[key]||1);
  components.push({slot,id:part.id,name:part.name});
  for(const key of Object.keys(cost))cost[key]+=part.cost?.[key]||0;
 }
 for(const key of Object.keys(modifiers))modifiers[key].push(finish[key]||1);
 const fine=quality==='fine';
 const qualityFactors=fine?{damage:1.02,handling:1.01,recovery:.98,stamina:.98,impact:1.02,guard:1.01}:
  {damage:1,handling:1,recovery:1,stamina:1,impact:1,guard:1};
 for(const key of Object.keys(modifiers))modifiers[key].push(qualityFactors[key]);
 const damage=compounded(modifiers.damage),handling=compounded(modifiers.handling),recovery=compounded(modifiers.recovery),
  stamina=compounded(modifiers.stamina),impact=compounded(modifiers.impact),guard=compounded(modifiers.guard,.85,1.15);
 weight=Number(clamp(weight*finish.weight,.9,build.category==='axe'?5.2:4.2).toFixed(2));
 measure=Math.round(clamp(measure,28,104));
 for(const key of Object.keys(cost))cost[key]+=finish.cost?.[key]||0;
 const names=components.map(part=>part.name),name=build.name||base.name+' · '+names.join(' / ')+' · '+finish.name;
 const canonical=normalizeBuild({...build,quality});
 const id='forge-v2-'+build.category+'-'+baseWeapon+'-'+components.map(part=>part.id).join('-')+'-'+build.finish+'-'+quality;
 const profile={...base.profile,version:2,category:build.category,baseWeapon,reach:measure,damage:base.profile.damage*damage,
  handling,baseHandling:base.profile.handling||1,weight,recovery,stamina,impact,guard,quality};
 const stats={weaponReach:measure,weaponWeight:weight,weaponDamage:damage,weaponSpeed:handling,
  weaponRecovery:recovery,weaponStamina:stamina,weaponImpact:impact,weaponGuard:guard};
 return {id,name,version:2,category:build.category,baseWeapon,build:canonical,parts:Object.fromEntries(components.map(part=>[part.slot,part.id])),
  components,finish:build.finish,quality,qualityPreview:qualityPreview(build,{smithing:options.smithing,difficulty:options.difficulty}),
  profile,stats,cost};
}
function resolve(input,options={}){
 const build=normalizeBuild(input);
 if(!build)return null;
 if(build.version===2)return resolveV2(build,options);
 const category=catalog[build.category],finish=finishById[build.finish];
 const requestedBase=typeof options==='string'?options:options?.baseWeapon;
 const baseWeapon=requestedBase||category.baseWeapon;
 if(typeof baseWeapon!=='string'||!Object.prototype.hasOwnProperty.call(category.baseWeapons,baseWeapon))return null;
 const base=category.baseWeapons[baseWeapon];
 const ranged=build.category==='bow';
 let measure=ranged?base.profile.range:base.profile.reach,idealDelta=0;
 let damageModifier=1,handlingModifier=1,weight=base.profile.weight;
 const cost={...baseCosts[build.category]},components=[];
 for(const [slot,id] of Object.entries(build)){
  if(slot==='category'||slot==='finish'||slot==='name')continue;
  const part=category.parts[slot].find(item=>item.id===id);
  if(!part)return null;
  measure+=ranged?(part.range||0):(part.reach||0);
  if(ranged)idealDelta+=part.ideal||0;
  damageModifier*=part.damage||1;
  handlingModifier*=part.handling||1;
  weight+=part.weight||0;
  components.push({slot,id:part.id,name:part.name});
  for(const key of Object.keys(cost))cost[key]+=part.cost?.[key]||0;
 }
 damageModifier*=finish.damage;handlingModifier*=finish.handling;weight*=finish.weight;
 for(const key of Object.keys(cost))cost[key]+=finish.cost?.[key]||0;
 // Keep engine-facing multipliers in the range its stat normalizer accepts.
 damageModifier=clamp(damageModifier,.86,1.14);handlingModifier=clamp(handlingModifier,.86,1.14);
 measure=Math.round(clamp(measure,ranged?300:28,ranged?1300:104));
 const minWeight=ranged?0.4:0.9,maxWeight=build.category==='axe'?5.2:4.2;
 weight=Number(clamp(weight,minWeight,maxWeight).toFixed(2));
 const names=components.map(part=>part.name);
 const name=build.name||base.name+' · '+names.join(' / ')+' · '+finish.name;
 const id='forge-v1-'+build.category+'-'+baseWeapon+'-'+components.map(part=>part.id).join('-')+'-'+build.finish;
 const profile={...base.profile,category:build.category,baseWeapon,damage:base.profile.damage*damageModifier,handling:handlingModifier,baseHandling:base.profile.handling||1,weight};
 const stats={weaponReach:measure,weaponWeight:weight};
 if(ranged){
  const ideal=Math.round(clamp(base.profile.ideal+idealDelta,160,measure*.92));
  profile.range=measure;profile.ideal=ideal;
  profile.draw=Number((base.profile.draw/handlingModifier).toFixed(3));
  profile.reload=Number((base.profile.reload/handlingModifier).toFixed(3));
  stats.rangedDamage=damageModifier;stats.rangedRange=measure;stats.rangedIdeal=ideal;
  stats.rangedDraw=profile.draw;stats.rangedReload=profile.reload;stats.rangedWeight=weight;
 }else{
  profile.reach=measure;stats.weaponDamage=damageModifier;stats.weaponSpeed=handlingModifier;
 }
 return {id,name,category:build.category,baseWeapon,build,parts:Object.fromEntries(components.map(part=>[part.slot,part.id])),components,finish:build.finish,profile,stats,cost};
}
function quote(input,options={}){
 const build=normalizeBuild(input);
 if(build?.version===2){
  const preview=qualityPreview(build,options),quality=options.quality==='fine'||options.quality==='standard'?
   options.quality:finiteNumber(options.smithing)?preview.quality:build.quality;
  const resolved=resolve({...build,quality},{...options,quality});
  return resolved?{valid:true,build:resolved.build,id:resolved.id,name:resolved.name,profile:resolved.profile,stats:resolved.stats,
   cost:resolved.cost,quality,qualityPreview:preview,version:2,baseWeapon:resolved.baseWeapon,patternId:resolved.build.patternId||null}:
   {valid:false,build:null,id:null,name:'',profile:null,stats:null,cost:null,quality:'standard',qualityPreview:preview,version:2};
 }
 const resolved=resolve(input,options);
 return resolved?{valid:true,build:resolved.build,id:resolved.id,name:resolved.name,profile:resolved.profile,stats:resolved.stats,cost:resolved.cost}: {valid:false,build:null,id:null,name:'',profile:null,stats:null,cost:null};
}
function clamp(value,min,max){return Math.max(min,Math.min(max,value))}
function listRegionalPatterns(){return regionalPatterns.map(pattern=>copy(pattern))}
window.UABattleForge={version:1,catalog,catalogV2,presets:listPresets(),regionalPatterns:listRegionalPatterns(),categories:categories.slice(),
 defaultBuild,defaultBuildV2,normalizeBuild,resolve,quote,qualityPreview,regionalFor,patternForEnemy,listRegionalPatterns,
 getPreset,listPresets,resolvePreset};
})();
