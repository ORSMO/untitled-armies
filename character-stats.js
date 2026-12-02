(function(){
'use strict';

const ATTRIBUTES=Object.freeze({
 strength:'Strength',agility:'Agility',endurance:'Endurance',tactics:'Tactics',leadership:'Leadership'
});
const SKILLS=Object.freeze({
 melee:'Melee',archery:'Archery',riding:'Riding',scouting:'Scouting',medicine:'Medicine',
 stewardship:'Stewardship',persuasion:'Persuasion',smithing:'Smithing'
});
const MAX_ATTRIBUTE=40,MAX_SKILL=100;
const TEMPERAMENTS=['steady','bold','cautious'];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const number=(value,fallback)=>Number.isFinite(value)?Math.floor(value):fallback;
const talent={
 head:{leadership:9,tactics:7,stewardship:41,persuasion:44},
 partner:{leadership:7,stewardship:45,persuasion:38,medicine:32},
 child:{strength:3,agility:4,endurance:4,tactics:3,leadership:3,melee:11,archery:14,riding:16,scouting:18,medicine:17,stewardship:16,persuasion:18,smithing:14},
 marshal:{strength:7,endurance:7,tactics:9,leadership:8,melee:41,riding:37},
 steward:{stewardship:48,persuasion:38,scouting:30},
 relative:{stewardship:31,riding:30,persuasion:28},
 chief:{strength:7,endurance:7,tactics:7,leadership:7,melee:36,scouting:42},
 patrol:{endurance:6,tactics:7,leadership:7,melee:34,scouting:35},
 caravan:{leadership:6,stewardship:39,persuasion:39,scouting:34},
 infantry:{melee:29,endurance:6},
 archer:{archery:35,agility:6},
 cavalry:{melee:29,riding:32},
 horseArcher:{archery:32,riding:31}
};
const roleLevels={head:6,partner:4,marshal:6,steward:4,relative:2,child:1};
const allyStarts={
 soldier:{melee:31,endurance:6},
 merchant:{stewardship:31,persuasion:29},
 wanderer:{scouting:30}
};
function hash(text){
 let value=2166136261;
 for(const character of String(text)){value=Math.imul(value^character.charCodeAt(0),16777619)}
 return value>>>0;
}
function bias(seed,key,spread){return hash(seed+'|'+key)%(spread*2+1)-spread}
function threshold(value){return 14+Math.floor(clamp(number(value,25),0,MAX_SKILL)*.85)}
function createProfile({seed='',role='hero',background,level,attributes,skills,skillXp,temperament}={}){
 const gifts=(role==='hero'?allyStarts[background]:talent[role])||{};
 const seeded=!!seed&&role!=='hero';
 const core={},trained={},xp={};
 for(const key of Object.keys(ATTRIBUTES)){
  const fallback=(gifts[key]??5)+(seeded?bias(seed,key,1):0);
  // Preserve earlier campaign investments. Further spending is capped by the new rules.
  core[key]=clamp(number(attributes?.[key],fallback),1,1000);
 }
 for(const key of Object.keys(SKILLS)){
  const fallback=(gifts[key]??25)+(seeded?bias(seed,key,3):0);
  trained[key]=clamp(number(skills?.[key],fallback),0,MAX_SKILL);
  xp[key]=trained[key]===MAX_SKILL?0:clamp(number(skillXp?.[key],0),0,threshold(trained[key])-1);
 }
 const trait=TEMPERAMENTS.includes(temperament)?temperament:
  seeded?TEMPERAMENTS[hash(seed+'|temperament')%TEMPERAMENTS.length]:'steady';
 return {level:clamp(number(level,roleLevels[role]||1),1,1000),attributes:core,skills:trained,skillXp:xp,temperament:trait};
}
function effect(profile,key){
 if(Object.hasOwn(ATTRIBUTES,key)){
  const delta=clamp(number(profile?.attributes?.[key],5),1,MAX_ATTRIBUTE)-5;
  return delta/(12+Math.abs(delta));
 }
 if(Object.hasOwn(SKILLS,key)){
  const delta=clamp(number(profile?.skills?.[key],25),0,MAX_SKILL)-25;
  return delta/(34+Math.abs(delta));
 }
 return 0;
}
function effects(profile){
 return Object.fromEntries([...Object.keys(ATTRIBUTES),...Object.keys(SKILLS)].map(key=>[key,effect(profile,key)]));
}
function train(profile,key,amount){
 if(!profile?.skills||!profile.skillXp||!Object.hasOwn(SKILLS,key))return 0;
 let value=profile.skills[key],progress=profile.skillXp[key]+clamp(number(amount,0),0,48),gained=0;
 while(value<MAX_SKILL&&progress>=threshold(value)){
  progress-=threshold(value);
  value++;
  gained++;
 }
 profile.skills[key]=value;
 profile.skillXp[key]=value===MAX_SKILL?0:progress;
 return gained;
}
const previewEffects={
 strength:{label:'Melee damage',scale:.13},
 agility:{label:'Move speed',scale:.18},
 endurance:{label:'Stamina recovery',scale:.24},
 tactics:{label:'AI planning time',scale:-.16},
 leadership:{label:'Command rating',scale:24,points:true}
};
function preview(profile,key){
 const target=previewEffects[key];
 if(!Object.hasOwn(ATTRIBUTES,key)||!target)return '';
 const current=profile?.attributes?.[key]??5;
 if(current>=MAX_ATTRIBUTE)return 'Attribute limit reached';
 const here=effect(profile,key),next=effect({attributes:{[key]:current+1}},key);
 const delta=(next-here)*target.scale;
 const change=target.points?delta:delta*100/(1+here*target.scale);
 const rounded=Math.round(Math.abs(change)*100)/100;
 return target.label+' '+(change>=0?'+':'−')+rounded+(target.points?'':'%');
}
window.UACharacterStats={ATTRIBUTES,SKILLS,MAX_ATTRIBUTE,MAX_SKILL,createProfile,effect,effects,threshold,train,preview,hash};
})();
