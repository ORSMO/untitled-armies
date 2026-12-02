(function(){
'use strict';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const forge=()=>window.UABattleForge;
const bowBase=baseWeapon=>forge()?.catalog?.bow?.baseWeapons?.[baseWeapon]?.profile||null;

function descriptorData(descriptor){
 const itemId=typeof descriptor?.itemId==='string'?descriptor.itemId:'';
 const raw=descriptor?.weapon;
 const weapon=raw&&typeof raw==='object'?raw:{};
 let resolved=weapon;
 const build=weapon.build||weapon;
 const declaredBase=descriptor?.baseWeapon||weapon.baseWeapon||build.baseWeapon||weapon.profile?.baseWeapon;
 const category=weapon.category||build.category||
  (['bow','horsebow'].includes(declaredBase)?'bow':null)||
  (['bow','horsebow'].includes(typeof raw==='string'?raw:itemId)?'bow':null);
 const baseWeapon=declaredBase||
  (['bow','horsebow'].includes(typeof raw==='string'?raw:itemId)?(raw==='horsebow'||itemId==='horsebow'?'horsebow':'bow'):null);
 if(!weapon.profile&&category==='bow'&&typeof forge()?.resolve==='function'){
  resolved=forge().resolve(build,{baseWeapon})||weapon;
 }
 return {itemId,weapon:resolved,category,baseWeapon,build:resolved.build||weapon.build||
  (category==='bow'?build:null),stats:resolved.stats||weapon.stats||{},profile:resolved.profile||weapon.profile||null};
}

function numericValue(profile,key,kind){
 const source=kind==='skill'?profile?.skills:profile?.attributes;
 const legacy=profile?.stats;
 const value=source?.[key]??legacy?.[key];
 return Math.max(0,Math.floor(finite(value,0)));
}

function check(profile,{itemId,weapon}={}){
 const data=descriptorData({itemId,weapon});
 if(data.category!=='bow'||!data.baseWeapon||!data.profile){
  return {eligible:true,requirements:[],reason:''};
 }
 const base=bowBase(data.baseWeapon);
 if(!base)return {eligible:true,requirements:[],reason:''};
 const build=data.build||{},parts=build.parts||build;
 const damage=finite(data.stats.rangedDamage,finite(data.profile.damage,base.damage)/base.damage);
 const weight=finite(data.stats.rangedWeight,finite(data.profile.weight,base.weight));
 const weightRatio=weight/Math.max(.01,base.weight);
 const range=finite(data.stats.rangedRange,finite(data.profile.range,base.range));
 const highPower=damage>=1.075||range>=base.range+60||
  parts.limbs==='war'||parts.string==='braided'||build.finish==='heavy';
 const heavyDraw=weightRatio>=1.12||parts.limbs==='war'||build.finish==='heavy';
 if(!highPower&&!heavyDraw)return {eligible:true,requirements:[],reason:''};

 const targets=[];
 if(highPower){
  const skilled=damage>=1.11||parts.limbs==='war'||parts.string==='braided'||build.finish==='heavy';
  targets.push({key:'archery',label:'Archery',value:numericValue(profile,'archery','skill'),required:skilled?40:32,kind:'skill'});
 }
 if(heavyDraw){
  const heavy=weightRatio>=1.34||parts.limbs==='war'||build.finish==='heavy';
  targets.push({key:'strength',label:'Strength',value:numericValue(profile,'strength','attribute'),required:heavy?10:7,kind:'attribute'});
 }
 const requirements=targets;
 const missing=requirements.filter(entry=>entry.value<entry.required);
 const reason=missing.length?'Requires '+missing.map(entry=>entry.label+' '+entry.required+' (you have '+entry.value+')').join(' · '):'';
 return {eligible:missing.length===0,requirements,reason};
}

function bowCombatStats(descriptor,character,perks){
 const data=descriptorData(descriptor);
 if(data.category!=='bow'||!data.baseWeapon)return null;
 const base=bowBase(data.baseWeapon);
 if(!base)return null;
 const profile=data.profile||base;
 const weight=finite(data.stats.rangedWeight,finite(profile.weight,base.weight));
 // Mirror applyCampaignRangedStats: forged weight adjusts the real bow's per-shot stamina cost.
 const staminaScale=clamp(.45+.55*(weight/Math.max(.01,base.weight)),.7,1.45);
 const rules=window.UACharacterPerks,attributes=window.UACharacterStats;
 const factor=rules&&attributes?rules.rangedTiming(
  rules.archerySkill(rules.heroBaseSkill(character?.level,perks),attributes.effect(character,'archery')),
  rules.heroBowFamiliarity(data.baseWeapon)):1;
 return {
  itemId:data.itemId||data.baseWeapon,
  name:String(data.weapon?.name||profile.label||base.name||data.baseWeapon),
  baseWeapon:data.baseWeapon,
  damage:finite(data.stats.rangedDamage,finite(profile.damage,base.damage)/base.damage)*base.damage,
  draw:finite(data.stats.rangedDraw,finite(profile.draw,base.draw))*factor,
  stamina:finite(profile.stamina,base.stamina)*staminaScale*factor,
  range:finite(data.stats.rangedRange,finite(profile.range,base.range)),
  reload:finite(data.stats.rangedReload,finite(profile.reload,base.reload))*factor,
  weight
 };
}

function compareBows(profile,current,next,{perks=[]}={}){
 const before=bowCombatStats(current,profile,perks),after=bowCombatStats(next,profile,perks);
 if(!after)return {valid:false,current:before,next:null,delta:null,reason:'Select a valid bow to preview.'};
 if(!before)return {valid:true,hasComparison:false,current:null,next:after,delta:null,
  context:'Includes your Archery skill. Battle conditions can affect the shot.'};
 const delta={
  damage:Number((after.damage-before.damage).toFixed(3)),
  draw:Number((after.draw-before.draw).toFixed(3)),
  stamina:Number((after.stamina-before.stamina).toFixed(3)),
  range:Math.round(after.range-before.range),
  reload:Number((after.reload-before.reload).toFixed(3))
 };
 return {valid:true,current:before,next:after,delta,context:'Includes your Archery skill. Battle conditions can affect the shot.'};
}

window.UAEquipmentRequirements={check,compareBows};
})();
