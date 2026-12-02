(function(){
'use strict';

const characters=window.UACampaignCharacters;
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({
 '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[char]);
const byId=id=>document.getElementById(id);
const options=characters.appearanceCatalog;
const controls={skin:byId('newSkin'),hair:byId('newHair'),hairStyle:byId('newHairStyle')};
const age=byId('newAge'),portrait=byId('createPortrait'),ageLabel=byId('createPortraitAge');
let initialized=false;

function ageValue(value){
 const number=String(value??'').trim()===''?26:Number(value);
 return Math.min(75,Math.max(18,Number.isFinite(number)?Math.round(number):26));
}
function colorFor(kind,id,fallback){
 const color=options[kind].find(option=>option.id===id)?.color;
 return typeof color==='string'&&/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color)?color:fallback;
}
function portraitMarkup(appearance,label='Character portrait'){
 const value=characters.normalizeAppearance(appearance);
 const style=options.hairStyle.find(option=>option.id===value.hairStyle)?.id||'short';
 const ageStyle=Number(appearance?.age)>=52?' appearance-older':
  Number(appearance?.age)>=1&&Number(appearance?.age)<18?' appearance-child':'';
 const skin=colorFor('skin',value.skin,'#b88763'),hair=colorFor('hair',value.hair,'#2d221f');
 return '<span role="img" aria-label="'+escapeHTML(label)+'" class="appearance-portrait appearance-'+escapeHTML(style)+ageStyle+
  '" style="--portrait-skin:'+skin+';--portrait-hair:'+hair+'">'+
  '<span class="portrait-cloak"></span><span class="portrait-tail"></span><span class="portrait-neck"></span>'+
  '<span class="portrait-ear left"></span><span class="portrait-ear right"></span><span class="portrait-face"></span>'+
  '<span class="portrait-hair"></span><span class="portrait-eye left"></span><span class="portrait-eye right"></span>'+
  '<span class="portrait-nose"></span><span class="portrait-mouth"></span><span class="portrait-clasp"></span></span>';
}
function readAppearance(){
 const current={skin:controls.skin.value,hair:controls.hair.value,hairStyle:controls.hairStyle.value};
 return {...characters.normalizeAppearance(current),age:ageValue(age.value)};
}
function refresh(){
 const appearance=readAppearance();
 portrait.innerHTML=portraitMarkup(appearance,'Preview of your character');
 ageLabel.textContent='Age '+appearance.age;
}
function showAppearance(appearance){
 const value=characters.normalizeAppearance(appearance);
 for(const [key,control] of Object.entries(controls))control.value=value[key];
 age.value=String(ageValue(appearance?.age));
 refresh();
}
function init(){
 if(initialized)return;
 initialized=true;
 for(const [key,control] of Object.entries(controls)){
  control.innerHTML=options[key].map(option=>'<option value="'+escapeHTML(option.id)+'">'+escapeHTML(option.label)+'</option>').join('');
  control.addEventListener('change',refresh);
 }
 age.addEventListener('input',refresh);
 age.addEventListener('change',()=>{age.value=String(ageValue(age.value));refresh()});
 byId('randomizeAppearance').addEventListener('click',()=>{
  const seed=(Date.now()^Math.floor(Math.random()*0xffffffff))>>>0;
  showAppearance({...characters.randomAppearance(seed),age:ageValue(age.value)});
 });
 showAppearance();
}

const fallbackAttributes={strength:'Strength',agility:'Agility',endurance:'Endurance',tactics:'Tactics',leadership:'Leadership'};
const fallbackSkills={melee:'Melee',archery:'Archery',riding:'Riding',scouting:'Scouting',medicine:'Medicine',stewardship:'Stewardship',persuasion:'Persuasion',smithing:'Smithing'};
const safeNumber=(value,fallback=0)=>Number.isFinite(Number(value))?Math.floor(Number(value)):fallback;
const statApi=()=>window.UACharacterStats||{};
const labelFor=(key,labels)=>labels[key]||key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,letter=>letter.toUpperCase());
const bounded=(value,min,max)=>Math.max(min,Math.min(max,value));
const skillImpact={
 melee:'Weapon control',archery:'Aim and draw time',riding:'Mounted handling',scouting:'Sight range',
 medicine:'Treatment and recovery',stewardship:'Supplies and income',persuasion:'Trade and recruiting terms',
 smithing:'Crafting fees'
};

function renderStats(profile,{points=0,readOnly=false}={}){
 const api=statApi(),attributes=api.ATTRIBUTES||fallbackAttributes,skills=api.SKILLS||fallbackSkills;
 const maxAttribute=Math.max(1,safeNumber(api.MAX_ATTRIBUTE,40)),maxSkill=Math.max(1,safeNumber(api.MAX_SKILL,100));
 const attributeValues=profile?.attributes||{},skillValues=profile?.skills||{},skillXp=profile?.skillXp||{};
 const availablePoints=Math.max(0,safeNumber(points,0));
 const attributeCards=Object.entries(attributes).map(([key,label])=>{
  const value=Math.max(0,safeNumber(attributeValues[key],5));
  const preview=typeof api.preview==='function'?api.preview(profile,key):'';
  const disabled=readOnly||availablePoints<1||value>=maxAttribute;
  return '<article class="character-stat-card character-attribute-card"><div class="character-stat-heading"><span>'+escapeHTML(label)+'</span><strong>'+value+'</strong></div>'+
   (preview?'<small class="character-stat-preview">'+escapeHTML(preview)+'</small>':'')+
   (readOnly?'':'<button type="button" class="btn small character-stat-upgrade" data-stat="'+escapeHTML(key)+'" aria-label="Spend one attribute point on '+escapeHTML(label)+'" '+(disabled?'disabled':'')+'>＋</button>')+'</article>';
 }).join('');
 const skillCards=Object.entries(skills).map(([key,label])=>{
  const value=bounded(safeNumber(skillValues[key],0),0,maxSkill);
  const goal=Math.max(1,safeNumber(typeof api.threshold==='function'?api.threshold(value):14+Math.floor(value*.85),14));
  const progress=value>=maxSkill?goal:bounded(safeNumber(skillXp[key],0),0,goal);
  const percent=value>=maxSkill?100:Math.round(progress/goal*100);
  return '<div class="character-skill-card"><div class="character-skill-heading"><span>'+escapeHTML(label)+'</span><strong>'+value+'</strong></div>'+
   '<progress max="100" value="'+percent+'" aria-label="'+escapeHTML(label)+' practice progress"></progress><small>'+
   (value>=maxSkill?'Mastered':escapeHTML(progress+' / '+goal+' practice'))+'</small>'+
   '<small>'+escapeHTML(skillImpact[key]||'')+'</small></div>';
 }).join('');
 const temperament=profile?.temperament?'<span class="character-temperament">Temperament · '+escapeHTML(labelFor(String(profile.temperament),{}))+'</span>':'';
 return '<section class="character-stats" aria-label="Character attributes and skills">'+
  '<div class="character-stats-top"><span class="character-level">Level '+Math.max(1,safeNumber(profile?.level,1))+'</span>'+
  (availablePoints>0&&!readOnly?'<span class="character-points">'+availablePoints+' attribute point'+(availablePoints===1?'':'s')+' available</span>':'')+'</div>'+
  '<div class="character-attributes">'+attributeCards+'</div>'+
  '<details class="character-skills"><summary>Skills <span>'+Object.keys(skills).length+'</span></summary><div class="character-skill-grid">'+skillCards+'</div></details>'+
  (temperament?'<div class="character-effects">'+temperament+'</div>':'')+
  '</section>';
}

function renderCharacterSummary(profile){
 if(!profile||typeof profile!=='object')return '<section class="character-summary"><span class="character-summary-empty">Character details unavailable</span></section>';
 const api=statApi(),attributes=api.ATTRIBUTES||fallbackAttributes,skills=api.SKILLS||fallbackSkills;
 const values=typeof api.effects==='function'?api.effects(profile):{};
 const labels={...attributes,...skills};
 const strongest=Object.entries(values||{}).filter(([,value])=>Number.isFinite(Number(value))&&Number(value)>0.025)
  .sort((a,b)=>Number(b[1])-Number(a[1])).slice(0,3)
  .map(([key])=>'<span class="character-summary-trait">'+escapeHTML(labelFor(key,labels))+' '+
   safeNumber(profile.attributes?.[key]??profile.skills?.[key])+'</span>').join('');
 const temperament=profile.temperament?'<span class="character-summary-temperament">'+escapeHTML(labelFor(String(profile.temperament),{}))+'</span>':'';
 const portrait=profile.appearance?portraitMarkup(profile.appearance,'Portrait of '+String(profile.name||'character')):'';
 return '<section class="character-summary"><div class="character-summary-main">'+portrait+'<div class="character-summary-copy">'+
  (profile.name?'<strong>'+escapeHTML(profile.name)+'</strong>':'')+'<span>Level '+Math.max(1,safeNumber(profile.level,1))+'</span>'+
  '<div class="character-summary-traits">'+strongest+temperament+'</div></div></div>'+
  '<details class="character-summary-inspect"><summary>Inspect</summary>'+renderStats(profile,{readOnly:true})+'</details></section>';
}

function renderGearRequirement(check){
 if(!check||typeof check!=='object')return '<section class="gear-requirement is-unavailable" role="status">Training requirements unavailable</section>';
 const requirements=Array.isArray(check.requirements)?check.requirements:[];
 if(!requirements.length)return '<section class="gear-requirement is-ready" role="status"><strong>Ready to equip</strong></section>';
 const rows=requirements.map(entry=>{
  const value=Math.max(0,safeNumber(entry?.value,0)),required=Math.max(0,safeNumber(entry?.required,0));
  const met=value>=required;
  return '<li class="gear-requirement-row '+(met?'is-met':'is-missing')+'"><span>'+escapeHTML(entry?.label||labelFor(entry?.key||'training',{}))+
   '<small>'+escapeHTML(entry?.kind==='skill'?'Skill':'Attribute')+'</small></span><b>'+value+' / '+required+'</b></li>';
 }).join('');
 const eligible=check.eligible===true;
 const reason=check.reason?'<p>'+escapeHTML(check.reason)+'</p>':'';
 return '<section class="gear-requirement '+(eligible?'is-ready':'is-blocked')+'" role="status"><strong>'+
  (eligible?'Training met':'Training needed')+'</strong><ul>'+rows+'</ul>'+reason+'</section>';
}

function renderBowComparison(comparison){
 if(!comparison?.valid||!comparison.next){
  return '<section class="bow-comparison is-unavailable" role="status">'+escapeHTML(comparison?.reason||'Bow comparison unavailable')+'</section>';
 }
 const before=comparison.current,after=comparison.next,delta=comparison.delta;
 const fmt=(value,digits=2)=>Number.isFinite(Number(value))?Number(value).toFixed(digits):'—';
 const signed=(value,digits=2)=>{
  const number=Number(value);
  return !Number.isFinite(number)?'—':number===0?'±0':(number>0?'+':'−')+Math.abs(number).toFixed(digits);
 };
 const row=(label,oldValue,newValue,change,unit,digits,goodWhenHigher)=>{
  const amount=Number(change),better=Number.isFinite(amount)&&amount!==0&&(goodWhenHigher?amount>0:amount<0);
  return '<div class="bow-comparison-row '+(better?'is-better':Number.isFinite(amount)&&amount!==0?'is-worse':'')+'"><span>'+escapeHTML(label)+
   '</span><span>'+fmt(oldValue,digits)+' → '+fmt(newValue,digits)+(unit?' '+escapeHTML(unit):'')+'</span><b>'+signed(change,digits)+(unit?' '+escapeHTML(unit):'')+'</b></div>';
 };
 if(!before||!delta){
  const candidateRow=(label,value,unit,digits)=>'<div class="bow-comparison-row bow-candidate-row"><span>'+escapeHTML(label)+
   '</span><span>'+fmt(value,digits)+(unit?' '+escapeHTML(unit):'')+'</span><b>Candidate</b></div>';
  return '<section class="bow-comparison bow-comparison-candidate" aria-label="Candidate bow combat stats"><header><span>No bow equipped</span><span aria-hidden="true">→</span><strong>'+escapeHTML(after.name)+'</strong></header>'+
   '<div class="bow-comparison-rows">'+candidateRow('Base damage',after.damage,'',2)+
   candidateRow('Draw time',after.draw,'sec',2)+candidateRow('Stamina per shot',after.stamina,'',2)+
   candidateRow('Effective range',after.range,'',0)+candidateRow('Base reload',after.reload,'sec',2)+'</div>'+
   (comparison.context?'<small>'+escapeHTML(comparison.context)+'</small>':'')+'</section>';
 }
 return '<section class="bow-comparison" aria-label="Bow combat comparison"><header><span>'+escapeHTML(before.name)+'</span><span aria-hidden="true">→</span><strong>'+escapeHTML(after.name)+'</strong></header>'+
  '<div class="bow-comparison-rows">'+row('Base damage',before.damage,after.damage,delta.damage,'',2,true)+
  row('Draw time',before.draw,after.draw,delta.draw,'sec',2,false)+
  row('Stamina per shot',before.stamina,after.stamina,delta.stamina,'',2,false)+
  row('Effective range',before.range,after.range,delta.range,'',0,true)+
  row('Base reload',before.reload,after.reload,delta.reload,'sec',2,false)+'</div>'+
  (comparison.context?'<small>'+escapeHTML(comparison.context)+'</small>':'')+'</section>';
}

function renderMeleeComparison(comparison){
 if(!comparison)return'';
 if(!comparison.valid||!comparison.next)return '<section class="smithy-melee-comparison" role="status">'+
  escapeHTML(comparison.reason||'Melee comparison unavailable')+'</section>';
 const current=comparison.current,next=comparison.next,delta=comparison.delta||{};
 const definitions=[
  ['Reach','reach','',0,true],['Attack time','attackTime','s',2,false],['Recovery','recovery','s',2,false],
  ['Stamina','stamina','',1,false],['Damage','damage','',2,true],
  ['Shield pressure','shieldPressure','',1,true],['Windup','windup','s',2,false],['Weight','weight','',2,false]
 ];
 const row=([label,key,unit,digits,higher])=>{
  if(!Number.isFinite(next[key]))return '';
  const value=Number(next[key]),change=Number(delta[key]),hasCurrent=current&&Number.isFinite(Number(current[key]));
  const visibleChange=Math.abs(change)>=.5*10**-digits;
  const better=hasCurrent&&visibleChange&&(higher?change>0:change<0);
  const worse=hasCurrent&&visibleChange&&!better;
  const show=number=>Number(number).toFixed(digits);
  const changeText=visibleChange?(change>0?'+':'−')+show(Math.abs(change))+unit:'—';
  return '<div class="smithy-melee-row '+(better?'is-better':worse?'is-worse':'')+'"><span>'+escapeHTML(label)+'</span><span title="'+
   (hasCurrent?'Equipped '+show(current[key])+unit:'')+'">'+show(value)+unit+'</span><b>'+escapeHTML(changeText)+'</b></div>';
 };
 return '<section class="smithy-melee-comparison" aria-label="Melee combat comparison"><header><small>'+
  (current?escapeHTML(current.name||'Equipped weapon'):'No melee weapon equipped')+'</small><span aria-hidden="true">→</span><strong>'+
  escapeHTML(next.name||'Candidate weapon')+(next.moveLabel?' · '+escapeHTML(next.moveLabel):'')+'</strong></header>'+
  '<div class="smithy-melee-grid">'+definitions.slice(0,5).map(row).join('')+'</div>'+
  '<details class="smithy-melee-details"><summary>Attack details</summary><div class="smithy-melee-grid">'+
  definitions.slice(5).map(row).join('')+'</div>'+(comparison.context?'<small class="smithy-context">'+escapeHTML(comparison.context)+'</small>':'')+'</details></section>';
}

window.UACharacterUI={init,readAppearance,showAppearance,portraitMarkup,renderStats,renderCharacterSummary,renderGearRequirement,renderBowComparison,renderMeleeComparison};
init();
})();
