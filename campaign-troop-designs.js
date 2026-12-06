(function(){
'use strict';
const attributes=['strength','agility','endurance','tactics','leadership'];
const skills=['melee','archery','riding','scouting','medicine','stewardship','persuasion','smithing'];
const slots=['weapon','ranged','armor','shield','mount'];
const roles=Object.freeze({infantry:'Infantry',archer:'Archer',cavalry:'Cavalry',horseArcher:'Horse archer'});
const caps=Object.freeze([null,...[7,10,14,18,24,30].map((attribute,i)=>Object.freeze({attribute,skill:[30,45,60,75,90,100][i],attributePoints:[5,5,6,6,7,8][i],skillPoints:[35,35,40,40,45,45][i]}))]);
const clone=value=>JSON.parse(JSON.stringify(value));
const integer=value=>Number.isSafeInteger(value)&&value>=1;
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value)}return value}
function list(state){return (state?.entries||[]).filter(entry=>!(state.entries||[]).some(other=>other.id===entry.id&&other.revision>entry.revision)).map(clone)}
function get(state,id,revision){const entries=(state?.entries||[]).filter(entry=>entry.id===id&&(revision==null||entry.revision===revision));const entry=entries.sort((a,b)=>b.revision-a.revision)[0];return entry?clone(entry):null}
function tree(state){const entries=list(state);return entries.filter(entry=>!entry.parentId).map(function branch(entry){return {...entry,children:entries.filter(child=>child.parentId===entry.id).map(branch)}})}
function floors(parent){return parent?clone(parent.profile):{attributes:Object.fromEntries(attributes.map(key=>[key,3])),skills:Object.fromEntries(skills.map(key=>[key,5]))}}
function draft(state,{kind='root',id,parentId,parentRevision,role='infantry',name='Company recruit'}={}){
 if(kind==='edit'){const old=get(state,id);return old?{...old,revision:old.revision+1}:null}
 const parent=kind==='child'?get(state,parentId,parentRevision):null;
 if(kind==='child'&&!parent)return null;
 return {id:'custom:'+(integer(state?.nextId)?state.nextId:1),revision:1,parentId:parent?.id||null,parentRevision:parent?.revision||null,tier:parent?parent.tier+1:1,role:parent?.role||role,name,
  profile:floors(parent),equipment:parent?clone(parent.equipment):{weapon:'spear',ranged:null,armor:'paddedArmor',shield:null,mount:null}};
}
function validate(state,input,options={}){
 const errors=[],fail=message=>errors.push(message),entry=input&&typeof input==='object'?clone(input):{};
 const old=get(state,entry.id),parent=entry.parentId?get(state,entry.parentId,entry.parentRevision):null;
 if(typeof entry.id!=='string'||!/^custom:[1-9]\d{0,8}$/.test(entry.id))fail('Invalid design identity.');
 if(!integer(entry.revision)||entry.revision!==(old?old.revision+1:1))fail('Save the next revision of this design.');
 if(old&&(entry.parentId!==old.parentId||entry.parentRevision!==old.parentRevision||entry.tier!==old.tier))fail('A saved design cannot change ancestry or rank.');
 if(entry.parentId){
  if(!parent||parent.id===entry.id)fail('Choose a valid saved parent revision.');
  if(parent&&entry.tier!==parent.tier+1)fail('A child must be exactly one rank above its parent.');
  if(!old&&list(state).filter(node=>node.parentId===entry.parentId).length>=2)fail('A design can have at most two children.');
 }else{
  if(entry.parentRevision!=null||entry.tier!==1)fail('The root must be rank one.');
  if(!old&&list(state).some(node=>!node.parentId))fail('Only one root is allowed.');
 }
 if(!Number.isInteger(entry.tier)||!caps[entry.tier])fail('Choose a rank from one to six.');
 if(!Object.hasOwn(roles,entry.role))fail('Choose a valid troop role.');
 if(typeof entry.name!=='string'||!entry.name.trim()||entry.name.trim().length>48)fail('Use a name between one and 48 characters.');
 const floor=floors(parent),cap=caps[entry.tier]||caps[1];
 for(const [kind,keys,maximum,budget] of [['attributes',attributes,cap.attribute,cap.attributePoints],['skills',skills,cap.skill,cap.skillPoints]]){
  let spent=0;
  if(!entry.profile?.[kind]||Object.keys(entry.profile[kind]).some(key=>!keys.includes(key)))fail('Invalid '+kind+'.');
  for(const key of keys){const value=entry.profile?.[kind]?.[key],min=floor[kind][key];if(!Number.isInteger(value)||value<min||value>maximum)fail(key+' must be between '+min+' and '+maximum+'.');else spent+=value-min}
  if(spent>budget)fail('Too many '+kind+' points for this rank.');
 }
 let gearCost=0;const descriptors={};
 if(!entry.equipment||Object.keys(entry.equipment).some(key=>!slots.includes(key)))fail('Invalid equipment slots.');
 for(const slot of slots){
  const id=entry.equipment?.[slot];if(id==null){if(slot==='weapon')fail('Choose a primary weapon.');continue}
  let gear;try{gear=typeof id==='string'&&options.gear?.(id)}catch(e){gear=null}
  if(!gear||gear.slot!==slot){fail('Invalid '+slot+' equipment.');continue}
  descriptors[slot]=gear;
  if(gear.roles&&!gear.roles.includes(entry.role))fail('This '+slot+' cannot be used by this role.');
  if(gear.minTier!=null&&(!integer(gear.minTier)||entry.tier<gear.minTier))fail('This '+slot+' needs a higher rank.');
  for(const kind of ['attributes','skills'])for(const [key,required] of Object.entries(gear.requirements?.[kind]||{})){
   if(!Number.isFinite(required)||!(kind==='attributes'?attributes:skills).includes(key)||(entry.profile?.[kind]?.[key]??-1)<required)fail('This '+slot+' requires '+key+' '+required+'.');
  }
  if(gear.weapon&&window.UAEquipmentRequirements?.check){const result=window.UAEquipmentRequirements.check(entry.profile,{weapon:gear.weapon});if(!result.eligible)fail(result.reason)}
  if(!Number.isFinite(gear.price)||gear.price<0)fail('This '+slot+' has no valid price.');else gearCost+=Math.ceil(gear.price);
 }
 if(['archer','horseArcher'].includes(entry.role)&&!descriptors.ranged)fail('Archers need a ranged weapon.');
 if(['cavalry','horseArcher'].includes(entry.role)&&!descriptors.mount)fail('Mounted troops need a mount.');
 if(!['cavalry','horseArcher'].includes(entry.role)&&descriptors.mount)fail('Choose a mounted role to use a mount.');
 if((descriptors.weapon?.twoHanded||descriptors.ranged?.twoHanded)&&descriptors.shield)fail('Two-handed equipment cannot use a shield.');
 if(typeof entry.name==='string')entry.name=entry.name.trim();
 const quote={gear:gearCost,recruit:Math.ceil(18+entry.tier*12+gearCost*.3),promotion:Math.ceil(20+entry.tier*18+gearCost*.2),wage:Math.ceil(1+entry.tier*2+gearCost*.015)};
 const design={id:entry.id,revision:entry.revision,parentId:entry.parentId??null,parentRevision:entry.parentRevision??null,
  tier:entry.tier,role:entry.role,name:entry.name,profile:{attributes:Object.fromEntries(attributes.map(key=>[key,entry.profile?.attributes?.[key]])),
   skills:Object.fromEntries(skills.map(key=>[key,entry.profile?.skills?.[key]]))},equipment:Object.fromEntries(slots.map(slot=>[slot,entry.equipment?.[slot]??null]))};
 return {valid:!errors.length,errors,design,quote};
}
function save(state,input,options){
 const result=validate(state,input,options);if(!result.valid)return result;
 const next=clone(state||{nextId:1,entries:[]});next.entries=next.entries||[];next.entries.push(result.design);
 next.nextId=Math.max(integer(next.nextId)?next.nextId:1,Number(result.design.id.slice(7))+1);
 return {...result,design:freeze(clone(result.design)),state:freeze(next)};
}
function normalize(raw,options={}){
 let state={nextId:1,entries:[]};
 const pending=Array.isArray(raw?.entries)?raw.entries.slice(0,2000).filter(entry=>entry&&typeof entry==='object').sort((a,b)=>a.tier-b.tier||a.revision-b.revision):[];
 // Parent revisions and earlier revisions must validate before their dependents.
 for(let pass=0;pass<7&&pending.length;pass++)for(let index=0;index<pending.length;){
  const entry=pending[index],result=save(state,entry,options);
  if(result.valid){state=result.state;pending.splice(index,1)}else index++;
 }
 return state;
}
window.UATroopDesigns=Object.freeze({roles,caps,attributes:Object.freeze(attributes),skills:Object.freeze(skills),normalize,list,tree,get,draft,validate,save});
})();
