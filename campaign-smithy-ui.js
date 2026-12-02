(function(){
'use strict';

const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({
 '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[char]);
const partLabels={spear:{head:'Spearhead'},axe:{head:'Axe head'},bow:{string:'Bowstring'}};
const labels={draw:'Draw time'};
const title=value=>labels[value]||(value.charAt(0).toUpperCase()+value.slice(1)).replace(/([a-z])([A-Z])/g,'$1 $2');
const statNumber=value=>Number.isFinite(value)?String(Math.round(value*100)/100):'—';

function option(id,name,selected){
 return '<option value="'+escapeHTML(id)+'"'+(id===selected?' selected':'')+'>'+escapeHTML(name)+'</option>';
}
function hasUnlock(unlocks,id){
 if(!id||!unlocks)return false;
 if(Array.isArray(unlocks))return unlocks.includes(id);
 if(unlocks instanceof Set)return unlocks.has(id);
 return unlocks[id]===true;
}
function stats(weapon,baseline){
 const profile=weapon?.profile;
 if(!profile)return'';
 const statsKeys=weapon.category==='bow'?['range','damage','draw','weight']:['reach','damage','handling','weight'];
 return '<div class="smithy-stats">'+statsKeys.map(id=>{
  const value=profile[id],unit=id==='draw'?'s':'';
  const change=baseline?Math.round((value-baseline[id])*100)/100:0;
  const difference=change?'<small class="smithy-delta">'+(change>0?'+':'')+statNumber(change)+unit+'</small>':'';
  const hint=id==='draw'?' title="Seconds to draw an arrow"':'';
  return '<span class="smithy-stat"'+hint+'><b>'+statNumber(value)+unit+difference+'</b><small>'+title(id)+'</small></span>';
 }).join('')+'</div>';
}
function weaponName(weapon){
 if(!weapon)return'';
 if(weapon.build?.name)return weapon.name;
 const [type,segments,finish]=weapon.name.split(' · ');
 return segments&&finish?type+' · '+finish:weapon.name;
}
function materialLabel(materials){
 return Object.entries(materials||{}).filter(([,quantity])=>quantity>0).map(([id,quantity])=>
  quantity+' '+title(id).toLowerCase()
 ).join(' · ');
}

function craftsmanshipLabel(value){
 if(typeof value==='string')return value;
 if(!value||typeof value!=='object')return'';
 if(!value.quality)return '';
 return value.quality==='fine'?'Fine':'Standard'+(Number.isFinite(value.fineThreshold)?' · Fine at Smithing '+value.fineThreshold:'');
}
function equipmentNote(item){
 const ui=window.UACharacterUI;
 return (item.requirement&&ui?.renderGearRequirement?ui.renderGearRequirement(item.requirement):'')+
  (item.bowComparison&&ui?.renderBowComparison?ui.renderBowComparison(item.bowComparison):'')+
  (item.meleeComparison&&ui?.renderMeleeComparison?ui.renderMeleeComparison(item.meleeComparison):'');
}
function create(callbacks){
 const forge=window.UABattleForge;
 const workshop=document.getElementById('townSmithy');
 const character=document.getElementById('characterForgedWeapons');
 let siteId=null,mode='forge',pending=null,updatedMessage='';
 const drafts=new Map();
 const categories=forge.categories;
 const catalog=forge.catalogV2||forge.catalog;
 const categoryName=id=>catalog[id]?.name||forge.catalog[id]?.name||title(id);
 let gearFilter='all',gearSearch='',partSearch='';
 let category=categories[0];

 function draft(){
  if(!drafts.has(category))drafts.set(category,(forge.defaultBuildV2?.(category)||forge.defaultBuild(category)));
  return drafts.get(category);
 }
 function options(){return callbacks.options?.(draft(),siteId)||{}}
 function renderQuote(){
  const preview=workshop.querySelector('[data-smithy-preview]'),actions=workshop.querySelector('[data-smithy-quote-actions]');
  if(!preview||!actions)return;
  const gearButton='<button type="button" class="btn" data-smithy-mode="gear" aria-label="Manage gear">Gear</button>';
  const quote=callbacks.quote(draft(),siteId);
  if(!quote){preview.innerHTML='<p>Choose a valid weapon build.</p>';actions.innerHTML=gearButton;return}
  const materials=Object.entries(quote.materials||{}).filter(([,quantity])=>quantity>0);
  const pack=callbacks.resources();
  const tokens=materials.map(([id,quantity])=>'<span'+((pack[id]||0)<quantity?' class="short"':'')+'>'+
   escapeHTML(title(id))+' '+(pack[id]||0)+'/'+quantity+'</span>').join('');
  const baseline=forge.resolve(forge.defaultBuild(category))?.profile;
  const craft=options(),craftsmanship=craftsmanshipLabel(quote.craftsmanship||quote.qualityPreview||craft.craftsmanship);
  const buildStatus=quote.buildStatus;
  preview.innerHTML='<h3>'+escapeHTML(weaponName(quote.weapon))+'</h3>'+
   (craftsmanship?'<p class="smithy-craftsmanship">Craftsmanship · '+escapeHTML(craftsmanship)+'</p>':'')+
   (buildStatus?'<p class="smithy-build-status">'+escapeHTML(buildStatus)+'</p>':'')+
   (quote.meleeComparison?'':stats(quote.weapon,baseline)+
    '<small class="smithy-meta smithy-baseline">Compared with a standard '+escapeHTML(categoryName(category).toLowerCase())+'</small>')+
   '<div class="smithy-costs" aria-label="Owned and required materials">'+tokens+'</div>'+equipmentNote(quote);
  actions.innerHTML='<button class="btn primary" type="button" data-smithy-craft="materials" aria-label="Forge with materials and '+
    quote.gold+' denars"'+(quote.canMaterials?'':' disabled')+'>Forge · '+quote.gold+'</button>'+
   '<button class="btn" type="button" data-smithy-craft="gold" aria-label="Forge for '+quote.fullGold+' denars without materials"'+
    (quote.canGold?'':' disabled')+'>Gold only · '+quote.fullGold+'</button>'+gearButton;
 }
 function renderBuilder(){
  const build=draft(),work=options(),partSet=work.parts||catalog[category]?.parts||forge.catalog[category].parts;
  const templates=work.templates||[];
  const templatePicker=build.version===2&&templates.length>1?'<label>Template<select data-smithy-base>'+
   templates.map(template=>option(template.id,template.name,build.baseWeapon)).join('')+'</select></label>':'';
  const search=partSearch.trim().toLowerCase();
  const fields=Object.entries(partSet).map(([key,list])=>{
   const current=build[key];
   const filtered=list.filter(part=>!search||part.id===current||[part.name,part.source,part.hint].some(value=>String(value||'').toLowerCase().includes(search)));
   const choices=filtered.map(part=>{
    const known=part.known===true||(part.known!==false&&(!part.unlockId||hasUnlock(work.knownUnlocks||work.unlocked,part.unlockId)));
    const suffix=known?'':(part.source?' · Find in '+part.source:' · Locked');
    return '<option value="'+escapeHTML(part.id)+'"'+(part.id===current?' selected':'')+(!known?' disabled':'')+'>'+
     escapeHTML(part.name+suffix)+'</option>';
   }).join('');
   const label=partLabels[category]?.[key]||title(key);
   const hint=filtered.find(part=>part.id===current&&!part.known)?.hint;
   return '<label class="smithy-part-card" data-smithy-part-card>'+escapeHTML(label)+'<select aria-label="Choose '+escapeHTML(label)+
    '" data-smithy-part="'+escapeHTML(key)+'">'+choices+'</select>'+(hint?'<small class="smithy-discovery-hint">'+escapeHTML(hint)+'</small>':'')+'</label>';
  }).join('');
  const knownUnlocks=work.knownUnlocks||work.unlocked||[];
  const lockedParts=Object.entries(partSet).flatMap(([slot,list])=>list.filter(part=>
   part.known===false||(part.unlockId&&!part.known&&!hasUnlock(knownUnlocks,part.unlockId))
  ).map(part=>({...part,slot})));
  const discoveryPanel=lockedParts.length?'<details class="smithy-discoveries"><summary>Discover new parts <span>'+lockedParts.length+'</span></summary><div class="smithy-discovery-list">'+
   lockedParts.map(part=>'<article><div><b>'+escapeHTML(part.name)+'</b><small>'+escapeHTML(part.hint||('Find this '+title(part.slot).toLowerCase()+' at '+(part.source||'another smithy')))+
    '</small></div><button type="button" class="smithy-choice" data-smithy-learn="'+escapeHTML(part.unlockId||part.id)+'"'+
    (part.local===true&&typeof callbacks.learn==='function'?'':' disabled')+'>'+
    (part.local===true?'Learn here':'Travel')+'</button></article>').join('')+'</div></details>':'';
  const finishes=(forge.catalog.finishes||[]).map(finish=>'<button type="button" class="smithy-choice'+(finish.id===build.finish?' selected':'')+
   '" data-smithy-finish="'+escapeHTML(finish.id)+'" aria-pressed="'+(finish.id===build.finish?'true':'false')+'">'+escapeHTML(finish.name)+'</button>').join('');
  const patterns=work.presets||forge.regionalPatterns||[];
  const patternCards=patterns.filter(item=>!item.category||item.category===category).map(item=>{
   const known=item.known===true||(item.known!==false&&hasUnlock(work.knownUnlocks||work.unlocked,item.unlockId));
   const local=item.local===true||item.settlementId===siteId||item.sourceSettlementId===siteId;
   const canLearn=!known&&local&&typeof callbacks.learn==='function';
   const hint=item.hint||item.sourceName||item.settlementName||item.source||'';
   return '<article class="smithy-pattern'+(!known?' is-locked':'')+'" data-smithy-pattern-card data-pattern-search="'+escapeHTML([item.name,hint,item.category].join(' ').toLowerCase())+'">'+
    '<div><b>'+escapeHTML(item.name)+'</b><small>'+escapeHTML(known?'Pattern known':(hint?'Learn at '+hint:'Pattern undiscovered'))+'</small></div><div class="smithy-pattern-actions">'+
    (known&&item.build?'<button type="button" class="smithy-choice" data-smithy-template="'+escapeHTML(item.id)+'">Use</button>':'')+
    (!known?'<button type="button" class="smithy-choice" data-smithy-learn="'+escapeHTML(item.id||item.unlockId)+'"'+(canLearn?'':' disabled')+'>'+
     (canLearn?'Learn here':'Locked')+'</button>':'')+'</div></article>';
  }).join('');
  const patternShelf=patterns.length?'<details class="smithy-patterns"><summary>Patterns <span>'+patterns.length+'</span></summary>'+
   '<label class="smithy-template-search">Find a pattern<input type="search" inputmode="search" data-smithy-template-filter placeholder="Name or region" aria-label="Filter weapon patterns"></label>'+
   '<div class="smithy-pattern-list">'+patternCards+'</div></details>':'';
  return '<div class="smithy-modes smithy-quote-actions" data-smithy-quote-actions></div><div class="smithy-layout"><div class="smithy-fields">'+
   '<label>Weapon type<select data-smithy-family>'+categories.map(id=>option(id,categoryName(id),category)).join('')+'</select></label>'+templatePicker+
   '<label class="smithy-name">Weapon name<input type="text" data-smithy-name maxlength="32" autocomplete="off" value="'+escapeHTML(build.name||'')+'"></label>'+
   '<label class="smithy-part-search">Filter parts<input type="search" inputmode="search" data-smithy-part-filter value="'+escapeHTML(partSearch)+'" placeholder="Name or source" aria-label="Filter weapon parts"></label>'+fields+discoveryPanel+
   '<fieldset class="smithy-finish"><legend>Finish</legend>'+finishes+'</fieldset>'+patternShelf+'</div>'+
   '<section class="smithy-preview" aria-label="Weapon stats and quote" data-smithy-preview></section></div>';
 }
 function renderItem(item,inTown){
  const tag=item.crafted?'Forged weapon':item.quantity>0?item.quantity+' in pack':'Equipped';
  const canProcess=inTown&&item.quantity>0&&(!item.crafted||!item.equipped);
  const confirm=pending?.id===String(item.id)?pending:null;
  const actionButton=(id,label,enabled=true)=>'<button type="button" class="btn" data-smithy-gear="'+id+'"'+
   (enabled?'':' disabled')+'>'+escapeHTML(label)+'</button>';
  let actions='';
  if(confirm&&inTown){
   const recipient=item.troopChoices?.find(soldier=>soldier.id===confirm.soldierId);
   const text=confirm.action==='issue'?'Issue this weapon to '+(recipient?.name||'the selected soldier')+'?':
    confirm.action==='sell'?'Sell one for '+item.sellPrice+' denars?':
    confirm.action==='study'?'Study this weapon and consume it to learn '+(item.studyName||'a weapon pattern')+'?':
    'Salvage one for '+materialLabel(item.salvage)+'?';
   actions='<div class="smithy-confirm"><p>'+escapeHTML(text)+'</p><div class="smithy-actions">'+
    actionButton('confirm','Confirm')+actionButton('cancel','Keep')+'</div></div>';
  }else{
   actions='<div class="smithy-actions">'+
    (!item.equipped&&(item.canEquip||item.requirement?.requirements?.length)?actionButton('equip','Equip',item.canEquip):'')+
    (canProcess&&item.sellPrice>0?actionButton('sell','Sell · '+item.sellPrice+' denars'):'')+
    (canProcess&&item.studiable?actionButton('study','Study '+(item.studyName||'pattern')):'')+
    (canProcess&&materialLabel(item.salvage)?actionButton('salvage','Salvage'):'')+'</div>';
   if(canProcess&&item.troopChoices?.length){
    actions+='<div class="smithy-assignment"><label>Recipient<select data-smithy-recipient>'+
     item.troopChoices.map(soldier=>option(soldier.id,soldier.name)).join('')+'</select></label>'+
     actionButton('issue','Issue one')+'</div>';
   }else if(inTown&&item.issueHint)actions+='<small class="smithy-meta">'+escapeHTML(item.issueHint)+'</small>';
   if(callbacks.batch&&item.batchChoices?.length){
    actions+='<div class="smithy-batch"><label>Workshop order<select data-smithy-batch-kit>'+item.batchChoices.map(kit=>
     option(kit.id,kit.name+(kit.count>0?' · '+kit.count+' weapons':''))).join('')+'</select></label>'+actionButton('batch','Queue in workshop')+'</div>';
   }else if(inTown&&item.batchHint)actions+='<small class="smithy-meta">'+escapeHTML(item.batchHint)+'</small>';
  }
  const salvage=canProcess?materialLabel(item.salvage):'';
  return '<article class="smithy-inventory-card" data-smithy-item="'+escapeHTML(item.id)+'" data-smithy-kind="'+
   (item.equipped?'equipped':item.crafted?'forged':'stock')+'" data-smithy-crafted="'+String(!!item.crafted)+'" data-smithy-studiable="'+(item.studiable?'true':'false')+'" data-smithy-search="'+escapeHTML([item.name,item.weapon?.name,item.studyName,item.id].join(' ').toLowerCase())+'">'+
   '<h4 tabindex="-1">'+escapeHTML(item.crafted?weaponName(item.weapon):item.name)+'</h4><small class="smithy-meta">'+escapeHTML(tag)+
   (item.equipped&&tag!=='Equipped'?' · Equipped':'')+(item.craftsmanship?' · '+escapeHTML(craftsmanshipLabel(item.craftsmanship)):'')+'</small>'+
   (item.meleeComparison?'':stats(item.weapon))+
   equipmentNote(item)+
   (salvage?'<small class="smithy-meta">Salvage: '+escapeHTML(salvage)+'</small>':'')+actions+'</article>';
 }
 function refreshWorkshop(focusId){
  if(siteId==null)return;
  const forgeSelected=mode==='forge';
  workshop.innerHTML=(forgeSelected?'':'<div class="smithy-modes"><button type="button" class="btn" data-smithy-mode="forge">↩ Back to forge</button></div>')+
   '<p class="smithy-live" role="status">'+escapeHTML(updatedMessage)+'</p>'+
   (forgeSelected?renderBuilder():renderGear());
  if(forgeSelected)renderQuote();else applyGearFilters();
  if(focusId!=null){
   const card=[...workshop.querySelectorAll('[data-smithy-item]')].find(item=>item.dataset.smithyItem===String(focusId));
   card?.querySelector('h4')?.focus();
  }
 }
 function renderGear(){
  const items=callbacks.inventory(siteId);
  const filters=[['all','All'],['forged','Forged'],['stock','Carried'],['equipped','Equipped'],['study','Can study']];
  const controls='<div class="smithy-gear-tools"><label>Find gear<input type="search" inputmode="search" data-smithy-search value="'+escapeHTML(gearSearch)+'" placeholder="Name or type" aria-label="Search gear"></label>'+
   '<div class="smithy-filter-row" role="group" aria-label="Filter smithy inventory">'+filters.map(([id,label])=>
    '<button type="button" class="smithy-choice'+(gearFilter===id?' selected':'')+'" data-smithy-filter="'+id+'" aria-pressed="'+(gearFilter===id?'true':'false')+'">'+label+'</button>').join('')+'</div></div>';
  return items.length?'<section class="smithy-arsenal" aria-label="Gear available at the smithy">'+controls+'<div class="smithy-items">'+
   items.map(item=>renderItem(item,true)).join('')+'</div><p data-smithy-no-matches hidden>No gear matches this filter.</p></section>':
   '<p>No gear to manage. Forge a weapon or bring spare equipment.</p>';
 }
 function applyGearFilters(){
  const search=gearSearch.trim().toLowerCase();
  let matches=0;
  for(const card of workshop.querySelectorAll('[data-smithy-item]')){
   const type=card.dataset.smithyKind,kindMatch=gearFilter==='all'||
    (gearFilter==='study'?card.dataset.smithyStudiable==='true':
     gearFilter==='forged'?card.dataset.smithyCrafted==='true':type===gearFilter);
   card.hidden=!kindMatch||!!search&&!card.dataset.smithySearch.includes(search);
   if(!card.hidden)matches++;
  }
  const empty=workshop.querySelector('[data-smithy-no-matches]');
  if(empty)empty.hidden=matches!==0;
 }
 function filterPatterns(value){
  const search=String(value||'').trim().toLowerCase();
  for(const card of workshop.querySelectorAll('[data-smithy-pattern-card]'))card.hidden=!!search&&!card.dataset.patternSearch.includes(search);
 }
 function showTown(id){
  if(siteId!==id){siteId=id;mode='forge';pending=null;updatedMessage=''}
  refreshWorkshop();
 }
 function showCharacter(){
  const items=callbacks.inventory().filter(item=>item.crafted);
  character.hidden=items.length===0;
  character.innerHTML=items.length?'<h3>Forged weapons</h3><div class="smithy-items">'+
   items.map(item=>renderItem(item,false)).join('')+'</div>':'';
 }
 function updateBuilder(field){
  const build=draft();
  if(field.hasAttribute('data-smithy-finish'))build.finish=field.value;
  else if(field.dataset.smithyPart)build[field.dataset.smithyPart]=field.value;
  else if(field.hasAttribute('data-smithy-name'))build.name=field.value;
  else return;
  renderQuote();
 }
 workshop.addEventListener('input',event=>{
  const field=event.target;
  if(field.hasAttribute('data-smithy-name'))updateBuilder(field);
  else if(field.hasAttribute('data-smithy-part-filter')){
   const position=field.selectionStart;partSearch=field.value;refreshWorkshop();
   const next=workshop.querySelector('[data-smithy-part-filter]');next?.focus({preventScroll:true});
   if(Number.isFinite(position))next?.setSelectionRange(position,position);
  }else if(field.hasAttribute('data-smithy-template-filter'))filterPatterns(field.value);
  else if(field.hasAttribute('data-smithy-search')){gearSearch=field.value;applyGearFilters()}
 });
 workshop.addEventListener('change',event=>{
  const field=event.target;
  if(field.hasAttribute('data-smithy-family')){
   if(!categories.includes(field.value))return;
   category=field.value;updatedMessage='';refreshWorkshop();
   workshop.querySelector('[data-smithy-family]')?.focus({preventScroll:true});
  }else if(field.hasAttribute('data-smithy-base')){
   const next=forge.defaultBuildV2?.(category,field.value);
   if(!next)return;
   drafts.set(category,{...draft(),baseWeapon:next.baseWeapon});
   refreshWorkshop();workshop.querySelector('[data-smithy-base]')?.focus({preventScroll:true});
  }else if(!field.hasAttribute('data-smithy-name'))updateBuilder(field);
 });
 workshop.addEventListener('click',event=>{
  const control=event.target.closest('[data-smithy-mode],[data-smithy-craft],[data-smithy-gear],[data-smithy-finish],[data-smithy-template],[data-smithy-learn],[data-smithy-filter]');
  if(!control||control.disabled)return;
  if(control.dataset.smithyMode){
   mode=control.dataset.smithyMode;pending=null;updatedMessage='';refreshWorkshop();
   const panel=workshop.closest('.town-panel');if(panel)panel.scrollTop=0;
   workshop.querySelector(mode==='forge'?'[data-smithy-family]':'[data-smithy-mode="forge"]')?.focus({preventScroll:true});
   return;
  }
  if(control.dataset.smithyFinish){
   draft().finish=control.dataset.smithyFinish;refreshWorkshop();
   [...workshop.querySelectorAll('[data-smithy-finish]')].find(button=>button.dataset.smithyFinish===control.dataset.smithyFinish)?.focus({preventScroll:true});
   return;
  }
  if(control.dataset.smithyTemplate){
   const pattern=(options().presets||options().templates||forge.regionalPatterns||[]).find(item=>item.id===control.dataset.smithyTemplate);
   if(!pattern?.build)return;
   const nextCategory=pattern.category||pattern.build.category||category;
   if(categories.includes(nextCategory))category=nextCategory;
   drafts.set(category,{...pattern.build});updatedMessage='Pattern loaded.';refreshWorkshop();
   workshop.querySelector('[data-smithy-family]')?.focus({preventScroll:true});
   return;
  }
  if(control.dataset.smithyLearn){
   const id=control.dataset.smithyLearn,pattern=options().presets?.find(entry=>entry.id===id);
   const success=callbacks.learn?.(siteId,id);
   if(success&&pattern)drafts.set(category,{...pattern.build});
   updatedMessage=success?(pattern?'Pattern learned and loaded.':'Part learned.'):'This pattern cannot be learned here.';
   refreshWorkshop();
   return;
  }
  if(control.dataset.smithyFilter){
   gearFilter=control.dataset.smithyFilter;refreshWorkshop();
   [...workshop.querySelectorAll('[data-smithy-filter]')].find(button=>button.dataset.smithyFilter===gearFilter)?.focus({preventScroll:true});
   return;
  }
  if(control.dataset.smithyGear==='batch'){
   const card=control.closest('[data-smithy-item]'),id=card?.dataset.smithyItem,kitId=card?.querySelector('[data-smithy-batch-kit]')?.value;
   if(id&&kitId&&callbacks.batch?.(siteId,id,kitId))updatedMessage='Batch order sent to the workshop.';
   else{updatedMessage='The workshop cannot take this order.';refreshWorkshop(id)}
   return;
  }
  if(control.dataset.smithyCraft){
   const id=callbacks.craft(siteId,draft(),control.dataset.smithyCraft);
   if(!id){renderQuote();return}
   mode='gear';gearFilter='forged';gearSearch='';updatedMessage='Weapon forged.';refreshWorkshop(id);
   return;
  }
  const card=control.closest('[data-smithy-item]'),id=card?.dataset.smithyItem,action=control.dataset.smithyGear;
  if(!id)return;
  if(action==='equip'){
   if(callbacks.equip(id)){updatedMessage='Equipped.';refreshWorkshop(id)}
  }else if(action==='cancel'){
   pending=null;updatedMessage='';refreshWorkshop(id);
  }else if(action==='confirm'){
   if(!pending||pending.id!==id)return;
   const done=pending.action==='issue'?callbacks.issue(siteId,id,pending.soldierId):
    callbacks.process(siteId,id,pending.action);
   const feedback={issue:'Weapon issued.',sell:'Gear sold.',salvage:'Gear salvaged.',study:'Pattern studied.'};
   if(done)updatedMessage=feedback[pending.action];
   pending=null;refreshWorkshop(id);
  }else{
   pending={id,action,soldierId:card.querySelector('[data-smithy-recipient]')?.value};
   updatedMessage='';refreshWorkshop(id);
  }
 });
 character.addEventListener('click',event=>{
  const control=event.target.closest('[data-smithy-gear="equip"]');
  const id=control?.closest('[data-smithy-item]')?.dataset.smithyItem;
  if(id&&!control.disabled&&callbacks.equip(id))callbacks.refreshCharacter();
 });
 return {showTown,showCharacter};
}

window.UASmithyUI={create};
})();
