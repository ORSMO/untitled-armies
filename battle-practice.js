(function(){
'use strict';

const form=document.getElementById('practiceSetup');
const playerFaction=document.getElementById('practiceFaction');
const enemyFaction=document.getElementById('practiceEnemyFaction');
const enemyRealm=document.getElementById('practiceEnemyRealm');
const opponent=document.getElementById('practiceOpponent');
const banditType=document.getElementById('practiceBanditType');
const banditField=document.getElementById('practiceBandits'),campLevel=document.getElementById('practiceCampLevel');
const forgePreset=document.getElementById('practiceForgePreset');

const defaultEnemyFaction=enemyFaction.value;
enemyFaction.replaceChildren(...Array.from(playerFaction.options,option=>
 new Option(option.textContent,option.value)
));
enemyFaction.value=defaultEnemyFaction;
const forge=window.UABattleForge;
for(const preset of [...(forge?.listPresets()||[]),...(forge?.regionalPatterns||[])]){
 if(['sword','spear','axe','bow'].includes(preset.baseWeapon)||preset.build?.version===2){
  forgePreset.add(new Option(preset.name,preset.id));
 }
}

const restoredSettings=new URLSearchParams(window.location.search);
for(const control of form.elements){
 const value=restoredSettings.get(control.name);
 if(value===null)continue;
 if(control.type==='select-one'&&Array.from(control.options).some(option=>option.value===value)){
  control.value=value;
 }else if(control.type==='number'&&/^[0-9]+$/.test(value)){
  const number=Number(value);
  if(Number.isInteger(number)&&number>=Number(control.min)&&number<=Number(control.max)){
   control.value=String(number);
  }
 }
}

function updateOpponent(){
 const outlaws=opponent.value==='bandit';
 enemyRealm.hidden=outlaws;
 banditField.hidden=!outlaws;
 banditType.disabled=!outlaws;
 campLevel.hidden=!outlaws||!banditType.value;
 campLevel.querySelector('input').disabled=campLevel.hidden;
}
opponent.addEventListener('change',updateOpponent);
banditType.addEventListener('change',updateOpponent);
updateOpponent();

form.addEventListener('submit',event=>{
 event.preventDefault();
 if(!form.reportValidity())return;
 const settings=new URLSearchParams(new FormData(form));
 if(!settings.get('forgePreset'))settings.delete('forgePreset');
 if(event.submitter?.name==='deploy')settings.set('deploy','1');
 window.location.assign('campaign-battle.html?'+settings.toString());
});
})();
