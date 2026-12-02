(function(){
'use strict';

const ROLES=Object.freeze({
 scout:Object.freeze({name:'Scout',skill:'scouting'}),
 medic:Object.freeze({name:'Medic',skill:'medicine'}),
 quartermaster:Object.freeze({name:'Quartermaster',skill:'stewardship'})
});
const ROLE_KEYS=Object.freeze(Object.keys(ROLES));
const MAX_MEMBER_ID=1e9;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const validId=id=>Number.isSafeInteger(id)&&id>=1&&id<=MAX_MEMBER_ID;
function normalizedId(value){
 return value==='hero'||validId(value)?value:null;
}
function normalize(assignments){
 const source=assignments&&typeof assignments==='object'?assignments:{};
 const result={scout:null,medic:null,quartermaster:null},used=new Set();
 for(const role of ROLE_KEYS){
  if(!Object.hasOwn(source,role))continue;
  const id=normalizedId(source[role]);
  if(id===null||used.has(id))continue;
  result[role]=id;used.add(id);
 }
 return result;
}
function assign(assignments,role,id,members){
 if(!Object.hasOwn(ROLES,role))return null;
 const selected=normalizedId(id);
 if(id!==null&&selected===null)return null;
 if(typeof selected==='number'&&(!Array.isArray(members)||!members.some(member=>member&&member.id===selected)))return null;
 const result=normalize(assignments);
 if(selected!==null){
  for(const key of ROLE_KEYS)if(key!==role&&result[key]===selected)result[key]=null;
 }
 result[role]=selected;
 return result;
}
function effectFor(profile,skill){
 const stats=window.UACharacterStats;
 let value=0;
 if(typeof stats?.effect==='function')value=stats.effect(profile,skill);
 else if(typeof stats?.effects==='function')value=stats.effects(profile)?.[skill];
 return Number.isFinite(value)?clamp(value,-1,1):0;
}
function heroFallback(role,heroProfile,status){
 return {role,id:'hero',name:String(heroProfile?.name||'Your character'),profile:heroProfile||null,
  effect:effectFor(heroProfile,ROLES[role].skill),status};
}
function resolve(role,assignments,heroProfile,members){
 if(!Object.hasOwn(ROLES,role))return null;
 const id=normalize(assignments)[role];
 if(id===null)return heroFallback(role,heroProfile,'No specialist assigned; you cover this duty.');
 if(id==='hero')return heroFallback(role,heroProfile,'You are assigned to this duty.');
 const member=Array.isArray(members)?members.find(candidate=>candidate&&candidate.id===id):null;
 if(!member)return heroFallback(role,heroProfile,'Assigned specialist is unavailable; you cover this duty.');
 if(member.wounded)return heroFallback(role,heroProfile,String(member.name||'Assigned specialist')+' is wounded; you cover this duty.');
 return {role,id,name:String(member.name||'Company member'),profile:member.profile||null,
  effect:effectFor(member.profile,ROLES[role].skill),status:'Assigned'};
}

window.UACharacterSpecialists={ROLES,normalize,assign,resolve};
})();
