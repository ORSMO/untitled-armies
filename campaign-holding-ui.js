'use strict';

(() => {
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const num=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const int=(value,fallback=0)=>Math.max(0,Math.floor(num(value,fallback)));
const money=value=>int(value).toLocaleString();
const label=value=>String(value||'').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const safeId=value=>String(value??'').replace(/[^a-zA-Z0-9_-]/g,'-');

function create({root,siegeRoot,onAction}={}){
 if(typeof root==='string')root=document.querySelector(root);
 if(typeof siegeRoot==='string')siegeRoot=document.querySelector(siegeRoot);
 if(!root)throw new Error('UAHoldingUI requires a root element');
 let lastModel={},activeTab='garrison',selectedDesign=null,selectedSlot=null;
 let announcement='';
 const send=(type,detail={})=>{
  const result=typeof onAction==='function'?onAction({type,...detail}):undefined;
  if(typeof result==='string')announcement=result;
  else if(result&&typeof result.message==='string')announcement=result.message;
  return result;
 };
 const tabs=model=>Array.isArray(model.tabs)&&model.tabs.length?model.tabs:[
  {id:'garrison',label:'Garrison'}, {id:'supplies',label:'Supplies'},
  {id:'armory',label:'Armory'}, {id:'siege',label:'Siege'}
 ];
 function tabButton(item,current){
  if(item.available===false)return '';
  const id=safeId(item.id);
  return '<button type="button" class="holding-tab" role="tab" id="holdingTab-'+id+'" aria-controls="holdingView-'+id+'" aria-selected="'+(current===item.id)+'" tabindex="'+(current===item.id?'0':'-1')+'" data-holding-tab="'+esc(item.id)+'"'+(item.disabled?' disabled':'')+'>'+esc(item.label||label(item.id))+'</button>';
 }
 function notice(text,kind='info'){
  return text?'<p class="holding-notice holding-notice-'+esc(kind)+'">'+esc(text)+'</p>':'';
 }
 function button(action,text,{disabled=false,className='',attrs=''}={}){
  return '<button type="button" class="holding-button '+esc(className)+'" data-holding-action="'+esc(action)+'" '+attrs+(disabled?' disabled':'')+'>'+esc(text)+'</button>';
 }
 function stats(entries){
  return '<div class="holding-stats">'+entries.map(([value,name])=>'<div class="holding-stat"><b>'+esc(value)+'</b><small>'+esc(name)+'</small></div>').join('')+'</div>';
 }
 function garrisonView(model){
  const data=model.garrison||{},company=model.company||{};
  const transferRow=(group,direction,word)=>'<article class="holding-row"><div class="holding-row-copy"><b>'+esc(group.name||'Soldiers')+'</b><small>'+int(group.count)+(group.wounded?(' · '+int(group.wounded)+' wounded'):'')+'</small></div><div class="holding-transfer">'+
   '<label class="holding-quantity">Amount<input inputmode="numeric" type="number" min="1" max="'+Math.max(1,int(group.transferLimit??group.count))+'" value="1" data-holding-quantity="'+esc(group.id)+'" aria-label="Transfer amount for '+esc(group.name||'soldiers')+'"></label>'+
   button('garrison-transfer',word, {disabled:direction==='take'?group.canTake===false:group.canLeave===false,className:'holding-small',attrs:'data-direction="'+direction+'" data-group="'+esc(group.id)+'"'})+
   '</div>'+notice(group.reason,'muted')+'</article>';
  const stationed=(data.groups||[]).map(group=>transferRow(group,'take','Take')).join('')||'<p class="holding-empty">No troops are stationed here yet.</p>';
  const companyRows=(company.groups||[]).map(group=>transferRow(group,'leave','Leave')).join('')||'<p class="holding-empty">No company groups are available to station.</p>';
  return '<section class="holding-view" id="holdingView-garrison" role="tabpanel" aria-labelledby="holdingTab-garrison" data-holding-view="garrison">'+
   '<div class="holding-section-head"><div><h3>Garrison</h3><p>Move soldiers between your company and this holding.</p></div></div>'+
   stats([[int(data.count),'Stationed'],[int(data.capacity)||'—','Capacity'],[int(company.count),'Company'],[int(company.capacity)||'—','Company limit']])+notice(data.reason,'warning')+
   '<div class="holding-transfer-columns"><section><h4>Stationed troops · take to company</h4><div class="holding-list">'+stationed+'</div></section><section><h4>Company · leave at garrison</h4><div class="holding-list">'+companyRows+'</div></section></div><div class="holding-live" role="status" aria-live="polite">'+esc(announcement||model.message||'')+'</div></section>';
 }
 function suppliesView(model){
  const data=model.supplies||{};
  const rows=(data.items||[]).map(item=>'<article class="holding-row holding-supply-row"><div class="holding-row-copy"><b>'+esc(item.name||label(item.id))+'</b><small>'+int(item.stock)+' in store'+(item.dailyUse!=null?' · '+int(item.dailyUse)+'/day':'')+(item.daysLeft!=null?' · '+esc(item.daysLeft)+' days':'')+'</small></div><div class="holding-supply-meta">'+
   (item.price!=null?'<b>'+money(item.price)+' denars</b>':'')+
   (item.canBuy!==undefined&&item.price!=null?button('supply-buy','Buy supplies',{disabled:!item.canBuy,className:'holding-small',attrs:'data-item="'+esc(item.id)+'"'}):'')+
   (item.canTransfer!==undefined?'<label class="holding-quantity">Amount<input inputmode="numeric" type="number" min="1" max="'+Math.max(1,int(item.transferLimit??item.stock))+'" value="1" data-supply-quantity="'+esc(item.id)+'" aria-label="Transfer amount of '+esc(item.name||label(item.id))+'"></label>'+button('supply-transfer',item.transferDirection==='withdraw'?'Withdraw':'Deposit',{disabled:!item.canTransfer,className:'holding-small',attrs:'data-item="'+esc(item.id)+'" data-direction="'+esc(item.transferDirection||'deposit')+'"'}):'')+
   '</div>'+notice(item.reason,'muted')+'</article>').join('')||'<p class="holding-empty">No supply ledger is available.</p>';
  return '<section class="holding-view" id="holdingView-supplies" role="tabpanel" aria-labelledby="holdingTab-supplies" data-holding-view="supplies">'+
   '<div class="holding-section-head"><div><h3>Stores &amp; supplies</h3><p>Current provisions, materials, and readiness at this holding.</p></div></div>'+
   stats([[money(data.treasury),'Holding funds'],[int(data.provisions),'Provisions'],[data.daysRemaining==null?'—':esc(data.daysRemaining),'Days supplied']])+notice(data.status,'info')+
   '<div class="holding-list">'+rows+'</div><div class="holding-live" role="status" aria-live="polite">'+esc(announcement||model.message||'')+'</div></section>';
 }
 function renderTree(nodes,selectedId,depth=0){
  return (nodes||[]).map(node=>{
   const active=node.id===selectedId;
   const children=Array.isArray(node.children)?node.children:[];
   return '<li class="holding-tree-node" style="--tree-depth:'+Math.min(5,depth)+'"><button type="button" data-holding-action="design-select" data-design="'+esc(node.id)+'" aria-current="'+(active?'true':'false')+'" class="holding-tree-select" aria-pressed="'+active+'"><span>'+esc(node.name||'Unnamed design')+'</span><small>Rank '+int(node.tier??node.rank,1)+' · '+esc(node.roleLabel||label(node.role))+' · Rev '+int(node.revision,1)+'</small></button>'+
    (children.length?'<ul>'+renderTree(children,selectedId,depth+1)+'</ul>':'')+'</li>';
  }).join('');
 }
 function designView(model){
  const data=model.armory||{},draft=data.draft||{},selected=data.selected||data.design||{};
  const currentId=selectedDesign||data.selectedId||selected.id;
  if(selectedDesign==null)selectedDesign=currentId||null;
  const d=data.draft||selected||{};
  const slots=data.slots||[];
  const slot=slots.find(item=>item.id===(selectedSlot||data.selectedSlot))||slots[0];
  if(selectedSlot==null&&slot)selectedSlot=slot.id;
  const choices=(slot?.options||[]).map(item=>'<button type="button" class="holding-gear-choice'+(item.id===slot.itemId?' is-equipped':'')+'" data-holding-action="design-slot-item" data-slot="'+esc(slot.id)+'" data-item="'+esc(item.id)+'"'+(item.known===false||item.eligible===false?' disabled':'')+'><span><b>'+esc(item.name||label(item.id))+'</b><small>'+esc(item.reason||(item.known===false?'Not discovered':item.eligible===false?'Does not fit this role':''))+'</small></span>'+(item.stats?'<small>'+esc(Object.entries(item.stats).map(([k,v])=>label(k)+': '+v).join(' · '))+'</small>':'')+'</button>').join('')||'<p class="holding-empty">Choose a slot to view compatible equipment.</p>';
  const slotButtons=slots.map(item=>'<button type="button" class="holding-slot'+(slot?.id===item.id?' is-selected':'')+'" data-holding-action="design-select-slot" data-slot="'+esc(item.id)+'" aria-pressed="'+(slot?.id===item.id)+'"><b>'+esc(item.label||label(item.id))+'</b><small>'+esc(item.itemName||'No item assigned')+'</small></button>').join('');
  const parents=(data.parents||[]).map(parent=>'<option value="'+esc(parent.id)+'"'+(parent.id===d.parentId?' selected':'')+'>'+esc(parent.name)+' · Rev '+int(parent.revision,1)+'</option>').join('');
  const roles=(data.roles||[]).map(role=>'<option value="'+esc(role.id)+'"'+(role.id===d.role?' selected':'')+'>'+esc(role.label||label(role.id))+'</option>').join('');
  const allocations=(data.allocations||[]).map(field=>'<label class="holding-allocation">'+esc(field.label||label(field.field))+'<input type="number" inputmode="numeric" min="'+num(field.min,0)+'" max="'+num(field.max,100)+'" step="'+Math.max(.01,num(field.step,1))+'" value="'+num(field.value,0)+'" data-focus-key="design-'+esc(field.field)+'" data-design-field="'+esc(field.field)+'" aria-label="'+esc(field.label||label(field.field))+'"></label>').join('');
  const errors=(data.quote?.errors||[]).map(error=>'<li>'+esc(typeof error==='string'?error:error.message||error.label||'Design needs attention')+'</li>').join('');
  const quote=data.quote||{};
  const tree=renderTree(data.tree||[],currentId);
  const targets=(data.refit?.groups||data.refit?.targets||[]).map(target=>'<option value="'+esc(target.id)+'"'+(target.id===(data.refit.groupId||data.refit.selectedId)?' selected':'')+'>'+esc(target.label||target.name||target.id)+'</option>').join('');
  const promotion=data.promotion||{},branchOptions=(promotion.branches||[]).map(branch=>'<option value="'+esc(branch.id)+'"'+(branch.id===promotion.designId?' selected':'')+'>'+esc(branch.name||branch.id)+'</option>').join('');
  const groupOptions=(promotion.groups||[]).map(group=>'<option value="'+esc(group.id)+'"'+(group.id===promotion.groupId?' selected':'')+'>'+esc(group.name||group.id)+' · '+int(group.count)+'</option>').join('');
  const recruit=data.recruit||{},recruitEnabled=recruit.enabled??(int(recruit.max)>0);
  return '<section class="holding-view holding-armory" id="holdingView-armory" role="tabpanel" aria-labelledby="holdingTab-armory" data-holding-view="armory">'+
   '<div class="holding-section-head"><div><h3>Armory</h3><p>Manage troop designs, equipment, and field refits.</p></div><div class="holding-actions">'+button('design-new','New troop',{className:'holding-small',disabled:data.canCreate===false,attrs:'data-kind="root"'})+(currentId?button('design-new','Add branch',{className:'holding-small',disabled:data.canBranch===false,attrs:'data-kind="child" data-parent="'+esc(currentId)+'"'}):'')+(currentId&&data.canEdit!==false?button('design-edit','Revise',{className:'holding-small'}):'')+'</div></div>'+notice(data.notice,'info')+
   '<div class="holding-armory-layout"><aside class="holding-design-tree" aria-label="Troop design tree"><h4>Design tree</h4>'+(tree?'<ul>'+tree+'</ul>':'<p class="holding-empty">No troop designs yet.</p>')+'</aside>'+
   '<div class="holding-design-main"><section class="holding-draft"><h4>'+esc(d.kind==='child'?'Branch design':d.kind==='edit'?'Revise design':'Troop design')+'</h4>'+ 
   '<div class="holding-draft-fields"><label>Design name<input maxlength="36" value="'+esc(d.name||'')+'" data-focus-key="design-name" data-design-field="name" autocomplete="off"></label>'+ 
   '<label>Troop role<select data-focus-key="design-role" data-design-field="role">'+(roles||'<option value="">Choose a role</option>')+'</select></label>'+
   (d.kind==='child'?'<label class="holding-parent-field">Parent design<select data-focus-key="design-parent" data-design-field="parentId"><option value="">Choose parent</option>'+parents+'</select></label>':'')+
   '</div>'+(allocations?'<fieldset class="holding-allocation-fields"><legend>Attributes &amp; skills</legend>'+allocations+'</fieldset>':'')+
   '<div class="holding-points">'+stats([[Math.max(0,int(data.points?.available)-int(data.points?.used)),'Budget left'],[int(data.points?.used),'Points spent'],[d.tier||'—','Rank']])+'</div>'+
   '<div class="holding-gear-editor"><h4>Equipment fit</h4><div class="holding-slot-list" role="group" aria-label="Choose an equipment slot">'+slotButtons+'</div><div class="holding-gear-options" role="group" aria-label="Available equipment">'+choices+'</div></div>'+
   '<div class="holding-quote"><h4>Recruiting cost &amp; gear preview</h4>'+(quote.gearPreview?'<div class="holding-gear-preview">'+quote.gearPreview.map(item=>'<span>'+esc(item.name||item.label)+' <small>'+esc(item.detail||'')+'</small></span>').join('')+'</div>':'')+
   stats([[money(quote.cost),'Denars per recruit'],[int(quote.points),'Design points spent'],[quote.gearCount==null?'—':int(quote.gearCount),'Gear changes']])+ 
   (errors?'<ul class="holding-errors" role="alert">'+errors+'</ul>':'')+notice(quote.reason,'warning')+
   '<div class="holding-actions">'+button('design-save',d.kind==='edit'?'Save revision':'Save design',{className:'holding-primary',disabled:quote.valid===false||data.canSave===false})+'</div></div></section>'+
   (data.selectedId&&(recruit.enabled||recruit.reason)?'<section class="holding-armory-action"><h4>Recruit this design</h4><label>Volunteers<input type="number" min="1" max="'+Math.max(1,int(recruit.max,20))+'" value="'+Math.max(1,int(recruit.quantity,1))+'" data-armory-quantity="recruit"></label><span class="holding-cost">'+money(recruit.cost)+' denars each</span>'+button('armory-recruit','Recruit',{disabled:!recruitEnabled})+notice(recruit.reason,'muted')+'</section>':'')+
   (promotion.branches?.length&&promotion.groups?.length?'<section class="holding-armory-action"><h4>Promote company troops</h4><label>Branch<select data-promotion-design><option value="">Choose a branch</option>'+branchOptions+'</select></label><label>Company group<select data-promotion-group><option value="">Choose a troop group</option>'+groupOptions+'</select></label><label>Quantity<input type="number" min="1" max="'+Math.max(1,int(promotion.max,20))+'" value="'+Math.max(1,int(promotion.quantity,1))+'" data-armory-quantity="promotion"></label>'+button('armory-promote','Promote',{disabled:promotion.enabled===false||!promotion.designId||!promotion.groupId})+notice(promotion.reason,'muted')+'</section>':'')+
   (data.refit&&(data.refit.groups||data.refit.targets||[]).length?'<section class="holding-refit"><div><h4>Partial refit</h4><p>Bring soldiers up to this design revision.</p></div><label>Company group<select data-holding-refit-target><option value="">Choose a target</option>'+targets+'</select></label><label>Soldiers<input type="number" min="1" max="'+Math.max(1,int(data.refit.max,20))+'" value="'+Math.max(1,int(data.refit.quantity,1))+'" data-armory-quantity="refit"></label>'+button('armory-refit','Refit soldiers',{className:'holding-primary',disabled:data.refit?.canRefit===false||!data.refit.groupId})+notice(data.refit.reason,'muted')+'</section>':'')+
   '</div></div><div class="holding-live" role="status" aria-live="polite">'+esc(announcement||model.message||'')+'</div></section>';
 }
 function siegeView(model,standalone=false){
  const data=model.siege||model||{},actions=(data.actions||[]).map(action=>'<div class="holding-siege-action">'+button('siege-action',action.label||label(action.id),{disabled:action.enabled===false,className:action.primary?'holding-primary':'',attrs:'data-siege-action="'+esc(action.id)+'"'})+notice(action.reason,'muted')+'</div>').join('');
  const count=value=>value==null?'—':Number.isFinite(Number(value))?money(value):esc(value);
  const body='<div class="holding-section-head"><div><h3>'+(standalone?'Siege council':'Siege status')+'</h3><p>'+esc(data.subtitle||data.status||data.statusText||'Review defenses, supplies, and available orders.')+'</p></div></div>'+ 
   stats([[data.phase||'—','Phase'],[data.days??'—',data.daysLabel||(typeof data.days==='number'?'Days':'Status')],[data.wall??'—',data.wallLabel||'Wall strength'],[data.foodDays??data.food??'—','Food reserve']])+ 
   '<div class="holding-siege-sides"><article><b>Besieging force</b><span>'+count(data.attacker??data.attackers)+'</span></article><article><b>Garrison</b><span>'+count(data.defender??data.defenders)+'</span></article></div>'+notice(data.reason,'warning')+
   (data.events?.length?'<ol class="holding-siege-events">'+data.events.map(event=>'<li>'+esc(event.text||event)+'</li>').join('')+'</ol>':'')+
   '<div class="holding-actions">'+actions+'</div><div class="holding-live" role="status" aria-live="polite">'+esc(announcement||data.message||'')+'</div>';
  if(standalone)return '<section class="siege-dialog-content" role="region" aria-label="Siege council">'+body+'</section>';
  return '<section class="holding-view" id="holdingView-siege" role="tabpanel" aria-labelledby="holdingTab-siege" data-holding-view="siege">'+body+'</section>';
 }
 function preserveFocus(target,draw){
  const active=target.contains(document.activeElement)?document.activeElement:null;
  const key=active?.getAttribute('data-focus-key')||active?.dataset?.holdingAction||active?.dataset?.holdingTab;
  const slot=active?.dataset?.slot,design=active?.dataset?.design;
  const scroll=target.scrollTop;
  draw();target.scrollTop=scroll;
  if(key){const candidates=[...target.querySelectorAll('[data-focus-key],[data-holding-action],[data-holding-tab]')];
   const next=candidates.find(node=>(node.getAttribute('data-focus-key')||node.dataset.holdingAction||node.dataset.holdingTab)===key&&node.dataset.slot===slot&&node.dataset.design===design)||candidates.find(node=>(node.getAttribute('data-focus-key')||node.dataset.holdingAction||node.dataset.holdingTab)===key);
   next?.focus({preventScroll:true});
  }
 }
 function render(model={}){
  const previousSite=lastModel.site?.id;
  lastModel=model||{};
  if(previousSite!==undefined&&previousSite!==lastModel.site?.id){selectedDesign=null;selectedSlot=null;announcement='';}
  selectedDesign=lastModel.armory?.selectedId??null;
  const allTabs=tabs(lastModel),validTabs=allTabs.filter(tab=>tab.available!==false);
  activeTab=validTabs.some(tab=>tab.id===lastModel.activeTab)?lastModel.activeTab:(validTabs[0]?.id||'garrison');
  preserveFocus(root,()=>{
   const site=lastModel.site||{};
   root.innerHTML='<div class="holding-shell"><header class="holding-heading"><div><div class="holding-eyebrow">'+esc(site.typeLabel||label(site.type)||'HOLDING')+(site.owner? ' · '+esc(site.owner):'')+'</div><h2>'+esc(site.name||'Holding')+'</h2></div><div class="holding-heading-status">'+(site.isPlayerOwned?'<span class="holding-badge">Your holding</span>':'')+(lastModel.playerGold!=null?'<span>'+money(lastModel.playerGold)+' denars</span>':'')+'</div></header>'+ 
    '<nav class="holding-tabs" role="tablist" aria-label="Holding management">'+validTabs.map(tab=>tabButton(tab,activeTab)).join('')+'</nav><div class="holding-content">'+
     (activeTab==='garrison'?garrisonView(lastModel):activeTab==='supplies'?suppliesView(lastModel):activeTab==='armory'?designView(lastModel):siegeView(lastModel))+'</div></div>';
  });
 }
 function renderSiege(model={}){
  if(!siegeRoot)return;
  preserveFocus(siegeRoot,()=>{siegeRoot.innerHTML=siegeView(model,true)});
 }
 function handleClick(event){
  const tab=event.target.closest('[data-holding-tab]');
  if(tab){activeTab=tab.dataset.holdingTab;send('tab',{tab:activeTab});render({...lastModel,activeTab});return}
  const control=event.target.closest('[data-holding-action]');if(!control||control.disabled)return;
  const type=control.dataset.holdingAction;
  if(type==='garrison-transfer')send(type,{direction:control.dataset.direction,groupId:control.dataset.group,quantity:int(control.closest('.holding-row')?.querySelector('[data-holding-quantity]')?.value,1)});
  else if(type==='supply-buy')send(type,{itemId:control.dataset.item});
  else if(type==='supply-transfer')send(type,{itemId:control.dataset.item,direction:control.dataset.direction,quantity:int(root.querySelector('[data-supply-quantity="'+CSS.escape(control.dataset.item)+'"]')?.value,1)});
  else if(type==='design-select'){selectedDesign=control.dataset.design;send(type,{id:selectedDesign});}
  else if(type==='design-select-slot'){selectedSlot=control.dataset.slot;render(lastModel);root.querySelector('[data-holding-action="design-select-slot"][data-slot="'+CSS.escape(selectedSlot)+'"]')?.focus({preventScroll:true});return}
  else if(type==='design-slot-item')send(type,{slot:control.dataset.slot,itemId:control.dataset.item});
  else if(type==='design-new')send(type,{kind:control.dataset.kind||'root',parentId:control.dataset.parent||null});
  else if(type==='design-edit')send(type,{id:selectedDesign||lastModel.armory?.selectedId});
  else if(type==='design-save')send(type,{draft:lastModel.armory?.draft});
  else if(type==='armory-refit')send(type,{groupId:root.querySelector('[data-holding-refit-target]')?.value||null,quantity:int(root.querySelector('[data-armory-quantity="refit"]')?.value,1)});
  else if(type==='armory-recruit')send(type,{quantity:int(root.querySelector('[data-armory-quantity="recruit"]')?.value,1)});
  else if(type==='armory-promote')send(type,{groupId:root.querySelector('[data-promotion-group]')?.value||null,designId:root.querySelector('[data-promotion-design]')?.value||null,quantity:int(root.querySelector('[data-armory-quantity="promotion"]')?.value,1)});
  else if(type==='siege-action')send(type,{action:control.dataset.siegeAction});
 }
 root.addEventListener('click',handleClick);
 root.addEventListener('change',event=>{
  const control=event.target;
  if(control.matches('[data-design-field]'))send('design-field',{field:control.dataset.designField,value:control.value});
  else if(control.matches('[data-holding-refit-target]'))send('armory-refit-target',{targetId:control.value});
  else if(control.matches('[data-promotion-design]'))send('promotion-design',{designId:control.value});
  else if(control.matches('[data-promotion-group]'))send('promotion-group',{groupId:control.value});
  const refitButton=root.querySelector('[data-holding-action="armory-refit"]');
  if(refitButton&&control.matches('[data-holding-refit-target]'))refitButton.disabled=!control.value||lastModel.armory?.refit?.canRefit===false;
  const promoteButton=root.querySelector('[data-holding-action="armory-promote"]');
  if(promoteButton&&(control.matches('[data-promotion-design]')||control.matches('[data-promotion-group]'))){
   promoteButton.disabled=lastModel.armory?.promotion?.enabled===false||!root.querySelector('[data-promotion-design]')?.value||!root.querySelector('[data-promotion-group]')?.value;
  }
 });
 root.addEventListener('keydown',event=>{
  const tab=event.target.closest('[data-holding-tab]');if(!tab)return;
  const tabList=[...root.querySelectorAll('[data-holding-tab]')];let index=tabList.indexOf(tab);
  if(event.key==='ArrowRight')index=(index+1)%tabList.length;else if(event.key==='ArrowLeft')index=(index-1+tabList.length)%tabList.length;else if(event.key==='Home')index=0;else if(event.key==='End')index=tabList.length-1;else return;
  event.preventDefault();tabList[index].click();tabList[index].focus();
 });
 if(siegeRoot)siegeRoot.addEventListener('click',event=>{
  const action=event.target.closest('[data-siege-action]');if(action&&!action.disabled)send('siege-action',{action:action.dataset.siegeAction});
 });
 return {render,renderSiege};
}

window.UAHoldingUI={create};
})();
