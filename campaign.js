
(function(){
'use strict';
const W=window.UAWorld;if(!W)throw Error('World data is missing');
const $=id=>document.getElementById(id),F=W.factions,S=W.settlements,ARMORY=window.UAArmory,FORGE=window.UABattleForge,NOBLES=window.UANobles,CHARACTERS=window.UACampaignCharacters,CHAR_UI=window.UACharacterUI,BASE_SETTLEMENTS=S.map(site=>({prosperity:site.prosperity,garrison:site.garrison}));
const PRISONERS=window.UAPrisoners,WORKSHOPS=window.UACampaignWorkshops,NOBLE_HOUSES=window.UANobleHouses;
const CORRIDORS=window.UACorridors,PLACE_ROLES=window.UACampaignPlaceRoles;
const CAMPS=window.UABanditCamps,OUTLAWS=window.UACampaignBanditProfiles,STATS=window.UACharacterStats;
const SPECIALISTS=window.UACharacterSpecialists,SPECIALIZATIONS=window.UACharacterPerks;
const EQUIPMENT_RULES=window.UAEquipmentRequirements;
const MELEE_WEAPONS=window.UAMeleeWeaponStats;
const DESIGNS=window.UATroopDesigns;
const HOLD={siteId:179,issuerId:48,villageId:185,renown:3,capacity:40,partyId:-80179};
const HOLD_PREP={timber:4,iron:2,tools:1};
const HOLD_SLOTS={weapon:'Main hand',ranged:'Ranged',armor:'Armor',shield:'Shield',mount:'Mount'};
const HOLD_RANGED=['bow','crossbow','horsebow','javelin'];
const DUTY_SKILLS=Object.values(SPECIALISTS.ROLES).map(role=>role.skill);
const placeRoles=PLACE_ROLES.create({settlements:S,factions:F,tileAt:W.tileAt});
const KEY='ua-campaign-v1',VERSION=1,MAXPARTY=75,MAX_DEPLOYED=50,MAX_ACTIVE_WORLD_WARS=2;
const clamp=W.clamp,dist=(a,b,x,y)=>Math.hypot(a-x,b-y),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const canvas=$('worldCanvas'),ctx=canvas.getContext('2d'),mini=$('minimap'),mctx=mini.getContext('2d');
let state=null,selected=null,selectedFaction=6,modalStack=[],focus=true,camera={x:3870,y:5320,zoom:.47},keys=new Set(),drag=null,last=0,lastHud=0,lastMini=0,lastSave=0,toastUntil=0,menuOpen=true,miniBase=null,view={w:900,h:600},inspectorDirty=true;
const mapPointers=new Map();
const shownSettlementLabels=new Set();
let mapPinch=null;
let townMarketView='supplies';
const TOWN_ENTRY_RANGE=155,LANDMARK_RANGE=145,PARTY_ENCOUNTER_RANGE=155,ESCORT_GAP=68;
const PILOT_HOUSE=12;
const partyLeaders=new WeakMap();
function withinReach(a,b,range){return dist(a.x,a.y,b.x,b.y)<=range&&W.travelLine(a.x,a.y,b.x,b.y)}
const screens=['screenMenu','screenCreate','screenFactions','screenAtlas','screenOptions','screenPause','screenParty','screenCharacter','screenTown','screenLandmark','screenEncounter','screenAftermath','screenSiege'];
const settingsDefault={borders:true,labels:true,roads:true,minimap:true,follow:true};
const ITEMS={
 sword:{name:'Arming sword',slot:'weapon',price:180,icon:'⚔',rating:5},axe:{name:'Battle axe',slot:'weapon',price:220,icon:'🪓',rating:6},
 spear:{name:'Soldier spear',slot:'weapon',price:145,icon:'🔱',rating:4},bow:{name:'Hunting bow',slot:'weapon',price:260,icon:'🏹',rating:4},
 shortsword:{name:'Short sword',slot:'weapon',price:125,icon:'⚔',lootOnly:true},
 greatsword:{name:'Greatsword',slot:'weapon',price:325,icon:'⚔',lootOnly:true},
 pike:{name:'Long pike',slot:'weapon',price:185,icon:'🔱',lootOnly:true},
 lance:{name:'Cavalry lance',slot:'weapon',price:205,icon:'🔱',lootOnly:true},
 crossbow:{name:'Crossbow',slot:'weapon',price:310,icon:'🏹',lootOnly:true},
 javelin:{name:'Javelins',slot:'weapon',price:115,icon:'🔱',lootOnly:true},
 horsebow:{name:'Horse bow',slot:'weapon',price:275,icon:'🏹',lootOnly:true},
 paddedArmor:{name:'Padded coat',slot:'armor',price:95,icon:'🧥',rating:1},leatherArmor:{name:'Leather armor',slot:'armor',price:230,icon:'🥋',rating:2},
 mailArmor:{name:'Mail hauberk',slot:'armor',price:510,icon:'🛡',rating:4},plateArmor:{name:'Plate harness',slot:'armor',price:980,icon:'⚙',rating:6},
 buckler:{name:'Buckler',slot:'shield',price:90,icon:'🛡',rating:1},roundShield:{name:'Round shield',slot:'shield',price:125,icon:'🛡',rating:2},kiteShield:{name:'Kite shield',slot:'shield',price:270,icon:'🛡',rating:3},
 ridingHorse:{name:'Riding horse',price:350,icon:'🐎'},quiver:{name:'Leather quiver',slot:'quiver',price:85,icon:'🏹',rating:2},rockPouch:{name:'Throwing-stone pouch',slot:'quiver',price:70,icon:'🪨',rating:2},
 arrows:{name:'Arrows · 12',stack:true,price:24,icon:'➶'},stones:{name:'Throwing stones · 6',stack:true,price:18,icon:'●'},food:{name:'Provisions · 8',stack:true,price:28,icon:'🍞'},grain:{name:'Grain',stack:true,resource:true,price:8,icon:'🌾'},timber:{name:'Timber',stack:true,resource:true,price:13,icon:'🪵'},iron:{name:'Iron',stack:true,resource:true,price:20,icon:'⛏'},tools:{name:'Tools',stack:true,resource:true,price:25,icon:'🔧'},salt:{name:'Salt',stack:true,resource:true,price:15,icon:'🧂'}
};
const TRADE_RESOURCES=['grain','timber','iron','tools','salt'];
const FORGE_MATERIALS=['iron','timber','tools'];
const WORKSHOP_ITEMS=['sword','spear','axe'];
const WORKSHOP_STAKE={gold:220,materials:{iron:2,timber:2,tools:1}};
const FORGE_GEAR_SALVAGE={
 sword:{iron:2},axe:{iron:2,timber:1},spear:{iron:1,timber:2},bow:{timber:3},
 shortsword:{iron:1},greatsword:{iron:3},pike:{iron:1,timber:3},lance:{iron:1,timber:2},
 crossbow:{iron:1,timber:2},javelin:{iron:1,timber:1},horsebow:{timber:2},
 paddedArmor:{tools:1},leatherArmor:{tools:2},mailArmor:{iron:4},plateArmor:{iron:5,tools:1},
 buckler:{iron:1},roundShield:{timber:2},kiteShield:{timber:3,iron:1}
};
const BATTLE_LOOT={
 weapon:{sword:'sword',shortsword:'shortsword',greatsword:'greatsword',axe:'axe',spear:'spear',pike:'pike',lance:'lance',bow:'bow',crossbow:'crossbow',javelin:'javelin',horsebow:'horsebow'},
 armor:{padded:'paddedArmor',leather:'leatherArmor',mail:'mailArmor',plate:'plateArmor'},
 shield:{buckler:'buckler',round:'roundShield',kite:'kiteShield'}
};
const houseNames=[
 [['Mossmantle','Lady Elowen'],['Thornmere','Lord Branoc']],
 [['Rimehall','Jarl Sigrid'],['Stormwake','Jarl Torven']],
 [['Deepdelve','Thane Brunna'],['Flintvein','Thane Hadrik']],
 [['Veyr','Queen Alisande'],['Goldbridge','Lord Mathis']],
 [['Dawnshield','Emir Samir'],['Amberhawk','Lady Nura']],
 [['Saltwake','First Speaker Mara'],['Reedwater','Captain Iven']],
 [['Valecourt','King Edric'],['Redwillow','Lady Isolde']],
 [['Aurel','Empress Livia'],['Vellan','Marshal Severin']],
 [['Saffari','Sultan Idris'],['Moonwell','Lady Zahra']],
 [['Red Banner','Khan Temar'],['Sky Rein','Lady Oruna']]
];
const HOUSES=F.flatMap(f=>{
 const settlements=S.filter(site=>site.faction===f.id);
 const capital=settlements.find(site=>site.type==='capital');
 const stronghold=settlements.find(site=>site.type==='castle')||settlements.find(site=>site.type==='town');
 return houseNames[f.id].map(([name,leader],branch)=>({
  id:f.id*2+branch,faction:f.id,name:'House '+name,leader,seatId:(branch?stronghold:capital).id
 }));
});
const seatHouse=id=>HOUSES.find(house=>house.seatId===id);
function localHouse(site){
 const [ruling,landed]=HOUSES.filter(house=>house.faction===site.faction);
 const capital=S[ruling.seatId],keep=S[landed.seatId];
 return dist(site.x,site.y,keep.x,keep.y)<dist(site.x,site.y,capital.x,capital.y)?landed:ruling;
}
function houseFavor(house){return state?.player.houseFavor?.[house.id]||0}
function installFamilies(raw){
 const seed=typeof raw?.familySeed==='string'&&raw.familySeed&&raw.familySeed.length<=128?raw.familySeed:null;
 state.familySeed=seed||(raw?'legacy-'+state.player.origin+'-'+state.player.name:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
 state.legacyHouseLeaders=!!raw&&(!seed||raw.legacyHouseLeaders===true);
 const saved=new Map((Array.isArray(raw?.familyProfiles)?raw.familyProfiles:[]).filter(p=>typeof p?.id==='string').map(p=>[p.id,p]));
 const people=CHARACTERS.create({houses:HOUSES,factions:F,seed:state.familySeed,preserveLegacyLeaders:state.legacyHouseLeaders,savedProfiles:saved}).map(person=>{
  const profile=saved.get(person.id),name=typeof profile?.name==='string'?profile.name.trim().slice(0,48):'';
  const age=Number.isInteger(profile?.age)&&(person.role==='child'?profile.age>=1&&profile.age<18:profile.age>=18&&profile.age<=100)?profile.age:person.age;
  const fixedHead=state.legacyHouseLeaders&&person.role==='head';
  return {...person,name:fixedHead?person.name:name||person.name,age,
   appearance:CHARACTERS.normalizeAppearance(profile?.appearance||person.appearance||person)};
 });
 state.people=new Map(people.map(person=>[person.id,person]));
 state.families=new Map(HOUSES.map(house=>[house.id,people.filter(person=>person.houseId===house.id)]));
}
function houseFamily(houseId){return state?.families?.get(houseId)||[]}
function houseHead(houseId){return houseFamily(houseId).find(person=>person.role==='head')}
function houseLeader(house){return house&& (houseHead(house.id)?.name||house.leader)}
function campaignHours(){return (state.day-1)*24+state.hour}
function installNobles(saved,treasuries){
 state.nobleHouses=NOBLE_HOUSES.create(W,HOUSES,state.families,treasuries,state.day,resourceProduction);
 const holdings=new Map(state.nobleHouses.houses.map(house=>[house.houseId,house.holdings]));
 state.nobles=NOBLES.create(W,HOUSES,saved,campaignHours(),{families:state.families,
  strength:id=>NOBLE_HOUSES.strength(state.nobleHouses,id),holdings:id=>holdings.get(id)});
 state.noblePeople=new Map(state.nobles.map(noble=>[noble.personId,noble]));
 state.nobleParties=new Map(state.nobles.map(noble=>[noble.party.id,noble]));
 state.nobleDependents=new Map();
 for(const person of state.people.values()){
  if(state.noblePeople.has(person.id))continue;
  const escort=state.noblePeople.get(person.parentIds[1])||state.noblePeople.get(person.parentIds[0]);
  if(escort){
   state.nobleDependents.set(person.id,escort);
   (escort.dependents??=[]).push(person);
  }
 }
 state.parties.push(...state.nobles.map(noble=>noble.party));
}
function nobleByHouse(id){return state?.noblePeople?.get(houseHead(id)?.id)}
function nobleForPerson(id){return state?.noblePeople?.get(id)||state?.nobleDependents?.get(id)}
function nobleActivity(noble){
 const present=S[noble.siteId],destination=S[noble.destinationId];
 if(present)return (present.id===noble.homeId?'At ':'Visiting ')+present.name;
 if(!destination)return 'On the road';
 const activity={return:'Returning to ',inspection:'Inspecting the road to ',supplies:'Seeking supplies at ',patrol:'Patrolling toward '};
 return (activity[noble.purpose]||'Traveling to ')+destination.name+
  (noble.cargo?' with '+noble.cargo.quantity+' '+noble.cargo.resource:'');
}
function nobleRole(person){return person.role==='partner'?'Partner · Steward':person.relationLabel||'Household member'}
function nobleStopScore(noble,site){
 if(noble.circuit.purpose==='supplies'&&site.type==='village'&&noble.holdings.includes(site.id)){
  const {quantity}=nobleSupplyOffer(noble,site);
  return 90+quantity*55;
 }
 if(!['inspection','patrol'].includes(noble.circuit.purpose))return 0;
 return state.parties.reduce((danger,party)=>party.active&&party.kind==='bandit'&&dist(site.x,site.y,party.x,party.y)<910?danger+Math.min(65,party.strength*4):danger,0);
}
function nobleSupplyOffer(noble,site){
 const resource=TRADE_RESOURCES.includes(site.specialty)?site.specialty:'grain';
 const source=ensureMarket(site),target=ensureMarket(S[noble.homeId]);
 const surplus=source.stock[resource]-Math.ceil(source.capacity[resource]*.33);
 const shortfall=Math.ceil(target.capacity[resource]*.6)-target.stock[resource];
 return {resource,quantity:Math.max(0,Math.min(8,Math.floor(surplus),shortfall))};
}
function nobleArrival(noble,site){
 const person=state.people.get(noble.personId);
 const training=person?.houseId===PILOT_HOUSE?person.profile:null;
 if(noble.circuit.purpose!=='supplies'){
  if(training&&site.id!==noble.homeId&&['patrol','inspection'].includes(noble.circuit.purpose)&&nobleStopScore(noble,site)>0)
   STATS.train(training,'scouting',8);
  return;
 }
 if(site.id===noble.homeId&&noble.cargo){
  const market=ensureMarket(site),{resource,quantity}=noble.cargo;
  const delivered=Math.min(quantity,market.capacity[resource]-market.stock[resource]);
  if(delivered>0){
   market.stock[resource]+=delivered;noble.cargo.quantity-=delivered;
   if(training)STATS.train(training,'stewardship',Math.min(16,6+delivered));
   if(!noble.cargo.quantity)noble.cargo=null;
   reportWorldEvent(site.x,site.y,partyName(noble.party)+' delivered '+delivered+' '+resource+' to '+site.name+'.');
  }
 }else if(!noble.cargo&&site.type==='village'&&noble.holdings.includes(site.id)){
  const offer=nobleSupplyOffer(noble,site);
  if(offer.quantity){ensureMarket(site).stock[offer.resource]-=offer.quantity;noble.cargo=offer}
 }
}
function nobleRoadReport({x,y}){
 const threats=state.parties.filter(p=>p.active&&p.kind==='bandit'&&dist(x,y,p.x,p.y)<1800);
 const nearest=threats.sort((a,b)=>dist(x,y,a.x,a.y)-dist(x,y,b.x,b.y))[0];
 if(!nearest)return 'My escort has seen no outlaws on these roads today.';
 const site=W.closestSettlement(nearest.x,nearest.y);
 return 'My escort saw an outlaw band of '+nearest.strength+(site?' near '+site.name:' nearby')+'.';
}
function nobleGreeting(houseId){
 return houseId%2===0?'Welcome, traveler. Tell me what news you bring from the roads.':
  'Welcome. I keep watch over these roads. Ask if you need a report.';
}
function forgeCategory(weapon){
 if(['sword','shortsword','greatsword'].includes(weapon))return 'sword';
 if(['spear','pike','lance'].includes(weapon))return 'spear';
 return weapon==='axe'?'axe':null;
}
function smithyBaseWeapon(loadout,category){
 if(category==='bow')return ['bow','horsebow'].includes(loadout.ranged)?loadout.ranged:null;
 return forgeCategory(loadout.weapon)===category?loadout.weapon:null;
}
function troopForgePreset(loadout,tier){
 const preset=loadout.weapon==='axe'?['recruit-axe','veteran-axe','heavy-axe'][tier]:
  loadout.weapon==='pike'?'pike-infantry':
  loadout.weapon==='lance'?'cavalry-lance':
  loadout.weapon==='greatsword'?'heavy-infantry':
  loadout.weapon==='spear'?(loadout.role==='horseArcher'?'horse-archer-sidearm':tier>0&&loadout.shield?'shield-spear':'recruit-spear'):
  forgeCategory(loadout.weapon)==='sword'?(loadout.role==='archer'?'archer-sidearm':['cavalry','horseArcher'].includes(loadout.role)?'cavalry-sword':
   tier===2?'veteran-sword':tier===1&&loadout.shield?'shield-infantry':'recruit-sidearm'):null;
 return preset?FORGE.getPreset(preset)?.build:null;
}
function kingdomLoadout(faction,tier,unitId){
 const key=ARMORY.designKey(faction,tier,unitId),player=state?.player;
 const design=player?.armory?.[key],loadout=ARMORY.getLoadout(faction,tier,design,unitId);
 const build=player?.forge?.troops?.[key]||(!design&&troopForgePreset(loadout,tier));
 const weapon=build&&FORGE.resolve(build,{baseWeapon:loadout.weapon});
 const rangedBase=smithyBaseWeapon(loadout,'bow');
 const preset=rangedBase==='horsebow'?'horsebow-mounted':tier===2?'veteran-warbow':'foot-warbow';
 const bowBuild=rangedBase&&(player?.forge?.rangedTroops?.[key]||(!design&&FORGE.getPreset(preset)?.build));
 const bow=bowBuild&&FORGE.resolve(bowBuild,{baseWeapon:rangedBase});
 if(weapon)applyMeleeLoadout(loadout,weapon);
 if(bow){loadout.weaponName=bow.name;loadout.rangedStats=bow.stats}
 return loadout;
}
function applyMeleeLoadout(loadout,weapon){
 loadout.stats=weapon.stats;
 if(weapon.build.version===2)loadout.meleeBuild=weapon.build;
 if(loadout.ranged)loadout.sidearmName=weapon.name;
 else loadout.weaponName=weapon.name;
 return loadout;
}
function memberWeaponBase(build,loadout){
 const base=smithyBaseWeapon(loadout,build.category);
 return build.version===2&&build.baseWeapon!==base?null:base;
}
function memberBattleLoadout(group,member,standard=kingdomLoadout(group.faction,group.tier,group.unitId)){
 if(group.designId){
  const design=DESIGNS.get(state.player.holding.designs,group.designId,member.gearRevision);
  if(design)return designLoadout(design);
 }
 const issued=member.issuedWeapon;
 const stock=issued&&stockWeaponAllowed(group,issued)?ARMORY.getLoadout(group.faction,group.tier,
  {weaponId:issued,style:'balanced',name:ITEMS[issued].name},group.unitId):null;
 const loadout={...(stock||standard)};
 for(const build of [member.meleeBuild,member.rangedBuild]){
  if(!build)continue;
  const baseWeapon=memberWeaponBase(build,loadout);
  if(!baseWeapon)continue;
  const weapon=FORGE.resolve(build,{baseWeapon});
  if(build.category==='bow'){loadout.rangedStats=weapon.stats;loadout.weaponName=weapon.name}
  else applyMeleeLoadout(loadout,weapon);
 }
 return loadout;
}
const SHOP_ITEMS=['food','sword','axe','spear','bow','paddedArmor','leatherArmor','mailArmor','plateArmor','roundShield','kiteShield','ridingHorse','quiver','rockPouch','arrows','stones',...TRADE_RESOURCES];
const ITEM_SLOT_LABELS={weapon:'Weapon',armor:'Armor',shield:'Shield',quiver:'Pouch / quiver'};
const PERKS={
 armsmaster:{name:'Armsmaster',icon:'⚔',description:'+10 hero combat skill in campaign battles.'},
 quartermaster:{name:'Quartermaster',icon:'🍞',description:'Reduce daily troop wages and food use by 15%.'},
 tactician:{name:'Tactician',icon:'🧭',description:'Troops receive battlefield orders 20% faster.'},
 trader:{name:'Silver Tongue',icon:'🪙',description:'Pay 10% less at settlement markets.'},
 fieldMedic:{name:'Field Medic',icon:'✚',description:'Rest restores 16 extra health and morale.'},
 outrider:{name:'Outrider',icon:'🏇',description:'Move 12% faster on the campaign map.'}
};
function notify(msg){const t=$('toast');t.textContent=msg;t.classList.remove('hidden');toastUntil=performance.now()+4200}
function log(message){if(!state)return;state.messages.unshift({day:state.day,text:message});state.messages.length=Math.min(12,state.messages.length)}
function showScreen(id){
 for(const s of screens)$(s).classList.toggle('hidden',s!==id);
 menuOpen=!!id;
 if(menuOpen){keys.clear();resetMapGesture()}
 if(state){
  if(menuOpen)stopWaiting();
  state.paused=menuOpen||state.pausedManual;
 }
}
function openModal(id){
 const active=screens.find(s=>!$(s).classList.contains('hidden'))||null;
 if(active===id)return;
 const existing=modalStack.lastIndexOf(id);
 if(existing>=0)modalStack.length=existing;
 else modalStack.push(active);
 showScreen(id);
}
function closeModal(){
 const previous=modalStack.length?modalStack.pop():state?'screenPause':'screenMenu';
 showScreen(previous);
}
function savedExists(){try{return !!localStorage.getItem(KEY)}catch(e){return false}}
function refreshContinue(){$('menuContinue').disabled=!savedExists()}
function rosterCount(){return state?state.player.roster.reduce((n,t)=>n+t.count,0):0}
function troopName(group){
 if(group.designId)return DESIGNS.get(state.player.holding.designs,group.designId)?.name||'Company soldier';
 return ARMORY.getBranch(group.faction,group.tier,group.unitId)?.name||F[group.faction]?.troops[clamp(group.tier,0,2)]||'Unknown soldier';
}
const TROOP_WAGES=[2,4,7],PROMOTION_TRAINING=[2,3],PROMOTION_PRICE=[45,105];
function partyGroupStatus(group){
 const wounded=group.wounded,healthy=group.count-wounded,trainingNeeded=trainingThreshold(group);
 let ready=0,closestTraining=0;
 if(trainingNeeded)for(const training of group.training.slice(0,healthy)){
  if(training>=trainingNeeded)ready++;
  else closestTraining=Math.max(closestTraining,training);
 }
 return {healthy,wounded,ready,trainingNeeded,closestTraining};
}
function addHealthyTroops(faction,tier,unitId,quantity,transfers=[]){
 const p=state.player,roster=p.roster;
 let group=roster.find(g=>!g.designId&&g.faction===faction&&g.tier===tier&&g.unitId===unitId);
 if(!group){group={faction,tier,unitId,count:0,wounded:0,training:[],members:[]};roster.push(group)}
 const healthy=group.count-group.wounded;
 const recruits=Array.from({length:quantity},(_,i)=>transfers[i]||{id:p.nextTrooperId++,service:0,dutyPractice:{}});
 group.training.splice(healthy,0,...Array(quantity).fill(0));
 group.members.splice(healthy,0,...recruits);
 group.count+=quantity;
 return group;
}
function signedAmount(n){return n>0?'+'+n:String(n)}
function specialistName(specialist){return specialist.id==='hero'?state.player.name:specialist.name}
function troopCharacter(group,slot,loadout){
 const member=group.members[slot],role=loadout?.role||'infantry';
 if(group.designId){
  const design=DESIGNS.get(state.player.holding.designs,group.designId,member.designRevision);
  if(design)return STATS.createProfile({...design.profile,role:design.role,level:design.tier+Math.floor(member.service/6)});
 }
 const level=1+group.tier*2+Math.floor(member.service/6);
 const profile=STATS.createProfile({seed:state.familySeed+'-soldier-'+member.id,role,level});
 const skill=role==='archer'||role==='horseArcher'?'archery':'melee';
 profile.skills[skill]=Math.min(STATS.MAX_SKILL,profile.skills[skill]+group.tier*5+Math.floor(member.service/2));
 if(role==='cavalry'||role==='horseArcher')profile.skills.riding+=group.tier*3;
 const affinity=STATS.hash(state.familySeed+'-duty-'+member.id);
 const specialty=DUTY_SKILLS[affinity%DUTY_SKILLS.length];
 profile.skills[specialty]+=12+(affinity%7);
 for(const key of DUTY_SKILLS){
  for(let xp=member.dutyPractice?.[key]||0;xp>0;xp-=48)STATS.train(profile,key,Math.min(xp,48));
 }
 return profile;
}
function companySpecialist(group,slot){
 const member=group.members[slot],kit=memberBattleLoadout(group,member);
 return {id:member.id,name:'Soldier '+member.id,member,wounded:slot>=group.count-group.wounded,
  profile:troopCharacter(group,slot,kit)};
}
function availableSpecialists(){
 return state.player.roster.flatMap(group=>group.members.map((_,slot)=>companySpecialist(group,slot)));
}
function specialistFor(role){
 const p=state.player,id=p.specialistAssignments[role];
 const group=typeof id==='number'&&p.roster.find(group=>group.members.some(member=>member.id===id));
 const member=group?companySpecialist(group,group.members.findIndex(member=>member.id===id)):null;
 return SPECIALISTS.resolve(role,p.specialistAssignments,p.profile,member?[member]:[]);
}
function practiceDuty(role,amount,specialist=specialistFor(role)){
 const p=state.player,skill=SPECIALISTS.ROLES[role].skill;
 if(specialist.id==='hero')return practiceHero(skill,amount,true);
 if(p.specialistPracticeDay[skill]===state.day)return 0;
 const member=p.roster.flatMap(group=>group.members).find(member=>member.id===specialist.id);
 if(!member)return 0;
 p.specialistPracticeDay[skill]=state.day;
 member.dutyPractice[skill]=Math.min(480,(member.dutyPractice[skill]||0)+amount);
 return amount;
}
function replaceSpecialist(role,id){
 const p=state.player;
 const choices=availableSpecialists();
 const next=SPECIALISTS.assign(p.specialistAssignments,role,id,choices);
 if(!next){notify('Choose a soldier in your company.');return}
 const previous=p.specialistAssignments;
 p.specialistAssignments=next;
 if(!saveGame(true)){p.specialistAssignments=previous;notify('Could not save your company assignment.');return}
 showParty();
 $('partyModalContent').querySelector('[data-company-specialist="'+role+'"]')?.focus();
}
function standingLabel(value){return value>=60?'Trusted':value>=25?'Respected':value<=-60?'Outlawed':value<=-25?'Unwelcome':'Neutral'}
function recruitmentTerms(site){
 const p=state.player,standing=Number(p.reputation[site.faction])||0,used=p.recruitment[site.id];
 const stock=Math.max(0,(standing>=40?6:4)-(used?.day===state.day?used.count:0));
 const access=standing>-60,available=Math.max(0,Math.min(stock,MAXPARTY-rosterCount()));
 const unit=Math.max(1,Math.round(45*clamp(1-standing*.004-.10*heroEffect('persuasion'),.72,1.4)));
 return {count:available,available,max:access?Math.min(available,Math.floor(p.gold/unit)):0,unit,access,dailyWage:TROOP_WAGES[0]};
}
function retainerOffer(site,house=seatHouse(site.id)){
 if(!house)return null;
 const noble=nobleByHouse(house.id);
 const cost=95,count=Math.min(2,MAXPARTY-rosterCount());
 const reason=site.id!==house.seatId?'Retainers at '+S[house.seatId].name:
  noble&&noble.siteId!==site.id?houseLeader(house)+' is away':
  houseFavor(house)<16?'Requires 16 house favor':
  !recruitmentTerms(site).access?'Recruitment denied':
  state.player.retainerDays[house.id]===state.day?'Available again tomorrow':
  count===0?'Company full':state.player.gold<count*cost?'Not enough denars':'';
 const unitId=site.faction===6?'val-retainer':undefined;
 return {house,count,cost,reason,unitId,name:troopName({faction:site.faction,tier:1,unitId})};
}
function recruitRetainers(site,house){
 const offer=retainerOffer(site,house);
 if(!offer||offer.reason){notify(offer?.reason||'Retainers recruit at a house seat.');return false}
 const player=state.player;
 addHealthyTroops(site.faction,1,offer.unitId,offer.count);
 player.gold-=offer.count*offer.cost;
 player.retainerDays[offer.house.id]=state.day;
 log(offer.house.name+' supplied '+offer.count+' trained retainers.');
 notify(offer.count+' trained retainers joined.');
 return true;
}
function changeStanding(faction,amount){
 if(!Number.isInteger(faction)||faction<0||faction>=F.length)return;
 const rep=state.player.reputation;rep[faction]=clamp((Number(rep[faction])||0)+amount,-100,100);
}
function reportWorldEvent(x,y,message){
 if(dist(state.player.x,state.player.y,x,y)>2100)return;
 log(message);notify(message);
}
function restoreSettlementState(saved){for(let i=0;i<S.length;i++){const base=BASE_SETTLEMENTS[i],item=Array.isArray(saved)?saved[i]:null;S[i].prosperity=clamp(Number.isFinite(item?.prosperity)?item.prosperity:base.prosperity,0,100);S[i].garrison=Math.max(0,Math.round(Number.isFinite(item?.garrison)?item.garrison:base.garrison))}}
function preparePlayer(p,fresh=false){
 p.age=clamp(Math.round(Number(p.age)||26),18,75);
 p.appearance=CHARACTERS.normalizeAppearance(p.appearance);
 p.hp=Number.isFinite(p.hp)?clamp(Math.round(p.hp),5,100):100;
 p.profile=STATS.createProfile({role:'hero',background:fresh?p.background:null,level:p.level,
  attributes:p.stats||p.profile?.attributes,skills:p.profile?.skills,skillXp:p.profile?.skillXp,
  temperament:p.profile?.temperament});
 p.stats=p.profile.attributes;
 p.specializations=SPECIALIZATIONS.normalize(p.specializations);
 p.bowMarketPurchases=Object.fromEntries(S.flatMap(site=>Number.isSafeInteger(p.bowMarketPurchases?.[site.id])?
  [[site.id,p.bowMarketPurchases[site.id]]]:[]));
 p.specialistAssignments=SPECIALISTS.normalize(p.specialistAssignments);
 p.specialistPracticeDay=Object.fromEntries(DUTY_SKILLS.filter(key=>Number.isSafeInteger(p.specialistPracticeDay?.[key]))
  .map(key=>[key,p.specialistPracticeDay[key]]));
 p.statPracticeDay=Object.fromEntries(Object.keys(STATS.SKILLS).filter(skill=>
  Number.isSafeInteger(p.statPracticeDay?.[skill])).map(skill=>[skill,p.statPracticeDay[skill]]));
 p.statPoints=Math.max(0,Number(p.statPoints)||0);
 p.perkPoints=Math.max(0,Number(p.perkPoints)||0);p.perks=Array.isArray(p.perks)?p.perks.filter(id=>PERKS[id]):[];
 p.perkPoints=Math.max(p.perkPoints,Math.floor((Number(p.level)||1)/3)-p.perks.length);
 p.morale=clamp(Number.isFinite(Number(p.morale))?Number(p.morale):65,0,100);p.reputation=Array.isArray(p.reputation)?Array.from({length:F.length},(_,i)=>clamp(Number(p.reputation[i])||0,-100,100)):Array(F.length).fill(0);
 p.activeContracts=Array.isArray(p.activeContracts)?p.activeContracts:[];
 p.armory=ARMORY.normalizeDesigns(p.armory);
 p.holding=normalizeHolding(p.holding);
 const validGroup=g=>g&&Number.isInteger(g.faction)&&F[g.faction]&&Number.isInteger(g.tier)&&g.tier>=0&&g.tier<=2&&Number.isFinite(g.count)&&g.count>=1;
 p.roster=p.roster.filter(validGroup);
 p.holding.garrison=p.holding.garrison.filter(validGroup);
 const rosters=p.roster.concat(p.holding.garrison);
 const usedIds=new Set(),savedIds=rosters.flatMap(g=>Array.isArray(g.members)?g.members.slice(0,MAXPARTY)
  .map(member=>member?.id).filter(id=>Number.isSafeInteger(id)&&id>=1&&id<=1e9):[]);
 p.nextTrooperId=Math.max(1,...savedIds.map(id=>id+1),Number.isSafeInteger(p.nextTrooperId)&&p.nextTrooperId<=1e9?p.nextTrooperId:1);
 for(const g of rosters){
  g.count=Math.min(MAXPARTY,Math.floor(g.count));
  g.wounded=clamp(Math.floor(Number(g.wounded)||0),0,g.count);
  if(!ARMORY.getBranch(g.faction,g.tier,g.unitId))delete g.unitId;
  const design=typeof g.designId==='string'&&DESIGNS.get(p.holding.designs,g.designId);
  if(!design)delete g.designId;
  // Stable slot order: fit troops first, wounded troops after them.
  const training=Array.isArray(g.training)?g.training:[];
  g.training=Array.from({length:g.count},(_,slot)=>clamp(Math.floor(Number(training[slot])||0),0,trainingThreshold(g)));
  const members=Array.isArray(g.members)?g.members:[];
  g.members=Array.from({length:g.count},(_,slot)=>{
   const saved=members[slot],valid=Number.isSafeInteger(saved?.id)&&saved.id>=1&&saved.id<=1e9&&!usedIds.has(saved.id);
   const id=valid?saved.id:p.nextTrooperId++;
   usedIds.add(id);
   const dutyPractice=Object.fromEntries(DUTY_SKILLS.flatMap(skill=>{
    const amount=saved?.dutyPractice?.[skill];
    return Number.isFinite(amount)&&amount>0?[[skill,clamp(Math.floor(amount),0,480)]]:[];
   }));
   const meleeBuild=FORGE.normalizeBuild(saved?.meleeBuild),rangedBuild=FORGE.normalizeBuild(saved?.rangedBuild);
   const designRevision=design&&(Number.isInteger(saved?.designRevision)&&DESIGNS.get(p.holding.designs,design.id,saved.designRevision)?saved.designRevision:design.revision);
   const gearRevision=design&&(Number.isInteger(saved?.gearRevision)&&DESIGNS.get(p.holding.designs,design.id,saved.gearRevision)?saved.gearRevision:designRevision);
   return {id,service:clamp(Number.isFinite(saved?.service)?Math.floor(saved.service):g.training[slot],0,36),dutyPractice,
    ...(design?{designRevision,gearRevision}:{}),
    ...(meleeBuild&&meleeBuild.category!=='bow'?{meleeBuild}:{}),...(rangedBuild?.category==='bow'?{rangedBuild}:{}),
    ...(stockWeaponAllowed(g,saved?.issuedWeapon)?{issuedWeapon:saved.issuedWeapon}:{})};
  });
 }
 p.recruitment=Object.fromEntries(S.flatMap(site=>{
  const offer=p.recruitment?.[site.id];
  return Number.isInteger(offer?.day)&&Number.isInteger(offer?.count)?[[site.id,{day:offer.day,count:clamp(offer.count,0,6)}]]:[];
 }));
 p.houseFavor=Object.fromEntries(HOUSES.map(h=>[h.id,clamp(Math.floor(Number(p.houseFavor?.[h.id])||0),0,100)]));
 p.retainerDays=Object.fromEntries(HOUSES.filter(h=>Number.isInteger(p.retainerDays?.[h.id])).map(h=>[h.id,p.retainerDays[h.id]]));
 p.prisoners=PRISONERS.normalize(p.prisoners);
 p.inventory={arrows:24,stones:0,food:0,grain:0,timber:0,iron:0,tools:0,salt:0,...(p.inventory||{})};
 p.equipment={weapon:'sword',armor:'paddedArmor',shield:'roundShield',quiver:'quiver',...(p.equipment||{})};
 p.forge=normalizeCampaignForge(p.forge);
 if(!p.forge.equipped&&!p.equipment.weapon)p.equipment.weapon='sword';
 for(const id of Object.keys(ITEMS))if(ITEMS[id].slot&&p.equipment[ITEMS[id].slot]===id)p.inventory[id]=Math.max(0,Number(p.inventory[id])||0);
 return p;
}
function practiceHero(skill,amount,daily=false){
 const p=state.player;
 if(daily&&p.statPracticeDay[skill]===state.day)return 0;
 if(daily)p.statPracticeDay[skill]=state.day;
 return STATS.train(p.profile,skill,amount);
}
function heroEffect(key){return STATS.effect(state?.player?.profile,key)}
function grantItem(id,count=1){const inv=state.player.inventory;inv[id]=(Number(inv[id])||0)+count}
function grantXP(amount){
 const p=state.player;p.xp=(Number(p.xp)||0)+amount;let levels=0;
 while(p.xp>=p.level*125){p.xp-=p.level*125;p.level++;p.hp=100;p.statPoints=(p.statPoints||0)+1;if(p.level%3===0)p.perkPoints=(p.perkPoints||0)+1;levels++}
 p.profile.level=p.level;
 if(levels)notify('Level up! Level '+p.level+' · '+levels+' stat point'+(levels===1?'':'s')+(p.perkPoints?' · perk point ready':'')+'.');
}
function troopPower(){return state.player.roster.reduce((n,g)=>n+g.count*(1+g.tier*.95),0)+state.player.level*1.8}
function saveGame(silent){
 if(!state)return false;
 try{
  const data={version:VERSION,player:state.player,day:state.day,hour:state.hour,
   parties:state.parties.filter(p=>p.kind!=='noble').map(p=>({id:p.id,x:p.x,y:p.y,tx:p.tx,ty:p.ty,strength:p.strength,active:p.active,kind:p.kind,faction:p.faction,targetPartyId:p.targetPartyId??null,cargo:p.cargo??null,tradeTargetId:p.tradeTargetId??null,
    banditType:p.banditType,plunder:p.plunder,villageTargetId:p.villageTargetId})),
   nobles:NOBLES.snapshot(state.nobles),nobleHouses:NOBLE_HOUSES.snapshot(state.nobleHouses),
   familySeed:state.familySeed,familyVersion:CHARACTERS.GENERATOR_VERSION,legacyHouseLeaders:state.legacyHouseLeaders,
   familyProfiles:[...state.families.values()].flat().map(({id,name,age,appearance,profile})=>({id,name,age,appearance,profile})),
   banditChief:state.banditChief,
   options:state.options,speed:1,zoom:camera.zoom,visitedLandmarks:state.visitedLandmarks||[],pendingBattleId:state.pendingBattleId||null,lastEncounter:state.lastEncounter,
   marketStocks:state.marketStocks||{},workshops:state.workshops,corridor:state.corridor,hideouts:state.hideouts,villageRaidDays:state.villageRaidDays,
   escortPartyId:state.escortPartyId,interruptedFollowId:state.interruptedFollowId,completedContracts:state.completedContracts||[],diplomacy:state.diplomacy,settlementProjects:state.settlementProjects||{},settlementState:S.map(site=>({prosperity:site.prosperity,garrison:site.garrison}))};
  const serialized=JSON.stringify(data),previous=localStorage.getItem(KEY);
  if(previous&&previous!==serialized){try{const older=localStorage.getItem(KEY+'-backup-1');if(older)localStorage.setItem(KEY+'-backup-2',older);localStorage.setItem(KEY+'-backup-1',previous)}catch(e){}}
  localStorage.setItem(KEY,serialized);
  if(!silent)notify('Campaign saved on this device.');
  return true;
 }catch(e){if(!silent)notify('Could not save. Allow local browser storage.');return false}
}
function resetView(){camera.x=state.player.x;camera.y=state.player.y;camera.zoom=clamp(camera.zoom,.12,1.9);focus=true;inspectorDirty=true}
function generateParties(){
 const parties=[];
 for(let i=27;i<68;i++){
  const kind=i<48?'patrol':'caravan';
  const fid=(i*7+3)%10,capital=F[fid].capital;
  let x=capital[0]+(W.hash(i,82)-.5)*1300,y=capital[1]+(W.hash(i,91)-.5)*1300;
  const near=W.nearestWalk(clamp(Math.floor(x/W.TILE),0,W.COLS-1),clamp(Math.floor(y/W.TILE),0,W.ROWS-1));
  if(near){x=near.x*W.TILE+28;y=near.y*W.TILE+28}
  parties.push({id:i,kind,faction:fid,x,y,tx:x,ty:y,strength:kind==='patrol'?22+(i*3)%25:9+(i*5)%16,active:true,path:[],pathIndex:0,cargo:null,tradeTargetId:null});
 }
 return parties;
}
function startCampaign(){
 resetHoldingEditor();
 modalStack=[];restoreSettlementState();
 const name=($('newName').value||'Wanderer').trim().slice(0,28)||'Wanderer';
 const origin=clamp(Number($('originSelect').value)||0,0,9);
 const background=$('backgroundSelect').value;
 const age=Number($('newAge').value),appearance=CHAR_UI?.readAppearance();
 const cap=F[origin].capital;
 // Spawn near each faction's gates and within immediate recruiting range.
 const start={x:cap[0]+45,y:cap[1]+45};
 const {x,y}=W.stablePosition(start.x,start.y)||start;
 const money=background==='merchant'?1250:background==='soldier'?650:900;
 const firstTroops=background==='soldier'?
  [{faction:origin,tier:0,count:5},{faction:origin,tier:1,count:3}]:
  [{faction:origin,tier:0,count:8}];
 state={version:VERSION,player:{name,origin,background,age,appearance,x,y,gold:money,food:background==='merchant'?28:22,hp:100,
   level:1,xp:0,renown:0,roster:firstTroops,quest:{id:0,progress:0,goal:3,done:false}},
   day:1,hour:8,waiting:false,waitSpeed:1,paused:false,pausedManual:false,path:[],pathIndex:0,targetSettlement:null,targetLandmark:null,
   corridor:CORRIDORS.normalize(null,1),hideouts:null,villageRaidDays:{},escortPartyId:null,
   followPartyId:null,followRouteTarget:null,followRepath:0,interruptedFollowId:null,visitedLandmarks:[],pendingBattleId:null,
   parties:[],options:{...settingsDefault},messages:[],unseen:[],lastEncounter:-100,marketStocks:{},workshops:{},completedContracts:[],diplomacy:createDiplomacy(),settlementProjects:{}};
  state.player=preparePlayer(state.player,true);
  state.parties=generateParties();installFamilies();installNobles();initializeMarkets();installHideouts();syncHideouts(true);
  launchCorridor('patrol');launchCorridor('shipment');
  selected={type:'settlement',id:S.find(site=>site.faction===origin&&site.type==='capital').id};
 camera.zoom=.47;resetView();$('game').classList.remove('hidden');showScreen(null);resize();
 log('Your story begins beneath the banners of '+F[origin].name+'.');
 log('Your first task: recruit three volunteers from a settlement.');
 refreshUI();saveGame(true);notify('Welcome to the continent of Asterra. Click anywhere to travel.');
}
function loadGame(){
 modalStack=[];
 resetHoldingEditor();
 try{
  const raw=JSON.parse(localStorage.getItem(KEY));if(!raw||raw.version!==VERSION||!raw.player)throw Error('Wrong save version');
   const p=raw.player;if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.gold)||!Array.isArray(p.roster))throw Error('Corrupt data');preparePlayer(p);
  p.x=clamp(p.x,0,W.WIDTH);p.y=clamp(p.y,0,W.HEIGHT);
  const accessible=W.stablePosition(p.x,p.y);
  if(accessible)Object.assign(p,accessible);
  state={version:VERSION,player:p,day:raw.day||1,hour:Number.isFinite(raw.hour)?raw.hour:8,waiting:false,waitSpeed:1,
   paused:false,pausedManual:false,path:[],pathIndex:0,targetSettlement:null,targetLandmark:null,
   corridor:CORRIDORS.normalize(raw.corridor,raw.day||1),hideouts:null,villageRaidDays:raw.villageRaidDays||{},escortPartyId:null,
   followPartyId:null,followRouteTarget:null,followRepath:0,
   interruptedFollowId:Number.isSafeInteger(raw.interruptedFollowId)?raw.interruptedFollowId:null,visitedLandmarks:Array.isArray(raw.visitedLandmarks)?raw.visitedLandmarks:[],pendingBattleId:raw.pendingBattleId||null,
   parties:[],options:{...settingsDefault,...raw.options},
   messages:[],lastEncounter:Number.isFinite(raw.lastEncounter)?raw.lastEncounter:-100,marketStocks:raw.marketStocks&&typeof raw.marketStocks==='object'?raw.marketStocks:{},workshops:WORKSHOPS.normalize(raw.workshops,S,raw.day||1),completedContracts:Array.isArray(raw.completedContracts)?raw.completedContracts:[],diplomacy:normalizeDiplomacy(raw.diplomacy,raw.day||1),settlementProjects:raw.settlementProjects&&typeof raw.settlementProjects==='object'?raw.settlementProjects:{}};
  restoreSettlementState(raw.settlementState);state.parties=generateParties();initializeMarkets();
  if(Array.isArray(raw.parties))for(const saved of raw.parties){let a=state.parties.find(v=>v.id===saved.id);
    if(!a&&Number.isSafeInteger(saved.id)&&(saved.id>=68||saved.kind==='bandit'&&saved.id>=0&&saved.id<27)&&
     ['bandit','patrol','caravan'].includes(saved.kind)&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)&&
     (saved.kind==='bandit'?saved.faction===-1:Number.isInteger(saved.faction)&&saved.faction>=0&&saved.faction<F.length)&&
     Number.isFinite(saved.strength)&&typeof saved.active==='boolean'){
     a={id:saved.id,kind:saved.kind,faction:saved.faction,strength:saved.strength,active:saved.active,x:saved.x,y:saved.y,tx:saved.x,ty:saved.y,path:[],pathIndex:0};state.parties.push(a);
    }
    if(a&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)){
     Object.assign(a,saved);a.path=[];a.pathIndex=0;
     if(a.kind==='caravan'&&a.cargo){
      const cargo=a.cargo;
      if(!S[a.tradeTargetId]||!S[cargo.from]||!['food',...TRADE_RESOURCES].includes(cargo.resource)||
         !Number.isInteger(cargo.quantity)||cargo.quantity<1)a.cargo=null;
     }
     const accessible=W.stablePosition(a.x,a.y);
     if(accessible)Object.assign(a,accessible);
    }}
  if(state.parties.some(p=>p.id===raw.escortPartyId&&p.active&&CORRIDORS.mission(state.corridor,p.id)?.kind==='shipment')){
   state.escortPartyId=raw.escortPartyId;state.followPartyId=raw.escortPartyId;
  }
  installFamilies(raw);
  installNobles(raw.nobles,raw.nobleHouses);
  installHideouts(raw);syncHideouts(true);
  if(!raw.corridor){launchCorridor('patrol');launchCorridor('shipment')}
  camera.zoom=clamp(raw.zoom||.47,.12,1.9);resetView();$('game').classList.remove('hidden');showScreen(null);resize();
  selected={type:'land'};log('Campaign resumed. Your journey continues.');refreshUI();
  if(!consumeBattleResult()){
   if(closeUnavailableBounties()){refreshUI();saveGame(true)}
   else notify('Campaign loaded.');
  }
  return true;
 }catch(e){notify('Could not load this campaign save.');return false}
}
function showMenu(){
 modalStack=[];
 if(state)saveGame(true);
 $('game').classList.add('hidden');showScreen('screenMenu');refreshContinue();selected=null;keys.clear();
}
function selectNew(){
 modalStack=[];
 $('newName').value='Wanderer';$('originSelect').value='6';$('backgroundSelect').value='wanderer';$('newAge').value='26';
 CHAR_UI?.showAppearance(CHARACTERS.normalizeAppearance());
 showScreen('screenCreate');
}
function resize(){
 const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
 view.w=Math.max(1,rect.width);view.h=Math.max(1,rect.height);
 canvas.width=Math.ceil(view.w*dpr);canvas.height=Math.ceil(view.h*dpr);
 ctx.setTransform(dpr,0,0,dpr,0,0);
 const mr=mini.getBoundingClientRect();
 mini.width=Math.ceil(Math.max(1,mr.width)*dpr);mini.height=Math.ceil(Math.max(1,mr.height)*dpr);
 mctx.setTransform(dpr,0,0,dpr,0,0);lastMini=0;
}
function toWorld(x,y){return{x:camera.x+(x-view.w/2)/camera.zoom,y:camera.y+(y-view.h/2)/camera.zoom}}
function toScreen(x,y){return{x:(x-camera.x)*camera.zoom+view.w/2,y:(y-camera.y)*camera.zoom+view.h/2}}
function zoomAt(mult,sx=view.w/2,sy=view.h/2){
 const before=toWorld(sx,sy);camera.zoom=clamp(camera.zoom*mult,.115,1.9);
 camera.x=before.x-(sx-view.w/2)/camera.zoom;camera.y=before.y-(sy-view.h/2)/camera.zoom;
 camera.x=clamp(camera.x,0,W.WIDTH);camera.y=clamp(camera.y,0,W.HEIGHT);focus=false;lastMini=0;
}
function travelTo(x,y,targetId,landmarkId=null){
 if(!state||menuOpen)return;
 if(targetId!=null&&withinReach(state.player,{x,y},TOWN_ENTRY_RANGE)){arriveSettlement(targetId);return}
 if(landmarkId!=null&&withinReach(state.player,{x,y},LANDMARK_RANGE)){arriveLandmark(landmarkId);return}
 if(targetId==null&&landmarkId==null&&!W.isPassable(x,y)){
  const barrier=W.obstacleAt(x,y);
  notify(barrier==='river'?'Cross the river at a bridge or ford.':barrier==='ridge'?'Take a road through a mountain pass.':'The water blocks travel here.');
  return;
 }
 const current=state.path[state.path.length-1];
 if(current&&state.pathIndex<state.path.length&&state.followPartyId===null&&
    state.targetSettlement===(targetId??null)&&state.targetLandmark===landmarkId&&
    dist(current.x,current.y,x,y)<3)return;
 const route=W.findTravelPath(state.player.x,state.player.y,x,y);
 if(!route.length){notify('No traversable route found.');return}
 stopWaiting();
 state.path=route;state.pathIndex=0;state.targetSettlement=targetId==null?null:targetId;
 state.followPartyId=null;state.escortPartyId=null;state.targetLandmark=landmarkId;
 focus=state.options.follow;
 if(state.pausedManual)notify('Route set. Resume time to travel.');
 else if(targetId!=null)notify('Traveling to '+S[targetId].name+' · '+PLACE_ROLES.get(placeRoles,targetId).title);
 else if(landmarkId!=null)notify('Traveling to '+(landmarkAt(landmarkId)?.name||'the selected landmark')+'.');
 else{
  let length=0,from=state.player;
  for(const point of route){length+=dist(from.x,from.y,point.x,point.y);from=point}
  notify('Travel route set · '+(length/1000).toFixed(1)+' leagues approximately.');
 }
 refreshUI();
}
function partyName(p){
 if(!p)return'Unknown travelers';
 if(p.kind==='noble')return state?.people?.get(p.personId)?.name||houseLeader(HOUSES[p.houseId])||'Noble escort';
 const mission=state&&CORRIDORS.mission(state.corridor,p.id);
 if(mission)return mission.kind==='patrol'?'Valecrown road patrol':'Duskford grain convoy';
 if(p.kind==='bandit')return banditProfile(p).name;
 return (F[p.faction]?.name||'Wandering')+' '+(p.kind==='patrol'?'Patrol':'Caravan');
}
function partyMapLabel(p){
 const mission=CORRIDORS.mission(state.corridor,p.id);
 if(mission)return mission.kind==='patrol'?'Valecrown patrol · '+p.strength:'Grain convoy · '+mission.quantity;
 return p.kind==='noble'?partyName(p)+' · '+p.strength:
  (p.kind==='bandit'?banditProfile(p).mapLabel+' · ':p.kind==='patrol'?'Patrol ':'Caravan ')+p.strength;
}
function followParty(id,escort=false){
 if(!state||menuOpen)return;
 const party=state.parties.find(p=>p.id===id&&p.active);
 if(!party&&!state.nobleParties.has(id)){notify('That party is no longer on the roads.');return}
 if(state.followPartyId===id&&state.escortPartyId===(escort?id:null))return;
 stopWaiting();
 state.followPartyId=id;state.escortPartyId=escort?id:null;
 state.followRouteTarget=null;state.followRepath=0;state.targetSettlement=null;state.targetLandmark=null;state.path=[];state.pathIndex=0;
 selected={type:'party',id};focus=true;inspectorDirty=true;
 updateFollow(0);
 if(state.followPartyId===id&&state.followRouteTarget!==false)notify(state.pausedManual?'Resume time to follow '+partyName(party)+'.':(escort?'Escorting ':'Following ')+partyName(party)+'.');
 refreshUI();
}
function updateFollow(dt){
 if(!state||state.followPartyId==null)return;
 const party=state.parties.find(p=>p.id===state.followPartyId&&p.active);
 if(!party){
  const noble=state.nobleParties.get(state.followPartyId);
  const site=noble&&S[noble.siteId];
  state.followPartyId=null;state.escortPartyId=null;state.path=[];state.pathIndex=0;
  if(site){
   selected={type:'settlement',id:site.id};inspectorDirty=true;
   travelTo(site.x,site.y,site.id);
  }else notify('You lost the party you were following.');
  return;
 }
 if(meetFollowedParty(party))return;
 const player=state.player,previous=state.followRouteTarget;
 const destination={x:party.x,y:party.y};
 const direct=dist(player.x,player.y,party.x,party.y)<=W.TILE*5&&
  Number.isFinite(W.travelSegmentCost(player.x,player.y,party.x,party.y));
 if(direct){
  // Steering to the live position avoids circling the center of the target's tile.
  const closeEscort=state.escortPartyId===party.id&&withinReach(player,party,ESCORT_GAP);
  state.path=closeEscort?[]:[destination];
  state.pathIndex=0;state.followRouteTarget=null;state.followRepath=0;
  return;
 }
 state.followRepath=Math.max(0,state.followRepath-dt);
 if(state.followRepath>0)return;
 const moving=state.pathIndex<state.path.length;
 if(moving&&previous&&dist(previous.x,previous.y,party.x,party.y)<W.TILE*1.5)return;
 const route=W.findTravelPath(player.x,player.y,party.x,party.y);
 state.followRepath=route.length?.65:1.25;
 if(route.length){
  state.pathIndex=0;
  state.path=route;state.followRouteTarget=destination;
 }else if(!moving&&previous!==false){
  state.followRouteTarget=false;
  notify('No route to '+partyName(party)+' right now.');
 }
}
function meetFollowedParty(party){
 if(menuOpen||!party?.active||state.followPartyId!==party.id||state.escortPartyId===party.id||
  !withinReach(state.player,party,PARTY_ENCOUNTER_RANGE))return false;
 openEncounter(party);
 return true;
}
function walkPlayer(dx,dy,dt){
 const p=state.player,mag=Math.hypot(dx,dy);if(mag<.0001)return false;
 const spd=147*W.walkingSpeed(p.x,p.y)*dt*(p.perks.includes('outrider')?1.12:1);
 const x=clamp(p.x+dx/mag*spd,15,W.WIDTH-15),y=clamp(p.y+dy/mag*spd,15,W.HEIGHT-15);
 if(!W.isPassable(x,y))return false;
 const d=dist(p.x,p.y,x,y);p.x=x;p.y=y;advanceTime(d);
 return true;
}
function advanceTime(distance){
 advanceCampaignHours(distance/230);
}
function advanceCampaignHours(hours){
 state.hour+=hours;
 while(state.hour>=24){state.hour-=24;advanceDay();if(state.player.hp<100)state.player.hp=Math.min(100,state.player.hp+3)}
}
function createDiplomacy(){
 const relations=Array.from({length:F.length},()=>Array(F.length).fill(0));
 const tension=Array.from({length:F.length},()=>Array(F.length).fill(0));
 for(let a=0;a<F.length;a++)for(let b=a+1;b<F.length;b++){
  const value=22+Math.floor(W.hash(a+11,b+37)*19);
  relations[a][b]=relations[b][a]=value;
 }
 return {relations,tension,wars:[],alliances:[],history:[],truceUntil:{},lastIncidentByPair:{},nextIncidentDay:8};
}
function normalizeDiplomacy(raw,day){
 const base=createDiplomacy();
 if(!raw||!Array.isArray(raw.relations))return base;
 for(let a=0;a<F.length;a++)for(let b=a+1;b<F.length;b++){
  const value=Number(raw.relations[a]?.[b]),heat=Number(raw.tension?.[a]?.[b]);
  if(Number.isFinite(value))base.relations[a][b]=base.relations[b][a]=clamp(value,-100,100);
  if(Number.isFinite(heat))base.tension[a][b]=base.tension[b][a]=clamp(heat,0,100);
 }
 const validPairs=list=>(Array.isArray(list)?list:[]).filter(x=>x&&Number.isInteger(x.a)&&Number.isInteger(x.b)&&x.a>=0&&x.b>=0&&x.a<F.length&&x.b<F.length&&x.a!==x.b).map(x=>({...x,a:Math.min(x.a,x.b),b:Math.max(x.a,x.b)}));
 base.wars=validPairs(raw.wars).map(w=>({...w,startDay:clamp(Number.isFinite(w.startDay)?w.startDay:day,1,day),score:Number.isFinite(w.score)?w.score:0}));base.alliances=validPairs(raw.alliances);
 base.history=Array.isArray(raw.history)?raw.history.filter(x=>x&&Number.isFinite(x.day)&&typeof x.text==='string').slice(0,12):[];
 base.truceUntil=raw.truceUntil&&typeof raw.truceUntil==='object'?raw.truceUntil:{};
 base.lastIncidentByPair=raw.lastIncidentByPair&&typeof raw.lastIncidentByPair==='object'?raw.lastIncidentByPair:{};
 base.nextIncidentDay=Number.isFinite(raw.nextIncidentDay)?Math.max(8,raw.nextIncidentDay):base.nextIncidentDay;
 return base;
}function pairHas(list,a,b){const lo=Math.min(a,b),hi=Math.max(a,b);return list.some(x=>x.a===lo&&x.b===hi)}
function factionsAtWar(a,b){return !!state&&a!==b&&pairHas(state.diplomacy.wars,a,b)}
function factionsAllied(a,b){return !!state&&a!==b&&pairHas(state.diplomacy.alliances,a,b)}
function factionRelation(a,b){return a===b?100:state?.diplomacy?.relations?.[a]?.[b]??0}
function factionTension(a,b){return a===b?0:state?.diplomacy?.tension?.[a]?.[b]??0}
function setFactionTension(a,b,value){if(a===b)return;state.diplomacy.tension[a][b]=state.diplomacy.tension[b][a]=clamp(value,0,100)}
function setFactionRelation(a,b,value){if(a===b)return;state.diplomacy.relations[a][b]=state.diplomacy.relations[b][a]=clamp(value,-100,100)}
function recordDiplomacy(text){
 const d=state.diplomacy;d.history.unshift({day:state.day,text});d.history=d.history.slice(0,12);log('Day '+state.day+': '+text);
 if(state.day%3===0)notify(text);
}
function factionAverageStock(faction,resource){
 const sites=S.filter(site=>site.faction===faction);
 return sites.reduce((total,site)=>total+(state.marketStocks[site.id]?.stock?.[resource]||0),0)/Math.max(1,sites.length);
}
function declareWar(a,b){
 const d=state.diplomacy,activeFor=id=>d.wars.filter(w=>w.a===id||w.b===id).length;
 if(factionsAtWar(a,b)||factionsAllied(a,b)||(d.truceUntil[pairKey(a,b)]||0)>state.day||activeFor(a)>=2||activeFor(b)>=2||d.wars.length>=MAX_ACTIVE_WORLD_WARS)return;
 d.wars.push({a:Math.min(a,b),b:Math.max(a,b),attacker:a,defender:b,startDay:state.day,score:0});
 setFactionRelation(a,b,-40);
 recordDiplomacy(F[a].name+' and '+F[b].name+' have declared war.');
 const allies=d.alliances.filter(pact=>pact.a===b||pact.b===b).map(pact=>pact.a===b?pact.b:pact.a);
 const ally=allies.find(id=>id!==a&&!factionsAtWar(id,a)&&!factionsAllied(id,a)&&
  (d.truceUntil[pairKey(id,a)]||0)<=state.day&&factionRelation(id,a)<38&&activeFor(id)<2);
 if(ally!==undefined&&d.wars.length<MAX_ACTIVE_WORLD_WARS&&activeFor(a)<2){
  d.wars.push({a:Math.min(ally,a),b:Math.max(ally,a),attacker:a,defender:ally,startDay:state.day,score:0,defensive:true});
  setFactionRelation(ally,a,-32);
  recordDiplomacy(F[ally].name+' honored its defensive pact and joined the war.');
 }
}
function pairKey(a,b){return Math.min(a,b)+':'+Math.max(a,b)}
const crossBorderRoads=new Set(W.roadLinks.map(([a,b])=>pairKey(S[a].faction,S[b].faction)));
function chooseDiplomaticIncident(d){
 let best=null,bestScore=-Infinity;
 for(let a=0;a<F.length;a++)for(let b=a+1;b<F.length;b++){
  const key=pairKey(a,b),last=Number(d.lastIncidentByPair[key])||0;
  if(pairHas(d.wars,a,b)||pairHas(d.alliances,a,b)||last>state.day-6||(d.truceUntil[key]||0)>state.day)continue;
  const sharedRoad=crossBorderRoads.has(key),heat=factionTension(a,b);
  const affinity=W.hash(a+61,b+271);
  const score=W.hash(state.day+21*a,41*b+713)+(sharedRoad?.7:0)+heat*.016+
   (affinity>.68?(factionRelation(a,b)-25)*.023:0);
  if(score>bestScore){bestScore=score;best={a,b,key,affinity}}
 }
 return best;
}
function diplomacyDay(){
 const d=state.diplomacy;
 for(const pact of [...d.alliances]){
  if(factionRelation(pact.a,pact.b)>20&&factionTension(pact.a,pact.b)<45)continue;
  d.alliances=d.alliances.filter(entry=>entry!==pact);
  recordDiplomacy(F[pact.a].name+' and '+F[pact.b].name+' ended their alliance.');
 }
 for(const war of [...d.wars]){
  const age=state.day-war.startDay;
  if(age>=8){setFactionRelation(war.a,war.b,factionRelation(war.a,war.b)+2);setFactionTension(war.a,war.b,factionTension(war.a,war.b)-1)}
  if(age>=11&&(factionRelation(war.a,war.b)>=-8||age>=22||Math.abs(war.score||0)>=4&&age>=14)){
   d.wars=d.wars.filter(w=>w!==war);d.truceUntil[pairKey(war.a,war.b)]=state.day+30;
   setFactionRelation(war.a,war.b,Math.max(-12,factionRelation(war.a,war.b)));
   setFactionTension(war.a,war.b,Math.max(0,factionTension(war.a,war.b)-25));
   recordDiplomacy(F[war.a].name+' and '+F[war.b].name+' signed a truce after '+age+' days of war.');
  }
 }
 if(state.day>=d.nextIncidentDay){
  const incident=chooseDiplomaticIncident(d);
  if(incident){
   const {a,b,key,affinity}=incident;
   const relation=factionRelation(a,b),heat=factionTension(a,b),shortage=Math.min(factionAverageStock(a,'grain'),factionAverageStock(b,'grain'))<4;
   const goodwill=W.hash(state.day,911)+affinity*.8>(shortage?1.2:.97);
   if(goodwill){
    setFactionRelation(a,b,relation+13);setFactionTension(a,b,heat-12);
    recordDiplomacy(F[a].name+' and '+F[b].name+' opened a shared trade compact.');
   }else{
    const strain=10+Math.floor(W.hash(state.day,127)*5)+(shortage?4:0);
    setFactionRelation(a,b,relation-strain);setFactionTension(a,b,heat+12+(shortage?8:0));
    recordDiplomacy((shortage?'Grain shortages worsened ':'A border dispute strained ')+F[a].name+' and '+F[b].name+' relations.');
   }
   d.lastIncidentByPair[key]=state.day;
   const nextRelation=factionRelation(a,b),nextHeat=factionTension(a,b);
   if(nextRelation>=54&&nextHeat<=24&&!pairHas(d.alliances,a,b)&&state.day>=21){
    d.alliances.push({a,b,formedDay:state.day});recordDiplomacy(F[a].name+' and '+F[b].name+' formed a defensive alliance.');
   }else if(nextRelation<=-18&&nextHeat>=42&&!factionsAtWar(a,b)&&state.day>=35)declareWar(a,b);
  }
  d.nextIncidentDay=state.day+2+Math.floor(W.hash(state.day,581)*2);
 }
}
function resourceProduction(site){
 const kind=W.tileAt(site.x,site.y).kind,r={grain:1,timber:0,iron:0,tools:0,salt:0};
 if(['grass','steppe','marsh','rainforest'].includes(kind))r.grain+=2;
 if(['forest','taiga','rainforest'].includes(kind))r.timber=3;
 if(['hills','mountain'].includes(kind))r.iron=2;
 if(['desert','scrub','marsh'].includes(kind))r.salt=2;
 if(site.type==='village'){
  if(site.specialty&&site.specialty!=='tools')r[site.specialty]+=4;
 }else if(site.type==='town'||site.type==='capital'){
  r.grain++;
  r.tools=site.marketTier==='hub'?2:1;
 }else if(site.type==='castle'){r.tools=1}
 const yieldFactor=clamp(.75+site.prosperity/200,.75,1.25);for(const key of ['grain','timber','iron','salt'])r[key]=Math.round(r[key]*yieldFactor);
 const role=PLACE_ROLES.get(placeRoles,site.id);
 for(const item of TRADE_RESOURCES)r[item]+=role?.productionBonus[item]||0;
 if(role?.identityKey==='smithing-town')r.tools++;
 return r;
}
function resourceCapacity(id,site){
 const base={grain:90,timber:70,iron:55,tools:42,salt:50}[id]||20;
 const scale=site.marketTier==='hub'?1.65:site.marketTier==='regional'?1.15:site.type==='castle'?.8:.7;
 const specialty=site.specialty===id&&site.type==='village'?.35:0;
 return Math.round(base*(scale+specialty))+(state.settlementProjects?.[site.id]?.granary&&id==='grain'?40:0);
}
function defaultMarketCapacity(id,site){
 if(TRADE_RESOURCES.includes(id))return resourceCapacity(id,site);
 const hub=site.marketTier==='hub';
 if(id==='food')return (hub?10:5)+Math.floor(site.prosperity/18);
 return (['arrows','stones'].includes(id)?3:2)+(hub?2:0);
}
function ensureMarket(site){
 state.marketStocks=state.marketStocks||{};
 let market=state.marketStocks[site.id];
 if(!market||typeof market!=='object')market=state.marketStocks[site.id]={stock:{},capacity:{},lastDay:state.day};
 market.stock=market.stock&&typeof market.stock==='object'?market.stock:{};
 market.capacity=market.capacity&&typeof market.capacity==='object'?market.capacity:{};
 let rates;
 for(const itemId of marketGoods(site)){
  const targetCapacity=defaultMarketCapacity(itemId,site);
  if(!Number.isFinite(market.stock[itemId])){
   if(TRADE_RESOURCES.includes(itemId)){
    rates??=resourceProduction(site);
    const initialShare=site.specialty===itemId&&site.type==='village'?.52:.34;
    market.stock[itemId]=Math.round(clamp(targetCapacity*initialShare+rates[itemId]*5+(site.prosperity-50)*.12,5,targetCapacity));
   }else if(itemId==='food')market.stock[itemId]=(site.marketTier==='hub'?6:3)+Math.floor(site.prosperity/24);
   else{
    const expensive=['mailArmor','plateArmor','kiteShield','bow'].includes(itemId);
    market.stock[itemId]=expensive?1+(site.prosperity>75?1:0):1;
   }
  }
  market.stock[itemId]=Math.max(0,market.stock[itemId]);
  market.capacity[itemId]=Math.max(market.stock[itemId],targetCapacity);
 }
 market.lastDay=Number.isFinite(market.lastDay)?market.lastDay:state.day;
 return market;
}
function initializeMarkets(){
 if(!state)return;
 for(const site of S){const market=ensureMarket(site);market.lastDay=state.day}
}
function advanceEconomy(){
 for(const site of S){
  const market=ensureMarket(site),stock=market.stock,rates=resourceProduction(site),granary=!!state.settlementProjects[site.id]?.granary;
  if(!Number.isFinite(stock.food))stock.food=0;
  const grainUse=site.id===CORRIDORS.PILOT.townId?rates.grain+4:site.type==='village'?1:2;
  const underWar=state.diplomacy.wars.some(w=>w.a===site.faction||w.b===site.faction);
  if(underWar&&['capital','castle'].includes(site.type)&&state.day%2===0)stock.grain=Math.max(0,stock.grain-1);
  if(underWar&&['capital','castle'].includes(site.type)&&state.day%3===0&&stock.iron>0)stock.iron=Math.max(0,stock.iron-1);
  for(const id of TRADE_RESOURCES){
   if(id==='tools'){
    const made=Math.min(rates.tools,market.capacity.tools-stock.tools,stock.iron,stock.timber);
    stock.iron-=made;stock.timber-=made;stock.tools+=made;
    continue;
   }
   stock[id]=clamp(stock[id]+rates[id],0,market.capacity[id]);
  }
  if(stock.grain>=grainUse){
   stock.grain-=grainUse;
   const normalOutput=granary?2:1;
   const saltPreservesExtra=stock.salt>0&&stock.food+normalOutput<market.capacity.food&&state.day%3===0;
   if(saltPreservesExtra)stock.salt--;
   stock.food=Math.min(market.capacity.food,stock.food+normalOutput+(saltPreservesExtra?1:0));
   site.prosperity=clamp(site.prosperity+.04,0,100);
  }else{
   stock.grain=0;site.prosperity=clamp(site.prosperity-.22,0,100);
   if(site.garrison>5&&state.day%5===0)site.garrison--;
  }
  for(const id of Object.keys(stock)){
   if(TRADE_RESOURCES.includes(id)||id==='food')continue;
   const cap=market.capacity[id]||defaultMarketCapacity(id,site),restock=['arrows','stones'].includes(id)&&state.day%2===0?1:state.day%4===0?1:0;
   stock[id]=Math.min(cap,stock[id]+restock);
  }
  if(state.workshops[site.id]){
   const demand=site.prosperity<20?0:site.marketTier==='hub'?2:1;
   WORKSHOPS.processDay(state.workshops,site.id,{day:state.day,market,prices:workshopPrices(site),demand});
  }
  if(site.id===CORRIDORS.PILOT.castleId&&stock.grain>=14&&stock.tools>=1){
   const deployed=state.parties.find(p=>p.id===state.corridor.patrol?.partyId&&p.active)?.strength||0;
   const openings=BASE_SETTLEMENTS[site.id].garrison-site.garrison-deployed;
   if(openings>0&&state.day%2===0){site.garrison+=Math.min(2,openings);stock.grain-=2;stock.tools--}
  }
  market.lastDay=state.day;
 }
}
function dailyWages(rawWageAdjustment=0,stewardship=specialistFor('quartermaster').effect){
 const p=state.player;
 const raw=p.roster.reduce((sum,g)=>sum+g.count*troopWage(g),rawWageAdjustment);
 const baseline=Math.max(0,Math.ceil(raw*(p.perks.includes('quartermaster')?.85:1)-1e-8));
 return baseline-Math.round(baseline*.13*stewardship);
}
function dailyProvisions(stewardship=specialistFor('quartermaster').effect){
 const baseNeed=Math.max(1,Math.ceil(rosterCount()/10));
 return Math.max(1,Math.ceil(baseNeed*(state.player.perks.includes('quartermaster')?.85:1)*
  (1-.19*stewardship)-1e-8));
}
function advanceDay(){
 state.day++;advanceEconomy();
 advanceHolding();
 if(state.day%7===0){
  const lessons=['medicine','stewardship','persuasion','scouting'];
  for(const person of houseFamily(PILOT_HOUSE)){
   if(person.age>=18||!person.profile||personSite(person)!==person.homeId)continue;
   STATS.train(person.profile,lessons[STATS.hash(person.id)%lessons.length],10);
  }
 }
 state.nobleHouses=NOBLE_HOUSES.advance(state.nobleHouses,W,state.day,resourceProduction);
 for(const noble of state.nobles)noble.party.strength=NOBLE_HOUSES.strength(state.nobleHouses,noble.personId);
 diplomacyDay();consumeFood();syncHideouts(true);replenishRoadParties();
 launchCorridor('patrol');launchCorridor('shipment');
}
function replenishRoadParties(){
 const limits={patrol:21,caravan:20};
 for(const [kind,limit] of Object.entries(limits)){
  if(state.parties.filter(p=>p.active&&p.kind===kind).length>=limit)continue;
  const id=nextRoadPartyId(),faction=(id*7+state.day*3)%F.length;
  let x,y;
  if(kind==='caravan'){
   const site=S[(id*13+state.day*5)%S.length];x=site.x+(W.hash(id,state.day+91)-.5)*520;y=site.y+(W.hash(id+7,state.day+27)-.5)*520;
  }else{
   const cap=F[faction].capital;x=cap[0]+(W.hash(id,82)-.5)*1000;y=cap[1]+(W.hash(id,91)-.5)*1000;
  }
  const near=W.nearestWalk(clamp(Math.floor(x/W.TILE),0,W.COLS-1),clamp(Math.floor(y/W.TILE),0,W.ROWS-1));
  if(near){x=near.x*W.TILE+28;y=near.y*W.TILE+28}
  state.parties.push({id,kind,faction,x,y,tx:x,ty:y,
   strength:kind==='patrol'?22+(id*3)%25:9+(id*5)%16,
   active:true,path:[],pathIndex:0,targetPartyId:null});
 }
}
function nextRoadPartyId(){
 return state.parties.reduce((n,p)=>Math.max(n,p.id),Math.max(67,state.corridor.lastPatrol?.partyId||0,state.corridor.lastShipment?.partyId||0))+1;
}
function corridorContext(){
 const {castleId,townId,villageId}=CORRIDORS.PILOT;
 const castle=S[castleId],market=ensureMarket(S[townId]);
 return {world:W,day:state.day,garrison:castle.garrison,castleGrain:ensureMarket(castle).stock.grain,
  grain:ensureMarket(S[villageId]).stock.grain,targetRoom:Math.max(0,market.capacity.grain-market.stock.grain)};
}
function launchCorridor(kind){
 const result=CORRIDORS.launch(state.corridor,kind,{...corridorContext(),partyId:nextRoadPartyId()});
 if(!result.ok)return result;
 state.corridor=result.state;
 S[CORRIDORS.PILOT.castleId].garrison+=result.garrisonDelta;
 ensureMarket(S[result.sourceSiteId]).stock.grain+=result.sourceGrainDelta;
 state.parties.push(result.party);inspectorDirty=true;
 return result;
}
function finishCorridor(partyId,event){
 const mission=CORRIDORS.mission(state.corridor,partyId);
 if(!mission)return false;
 const party=state.parties.find(p=>p.id===partyId),context=corridorContext();
 const result=CORRIDORS.settle(state.corridor,mission.kind,{...context,partyId,event,remaining:party?.strength||0});
 if(!result.ok)return false;
 state.corridor=result.state;
 if(party){party.path=[];party.pathIndex=0;party.targetPartyId=null}
 if(event==='checkpoint')return true;
 if(party){party.active=false;party.cargo=null;party.tradeTargetId=null}
 S[CORRIDORS.PILOT.castleId].garrison+=result.garrisonDelta;
 const town=S[CORRIDORS.PILOT.townId];
 ensureMarket(town).stock.grain+=result.targetGrainDelta;
 const message=corridorOutcome(mission.kind,mission.kind==='patrol'?state.corridor.lastPatrol:state.corridor.lastShipment);
 reportWorldEvent(party?.x??town.x,party?.y??town.y,message);
 if(state.escortPartyId===partyId){
  state.escortPartyId=null;state.followPartyId=null;state.path=[];state.pathIndex=0;
  if(result.event==='delivered'&&party&&dist(state.player.x,state.player.y,party.x,party.y)<=255){
   state.player.gold+=35;
   const house=localHouse(town);
   state.player.houseFavor[house.id]=Math.min(100,houseFavor(house)+4);
   log('Escort complete. Earned 35 denars and 4 '+house.name+' favor.');
   notify('Escort complete · +35 denars · +4 house favor');
  }
 }
 inspectorDirty=true;saveGame(true);
 return true;
}
function updateCorridorArrivals(){
 for(const kind of ['patrol','shipment']){
  const order=state.corridor[kind];if(!order)continue;
  const party=state.parties.find(p=>p.id===order.partyId&&p.active);
  if(!party){finishCorridor(order.partyId,kind==='patrol'?'defeated':'raided');continue}
  const {stage,destinationId}=CORRIDORS.mission(state.corridor,order.partyId),site=S[destinationId];
  if(dist(party.x,party.y,site.x,site.y)<=63){
   finishCorridor(party.id,kind==='shipment'?'delivered':stage==='outbound'?'checkpoint':'returned');
  }
 }
}
function corridorOutcome(kind,last){
 if(!last)return '';
 if(kind==='patrol')return last.event==='returned'?last.quantity+' guards returned to Valecrown'+(last.losses?' after losing '+last.losses:'')+'.':'Valecrown’s road patrol was defeated.';
 if(last.event==='raided')return 'Raiders stopped Duskford’s grain convoy. Redmarsh received no grain.';
 if(last.event==='diverted')return 'Redmarsh’s storehouse was full when the convoy arrived.';
 return 'Duskford delivered '+last.quantity+' grain to Redmarsh'+(last.losses?' and left '+last.losses+' unloaded':'')+'.';
}
function consumeFood(){
 const p=state.player,need=dailyProvisions(),fed=p.food>=need;
 if(fed){p.food-=need;p.morale=clamp(p.morale+1,0,100)}
 else{p.food=0;p.hp=Math.max(5,p.hp-5);p.morale=clamp(p.morale-10,0,100);log('Your company ran out of food. Health and morale fell.')}
 const wage=dailyWages();
 if(p.gold>=wage){
  p.gold-=wage;p.morale=clamp(p.morale+1,0,100);
  if(wage>0&&fed)practiceDuty('quartermaster',8);
  log('Day '+state.day+': paid '+wage+' denars in troop wages.');
 }
 else{
  const paid=p.gold;p.gold=0;p.morale=clamp(p.morale-7-Math.ceil((wage-paid)/Math.max(1,wage)*5),0,100);
  log('Day '+state.day+': short on wages. Paid '+paid+' of '+wage+' denars; morale fell.');
  if(p.morale<18&&state.day%3===0){
   const deserter=p.roster.find(g=>g.count>g.wounded);
   if(deserter){
    const slot=deserter.count-deserter.wounded-1;
    deserter.training.splice(slot,1);deserter.members.splice(slot,1);deserter.count--;
    p.roster=p.roster.filter(g=>g.count>0);p.morale=clamp(p.morale+4,0,100);
    log('A soldier deserted because morale collapsed.');
   }
  }
 }
 if(p.morale<25&&state.day%3===0)log('Morale is critical. Pay your troops and keep the company supplied.');
}
function stepTravel(dt){
 const p=state.player;
 const dx=(keys.has('d')||keys.has('ArrowRight')?1:0)-(keys.has('a')||keys.has('ArrowLeft')?1:0);
 const dy=(keys.has('s')||keys.has('ArrowDown')?1:0)-(keys.has('w')||keys.has('ArrowUp')?1:0);
 if(dx||dy){stopWaiting();state.path=[];state.pathIndex=0;state.targetSettlement=null;state.targetLandmark=null;state.followPartyId=null;state.escortPartyId=null;walkPlayer(dx,dy,dt);focus=state.options.follow;return}
 if(state.waiting)return;
 updateFollow(dt);
 if(state.paused)return;
 if(state.pathIndex>=state.path.length)return;
 let budget=148*W.walkingSpeed(p.x,p.y)*dt*(p.perks.includes('outrider')?1.12:1);
 let traversed=0;
 while(budget>0&&state.pathIndex<state.path.length){
  const next=state.path[state.pathIndex],d=dist(p.x,p.y,next.x,next.y);
  if(d<.001){state.pathIndex++;continue}
  const delta=Math.min(d,budget),x=p.x+(next.x-p.x)/d*delta,y=p.y+(next.y-p.y)/d*delta;
  if(!W.isPassable(x,y)){state.path=[];state.pathIndex=0;notify('The road ahead is blocked.');break}
  p.x=x;p.y=y;traversed+=delta;budget-=delta;
  if(delta>=d)state.pathIndex++;else break;
 }
 if(traversed)advanceTime(traversed);
 if(state.followPartyId!=null&&meetFollowedParty(state.parties.find(party=>party.id===state.followPartyId)))return;
 if(state.targetSettlement!=null){
  const site=S[state.targetSettlement];
  if(withinReach(p,site,TOWN_ENTRY_RANGE)){arriveSettlement(site.id);return}
 }
 if(state.targetLandmark!=null){
  const place=landmarkAt(state.targetLandmark);
  if(place&&withinReach(p,place,LANDMARK_RANGE)){arriveLandmark(place.id);return}
 }
 if(state.pathIndex>=state.path.length&&state.path.length){
  state.path=[];state.pathIndex=0;state.targetSettlement=null;state.targetLandmark=null;inspectorDirty=true;
 }
}
function arriveSettlement(id){
 state.path=[];state.pathIndex=0;state.targetSettlement=null;state.targetLandmark=null;state.followPartyId=null;state.escortPartyId=null;selected={type:'settlement',id};
 const site=S[id];log('Arrived at '+site.name+', '+F[site.faction].name+'.');
 if(state.player.quest?.id===1&&site.type==='capital'&&site.faction!==state.player.origin)completeQuest(1);
 for(const c of [...state.player.activeContracts])if(c.type==='courier'&&c.destinationId===id)completeContract(c.id);
 focus=true;inspectorDirty=true;showTown(id);refreshUI();saveGame(true);
}
function chooseCaravanTrade(p){
 const source=W.closestSettlement(p.x,p.y);
 if(!source||dist(p.x,p.y,source.x,source.y)>=135)return null;
 const sourceMarket=ensureMarket(source),candidates=[];
 const stewardship=STATS.effect(partyLeader(p).profile,'stewardship');
 for(const target of S){
  if(target.id===source.id||dist(source.x,source.y,target.x,target.y)>6200||factionsAtWar(source.faction,target.faction))continue;
  const targetMarket=ensureMarket(target);
  for(const resource of ['food',...TRADE_RESOURCES]){
   const cap=sourceMarket.capacity[resource],targetCap=targetMarket.capacity[resource];
   const specialist=source.type==='village'&&source.specialty===resource;
   const surplus=(sourceMarket.stock[resource]||0)-cap*(specialist?.5:.66);
   const smithing=resource==='iron'&&PLACE_ROLES.get(placeRoles,target.id)?.identityKey==='smithing-town';
   const shortage=targetCap*(smithing?.58:target.marketTier==='hub'?.51:.42)-(targetMarket.stock[resource]||0);
   if(surplus<(resource==='food'?1:4)||shortage<(resource==='food'?1:3))continue;
   const distance=dist(source.x,source.y,target.x,target.y);
   const score=Math.min(surplus,shortage)*(2+.55*stewardship)-distance/1350+(specialist&&target.marketTier==='hub'?4:0)+(smithing?4:0);
   candidates.push({source,target,resource,quantity:Math.min(resource==='grain'?10:6,Math.floor(surplus),Math.ceil(shortage)),score,distance});
  }
 }
 candidates.sort((a,b)=>b.score-a.score||a.distance-b.distance);
 const trade=candidates[0];if(!trade||trade.quantity<1)return null;
 const path=W.findPath(p.x,p.y,trade.target.x,trade.target.y);
 const end=path[path.length-1];
 if(!end||dist(end.x,end.y,trade.target.x,trade.target.y)>=135)return null;
 trade.path=path;
 trade.unitPrice=marketPrice(source,trade.resource,false);
 sourceMarket.stock[trade.resource]-=trade.quantity;
 return trade;
}function deliverCaravan(p){
 if(!p?.cargo||!Number.isInteger(p.tradeTargetId))return false;
 const destination=S[p.tradeTargetId];if(!destination||dist(p.x,p.y,destination.x,destination.y)>=135)return false;
 const market=ensureMarket(destination),id=p.cargo.resource;
 market.stock[id]=Math.min(market.capacity[id],market.stock[id]+p.cargo.quantity);
 if(Number.isInteger(p.cargo.from)&&S[p.cargo.from]&&S[p.cargo.from].faction!==destination.faction&&!factionsAtWar(S[p.cargo.from].faction,destination.faction)){
  const from=S[p.cargo.from].faction,to=destination.faction;
  setFactionRelation(from,to,factionRelation(from,to)+1);setFactionTension(from,to,factionTension(from,to)-2);
 }
 p.cargo=null;p.tradeTargetId=null;p.path=[];p.pathIndex=0;
 reportWorldEvent(destination.x,destination.y,'A caravan delivered supplies to '+destination.name+'.');
 return true;
}function nextPartyDestination(p){
 let dest;
 const mission=CORRIDORS.mission(state.corridor,p.id);
 if(mission){
  dest=S[mission.destinationId];
  if(mission.kind==='patrol'){
   const threat=state.parties.find(a=>a.active&&a.kind==='bandit'&&dist(p.x,p.y,a.x,a.y)<245&&!banditSheltered(a));
   if(threat){dest=threat;p.targetPartyId=threat.id}
   else p.targetPartyId=null;
  }
  p.path=W.findPath(p.x,p.y,dest.x,dest.y);p.pathIndex=0;
  return;
 }
 if(p.kind==='bandit'){
  const camp=banditCampForParty(p.id);
  dest=banditDestination(p,camp);
  const route=W.findPath(p.x,p.y,dest.x,dest.y);
  const radius=camp&&CAMPS.quote(state.hideouts,camp.id,{day:state.day}).raidRadius;
  const end=route[route.length-1];
  if(camp&&dest!==camp&&(!end||dist(end.x,end.y,dest.x,dest.y)>100||
     route.some(point=>dist(camp.x,camp.y,point.x,point.y)>radius))){
   p.targetPartyId=null;p.villageTargetId=null;
   p.path=W.findPath(p.x,p.y,camp.x,camp.y);
  }else p.path=route;
  p.pathIndex=0;return;
 }else if(p.kind==='patrol'){
  const sight=660*(1+.22*STATS.effect(partyLeader(p).profile,'scouting'));
  const outlaws=state.parties.filter(a=>a.active&&a.kind==='bandit'&&dist(p.x,p.y,a.x,a.y)<sight&&!banditSheltered(a))
   .sort((a,b)=>dist(p.x,p.y,a.x,a.y)-dist(p.x,p.y,b.x,b.y))[0];
  const realmEnemies=state.parties.filter(a=>a.active&&a.kind==='patrol'&&factionsAtWar(p.faction,a.faction)&&dist(p.x,p.y,a.x,a.y)<1900)
   .sort((a,b)=>dist(p.x,p.y,a.x,a.y)-dist(p.x,p.y,b.x,b.y))[0];
  const quarry=outlaws||realmEnemies;
  if(quarry){dest=quarry;p.targetPartyId=quarry.id}
  else{p.targetPartyId=null;const options=S.filter(s=>s.faction===p.faction);dest=options[(p.id*19+Math.floor(state.day*1.3)+p.strength)%options.length]}
 }else if(p.kind==='caravan'){
  p.targetPartyId=null;
  const savedDestination=S[p.tradeTargetId];
  if(savedDestination&&dist(p.x,p.y,savedDestination.x,savedDestination.y)>=135){
   const route=W.findPath(p.x,p.y,savedDestination.x,savedDestination.y);
   const end=route[route.length-1];
   if(end&&dist(end.x,end.y,savedDestination.x,savedDestination.y)<135){
    p.path=route;p.pathIndex=0;return;
   }
   const origin=S[p.cargo?.from];
   if(origin){
    const market=ensureMarket(origin),{resource,quantity}=p.cargo;
    if(market.capacity[resource])market.stock[resource]=Math.min(market.capacity[resource],market.stock[resource]+quantity);
   }
   p.cargo=null;
  }
  deliverCaravan(p);
  const trade=chooseCaravanTrade(p);
  if(trade){
   p.cargo={resource:trade.resource,quantity:trade.quantity,from:trade.source.id,unitPrice:trade.unitPrice};
   p.tradeTargetId=trade.target.id;p.path=trade.path;p.pathIndex=0;
   return;
  }
  const source=W.closestSettlement(p.x,p.y);
  const options=S.filter(s=>s.id!==source.id&&!factionsAtWar(s.faction,source.faction));
  if(dist(p.x,p.y,source.x,source.y)>=135)dest=source;
  else dest=options[(p.id*19+state.day+p.strength)%options.length];
  p.tradeTargetId=dest.id;
 }else{const options=S.filter(s=>s.faction===p.faction);dest=options[(p.id*19+Math.floor(state.day*1.3)+p.strength)%options.length];p.targetPartyId=null}
 p.path=W.findPath(p.x,p.y,dest.x,dest.y);p.pathIndex=0;
}
function resolveWorldClashes(){
 const parties=state.parties;
 let bandLost=false;
 for(const a of parties){
  if(!a.active||!['patrol','bandit'].includes(a.kind))continue;
  const target=parties.find(b=>b.id===a.targetPartyId&&b.active&&
   ((a.kind==='patrol'&&b.kind==='bandit')||(a.kind==='bandit'&&b.kind==='caravan')||
    (a.kind==='patrol'&&b.kind==='patrol'&&factionsAtWar(a.faction,b.faction))));
  if(!target||!withinReach(a,target,64)||target.kind==='bandit'&&banditSheltered(target))continue;
  const camp=a.kind==='bandit'?banditCampForParty(a.id):null;
  if(a.kind==='bandit'&&(a.plunder||camp&&dist(camp.x,camp.y,target.x,target.y)>
    CAMPS.quote(state.hideouts,camp.id,{day:state.day}).raidRadius))continue;
  if(a.kind==='patrol'&&target.kind==='patrol'){
   const war=state.diplomacy.wars.find(w=>w.a===Math.min(a.faction,target.faction)&&w.b===Math.max(a.faction,target.faction));
   const winner=a.strength>=target.strength? a:target,loser=winner===a?target:a;
   winner.strength=Math.max(5,winner.strength-Math.max(2,Math.ceil(loser.strength*.22)));loser.active=false;
   if(war)war.score=(war.score||0)+(winner.faction===war.attacker?1:-1);
   reportWorldEvent(a.x,a.y,F[winner.faction].name+' won a clash with '+F[loser.faction].name+' near '+W.closestSettlement(a.x,a.y).name+'.');
  }else{
   const patrol=a.kind==='patrol'?a:target,raider=a.kind==='bandit'?a:target;
   if(patrol.kind==='patrol'&&raider.kind==='bandit'){
    const patrolWins=patrol.strength>=raider.strength*.78;
    if(patrolWins){patrol.strength=Math.max(5,patrol.strength-Math.max(1,Math.ceil(raider.strength*.14)));raider.active=false;bandLost=true;
     reportWorldEvent(patrol.x,patrol.y,(F[patrol.faction]?.name||'A patrol')+' patrol scattered an outlaw band on the roads.')}
    else{raider.strength=Math.max(3,raider.strength-Math.ceil(patrol.strength*.16));patrol.active=false;
     reportWorldEvent(patrol.x,patrol.y,'Outlaws overwhelmed a patrol near '+W.closestSettlement(patrol.x,patrol.y).name+'.')}
   }else if(raider.kind==='bandit'&&target.kind==='caravan'){
    const shipment=CORRIDORS.mission(state.corridor,target.id);
    const patrol=shipment&&state.parties.find(p=>p.active&&p.id===state.corridor.patrol?.partyId&&dist(p.x,p.y,target.x,target.y)<430);
    const raidersWin=raider.strength>=target.strength*.48+(patrol?.strength||0)*.48;
    if(raidersWin){
     const maxStrength=camp?CAMPS.quote(state.hideouts,camp.id,{day:state.day}).maxStrength:28;
     raider.strength=Math.min(maxStrength,raider.strength+Math.ceil(target.strength*.12));target.active=false;
     const cargo=target.cargo;
     if(camp)raider.plunder={receipt:'caravan-'+target.id,gold:target.strength*2,goods:cargo?{[cargo.resource]:cargo.quantity}:{}};
     target.cargo=null;target.tradeTargetId=null;
     reportWorldEvent(target.x,target.y,'Bandits raided a '+F[target.faction].name+' caravan'+
      (cargo?' and stole '+cargo.quantity+' '+ITEMS[cargo.resource].name.toLowerCase():'')+'.')}
    else{target.strength=Math.max(4,target.strength-Math.ceil(raider.strength*.12));raider.active=false;bandLost=true;
     reportWorldEvent(target.x,target.y,'A caravan guard detail repelled bandits on the road.')}
   }
  }
  a.path=[];target.path=[];a.targetPartyId=null;target.targetPartyId=null;
 }
 if(bandLost&&closeUnavailableBounties())saveGame(true);
}
function resolveNobleClashes(){
 const now=campaignHours();
 if(now<(state.nextNobleClashCheck||0))return;
 state.nextNobleClashCheck=now+.2;
 const bandits=state.parties.filter(p=>p.active&&p.kind==='bandit');
 let changed=false;
 for(const noble of state.nobles){
  const party=noble.party;
  if(!party.active||noble.recovering||noble.dependents?.length||!['patrol','inspection'].includes(noble.circuit.purpose))continue;
  const enemy=bandits.find(p=>p.active&&withinReach(p,party,57)&&!banditSheltered(p));
  if(!enemy)continue;
  const wins=party.strength>=enemy.strength;
  const remaining=party.strength-Math.ceil(enemy.strength*(wins?.14:.36));
  state.nobleHouses=NOBLE_HOUSES.setStrength(state.nobleHouses,noble.personId,remaining);
  party.strength=NOBLE_HOUSES.strength(state.nobleHouses,noble.personId);
  if(wins)enemy.active=false;
  else NOBLES.sendHome(W,noble,now);
  reportWorldEvent(enemy.x,enemy.y,partyName(party)+(wins?' drove off outlaws near ':' retreated after meeting outlaws near ')+W.closestSettlement(enemy.x,enemy.y).name+'.');
  changed=true;
 }
 if(changed){closeUnavailableBounties();inspectorDirty=true;saveGame(true)}
}
function stepParties(dt){
 const parties=state.parties;
 const count=parties.length;
 if(!count)return;
 const activeById=new Map(parties.filter(p=>p.active&&p.kind!=='noble').map(p=>[p.id,p]));
 for(const p of activeById.values()){
  const movingTarget=activeById.get(p.targetPartyId);
  const camp=p.kind==='bandit'?banditCampForParty(p.id):null;
  if(p.targetPartyId!=null&&(!movingTarget||movingTarget.kind==='bandit'&&banditSheltered(movingTarget)||
     camp&&dist(camp.x,camp.y,movingTarget.x,movingTarget.y)>
     CAMPS.quote(state.hideouts,camp.id,{day:state.day}).raidRadius)){
   p.targetPartyId=null;p.path=[];p.pathIndex=0;
  }
  if(movingTarget&&p.path.length){
   const endpoint=p.path[p.path.length-1];
   if(dist(endpoint.x,endpoint.y,movingTarget.x,movingTarget.y)>310){p.path=[];p.pathIndex=0}
  }
 }

 // Limit route searches per frame, then continue from the next party.
 // An unreachable destination still costs a turn, so it cannot block others.
 let cursor=(state.partyRouteCursor??0)%count;
 let routesRequested=0;
 for(let checked=0;checked<count&&routesRequested<3;checked++){
  const party=parties[cursor];
  cursor=(cursor+1)%count;
  if(!activeById.has(party.id)||party.pathIndex<party.path.length)continue;
  nextPartyDestination(party);
  routesRequested++;
 }
 state.partyRouteCursor=cursor;

 for(const p of parties){
  if(!activeById.has(p.id)||p.pathIndex>=p.path.length)continue;
  let budget=(p.kind==='patrol'?78:p.kind==='caravan'?61:p.plunder?86:72)*dt;
  while(budget>0&&p.pathIndex<p.path.length){
   const n=p.path[p.pathIndex],d=dist(p.x,p.y,n.x,n.y);
   if(d<2){p.pathIndex++;continue}
   const step=Math.min(d,budget);p.x+=(n.x-p.x)/d*step;p.y+=(n.y-p.y)/d*step;budget-=step;
   if(step>=d-1)p.pathIndex++;else break;
  }
  if(p.kind==='caravan'&&!CORRIDORS.mission(state.corridor,p.id))deliverCaravan(p);
 }
 updateCorridorArrivals();
 if(NOBLES.step(W,state.nobles,campaignHours(),dt,{scoreStop:nobleStopScore,onArrival:nobleArrival}))inspectorDirty=true;
 if(state.followPartyId!=null&&meetFollowedParty(parties.find(party=>party.id===state.followPartyId)))return;
 const convoy=state.parties.find(p=>p.id===state.escortPartyId&&p.active);
 if(convoy&&!menuOpen&&(state.day+state.hour/24)-state.lastEncounter>.018){
  const threat=parties.find(p=>p.active&&p.kind==='bandit'&&p.targetPartyId===convoy.id&&
   withinReach(p,convoy,265)&&withinReach(p,state.player,155));
  if(threat){openEncounter(threat);return}
 }
 resolveWorldClashes();
 resolveNobleClashes();
 updateCorridorArrivals();
 syncHideouts(false);
 const close=parties.find(p=>p.active&&p.kind==='bandit'&&
  withinReach(state.player,p,92));
 if(close&&(state.day+state.hour/24)-state.lastEncounter>.08&&!menuOpen){
  openEncounter(close,true);
 }
}
function questText(){
 const q=state.player.quest||{id:3};
 if(q.id===0)return'Recruit '+q.goal+' volunteers from any settlement ('+q.progress+'/'+q.goal+').';
 if(q.id===1)return'Visit the capital of another faction and learn about the wider world.';
 if(q.id===2)return'Defeat a bandit party on the roads. Your soldiers need a first victory.';
 return'Travel freely. Build your party, visit capitals, and explore all ten factions.';
}
function completeQuest(id){
 const p=state.player,q=p.quest;if(!q||q.id!==id)return;
 const rewards=[150,225,360],exp=[65,95,190];p.gold+=rewards[id];grantXP(exp[id]);p.renown+=id+1;
 q.id=id+1;q.progress=0;q.goal=3;
 log('Quest completed! Earned '+rewards[id]+' denars and '+exp[id]+' experience.');
 notify('Quest complete · +'+rewards[id]+' denars · +'+exp[id]+' XP');inspectorDirty=true;
}
function innTreatmentPreview(){
 const p=state.player,wounded=p.roster.reduce((sum,g)=>sum+g.wounded,0);
 const medic=specialistFor('medic'),medicine=medic.effect;
 const capacity=clamp(Math.round(3+medicine*2),2,4),treated=Math.min(capacity,wounded);
 const heal=Math.round(32+medicine*16)+(p.perks.includes('fieldMedic')?16:0);
 return {wounded,treated,treatmentBonus:treated-Math.min(3,wounded),medic,
  heroHeal:Math.min(100-p.hp,heal),price:20,wages:dailyWages(),provisions:dailyProvisions()};
}
function fieldRestPreview(){
 const p=state.player,provisions=2,hours=6;
 const medic=specialistFor('medic');
 const heroHeal=Math.min(100-p.hp,Math.round(15+medic.effect*10)+(p.perks.includes('fieldMedic')?16:0));
 const reason=!heroHeal?'Hero already at full health':
  p.fieldRestDay===state.day?'Camp again tomorrow':p.food<provisions?'Needs '+provisions+' provisions':'';
 return {provisions,hours,heroHeal,reason,medic};
}
function fieldRest(){
 const preview=fieldRestPreview();
 if(preview.reason){notify(preview.reason);return false}
 const p=state.player;
 stopWaiting();
 p.food-=preview.provisions;p.hp+=preview.heroHeal;
 advanceCampaignHours(preview.hours);p.fieldRestDay=state.day;
 practiceDuty('medic',8,preview.medic);
 log('Camped in the field and recovered '+preview.heroHeal+' hero health.');
 notify('Camped for '+preview.hours+' hours · +'+preview.heroHeal+' hero health.');
 refreshUI();saveGame(true);return true;
}
function performSettlementAction(action,id,quantity=1){
 const site=S[id],p=state.player;
 if(!site)return;
 if(!withinReach(p,site,TOWN_ENTRY_RANGE)){notify('Travel to the gates of '+site.name+'.');return}
 if(id===HOLD.siteId&&!p.holding.owned&&action!=='visit')return;
 if(action==='holding-route'){
  if(id===HOLD.issuerId&&p.holding.charter){
   const destination=S[HOLD.siteId];
   modalStack=[];showScreen(null);selected={type:'settlement',id:destination.id};inspectorDirty=true;
   travelTo(destination.x,destination.y,destination.id);
  }
  return;
 }else if(action==='holding-charter'){
  if(id===HOLD.issuerId&&state.currentTownId===id&&!$('screenTown').classList.contains('hidden')&&p.renown>=HOLD.renown&&!p.holding.charter&&
     holdingCommit(()=>{p.holding.charter=true},'Charter granted. Ride to '+S[HOLD.siteId].name+' to lay siege.'))showTown(id);
  return;
 }else if(action==='recruit'){
  const terms=recruitmentTerms(site),number=Number(quantity);
  if(!terms.access){notify('The local authorities will not enlist you while your standing is outlawed.');return}
  if(!Number.isInteger(number)||number<1||number>terms.max){
   notify(!terms.available?(rosterCount()>=MAXPARTY?'Your party is full.':'More volunteers arrive tomorrow.'):'Choose an available quantity you can afford.');return;
  }
  const used=p.recruitment[id];
  p.recruitment[id]={day:state.day,count:(used?.day===state.day?used.count:0)+number};
  p.gold-=number*terms.unit;
  practiceHero('persuasion',8,true);
  const group=addHealthyTroops(site.faction,0,undefined,number);
  log('Recruited '+number+' '+troopName(group)+' at '+site.name+'.');
  if(p.quest?.id===0){p.quest.progress+=number;if(p.quest.progress>=p.quest.goal)completeQuest(0)}
  notify(number+' volunteers joined your party.');
 }else if(action==='food'){
  const offer=townMarket(site.id).find(item=>item.id==='food');if(!offer||offer.stock<1){notify('This settlement has no provisions for sale.');return}
  if(p.gold<offer.price){notify('Not enough denars for provisions.');return}
  p.gold-=offer.price;state.marketStocks[site.id].stock.food--;p.food+=8;log('Bought eight provisions in '+site.name+' for '+offer.price+' denars.');notify('Purchased eight provisions.');
 }else if(action==='rest'){
  const recovery=innTreatmentPreview();
  if(p.gold<recovery.price){notify('An inn costs '+recovery.price+' denars.');return}
  p.gold-=recovery.price;p.hp+=recovery.heroHeal;
  p.morale=clamp(p.morale+3+(p.perks.includes('fieldMedic')?5:0),0,100);state.hour=8;advanceDay();
  let remaining=recovery.treated;
  for(const group of p.roster){
   const treated=Math.min(remaining,group.wounded);
   group.wounded-=treated;remaining-=treated;
   if(!remaining)break;
  }
  if(recovery.treated||recovery.heroHeal)practiceDuty('medic',10,recovery.medic);
  log('Rested at '+site.name+' and treated '+recovery.treated+' wounded troops.');
  notify('Rested until morning · '+recovery.treated+' troops recovered.');
 }else if(action==='granary'){buildGranary(id);return;
 }else if(action==='retainers'){
  if(!recruitRetainers(site))return;
 }else if(action==='rumors'){
  const report=townRumor(site);$('townNewsText').textContent=report;
  log('Rumor in '+site.name+': '+report);
  notify('Fresh rumors heard in '+site.name+'.');
 }else if(action==='visit'){
  arriveSettlement(id);return;
 }
 if(action!=='rumors'&&!$('screenTown').classList.contains('hidden'))showTown(id);
 inspectorDirty=true;
 refreshUI();saveGame(true);
}
function familyMemberMarkup(person,mode){
 const portrait=CHAR_UI?.portraitMarkup?.({...person.appearance,age:person.age},person.name+' portrait')||'';
 const noble=nobleForPerson(person.id);
 const parents=person.generation===1?person.parentIds.map(id=>state.people.get(id)?.name).filter(Boolean):[];
 const activity=noble?nobleActivity(noble):'At '+S[person.homeId].name;
 const detail=person.age>=18&&noble?noble.party.strength+' in retinue':noble?'With '+partyName(noble.party):null;
 const button=mode==='find'?'<button class="btn small house-family-find" type="button" data-family-find="'+esc(person.id)+
  '" aria-label="Find '+esc(person.name)+' on map">Find</button>':
  mode==='talk'?'<button class="btn small house-family-find" type="button" data-town-noble-act="speak" data-noble-person="'+esc(person.id)+
  '" aria-label="Speak to '+esc(person.name)+'">Speak</button>':'';
 return '<li class="house-family-member"><span class="house-family-portrait">'+portrait+'</span>'+
  '<div class="house-family-meta"><b>'+esc(person.name)+'</b><small>'+esc(nobleRole(person))+' · Age '+person.age+'</small>'+
  (parents.length?'<small>Parents · '+esc(parents.join(' and '))+'</small>':'')+
  '<small class="house-family-activity">'+esc(activity+(detail?' · '+detail:''))+'</small>'+
  CHAR_UI.renderCharacterSummary(person.profile)+'</div>'+button+'</li>';
}
function familyTreeMarkup(people,mode){
 const generations=[[-1,'Elders'],[0,'House head and siblings'],[1,'Children and cousins']];
 return '<div class="house-family-tree">'+generations.map(([generation,label])=>{
  const members=people.filter(person=>person.generation===generation);
  return members.length?'<section class="house-family-generation"><h4 class="house-family-generation-label">'+label+'</h4>'+
   '<ul class="house-family-members">'+members.map(person=>familyMemberMarkup(person,mode)).join('')+'</ul></section>':'';
 }).join('')+'</div>';
}
function personSite(person){
 const noble=nobleForPerson(person.id);
 return noble?noble.siteId:person.homeId;
}
function personDialogue(person,site,roads=false){
 const noble=nobleForPerson(person.id),house=HOUSES[person.houseId];
 let line;
 if(roads&&person.age>=18)line=nobleRoadReport(site);
 else if(person.age<18)line='I’m with '+(noble?partyName(noble.party):house.name)+'.';
 else if(person.role==='partner')line=noble?.cargo?'I’m bringing '+noble.cargo.quantity+' '+noble.cargo.resource+' back to '+S[person.homeId].name+'.':
  'I see to supplies from our holdings. Our goods travel back to '+S[person.homeId].name+'.';
 else if(person.role==='head')line=nobleGreeting(house.id);
 else line='My retinue numbers '+(noble?.party.strength||1)+'. '+nobleActivity(noble)+'.';
 return person.name+' says, “'+line+'”';
}
function renderTownPeople(site){
 const seated=seatHouse(site.id);
 const people=[...state.people.values()].filter(person=>personSite(person)===site.id);
 const presentHouseIds=new Set(people.map(person=>person.houseId));
 if(seated)presentHouseIds.add(seated.id);
 $('townPeople').hidden=!presentHouseIds.size;
 $('townPeopleHeading').textContent='People here';
 $('townPeopleDialogue').textContent='';
 $('townPeopleList').innerHTML=[...presentHouseIds].map(id=>{
  const house=HOUSES[id],noble=nobleByHouse(id),present=(noble?noble.siteId:house.seatId)===site.id;
  const lastSeen=S[noble?.lastSeenSiteId],offer=present?retainerOffer(site,house):null;
  const head=houseHead(id),activity=noble?nobleActivity(noble):'At '+site.name;
  const residents=people.filter(person=>person.houseId===id&&person.role!=='head');
  const button=(action,label)=>'<button type="button" class="btn" data-town-noble-act="'+action+
   '" data-noble-person="'+esc(head.id)+'">'+esc(label)+'</button>';
  const actions=present?button('speak','Speak')+button('roads','Ask about roads')+
   (offer.reason?'':button('retainers','Hire '+offer.count+' · '+offer.count*offer.cost+' denars')):'';
  const detail=present?(offer.reason||'Retainers available'):lastSeen?'Last seen at '+lastSeen.name:'Awaiting word';
  const portrait=head?(CHAR_UI?.portraitMarkup?.({...head.appearance,age:head.age},head.name+' portrait')||''):'';
  return '<article class="town-person"><div class="town-person-profile"><span class="town-person-portrait">'+portrait+
   '</span><div class="town-person-meta"><b>'+esc(houseLeader(house))+'</b><small>'+esc(house.name)+
   (head?' · Age '+head.age:'')+'</small><small class="town-person-status">'+esc(activity)+' · '+houseFavor(house)+'/16 favor</small>'+
   '<small>'+esc(detail)+'</small></div></div>'+CHAR_UI.renderCharacterSummary(head?.profile)+(actions?'<div class="town-person-actions">'+actions+'</div>':'')+
   (residents.length?'<details class="house-family"><summary>Family here · '+residents.length+'</summary>'+
    familyTreeMarkup(residents,'talk')+'</details>':'')+'</article>';
 }).join('');
}
function townNobleAction(action,personId){
 const person=state?.people?.get(personId),site=S[state?.currentTownId],p=state?.player;
 if(!site||!p||!person||personSite(person)!==site.id||$('screenTown').classList.contains('hidden')||
    dist(p.x,p.y,site.x,site.y)>TOWN_ENTRY_RANGE)return;
 if(action==='retainers'&&person.role==='head'){
  if(recruitRetainers(site,HOUSES[person.houseId])){showTown(site.id);refreshUI();saveGame(true)}
  return;
 }
 if(action==='speak'||action==='roads'){
  const dialogue=$('townPeopleDialogue');
  dialogue.textContent=personDialogue(person,site,action==='roads');
  dialogue.scrollIntoView?.({block:'nearest'});
 }
}
function renderPrisoners(site=null){
 const section=$(site?'townPrisoners':'partyPrisoners'),list=$(site?'townPrisonerList':'partyPrisonerList');
 const prisoners=state.player.prisoners,count=PRISONERS.count(prisoners);
 section.hidden=!!site&&(site.type==='village'||!count);
 const summary='<p class="town-service-note"><b>'+count+' / '+PRISONERS.CAPACITY+'</b> prisoners</p>';
 if(!count){list.innerHTML=summary+'<p class="subtle">Surrendering enemies can be taken prisoner after a victory.</p>';return}
 const roles={infantry:'Infantry',archer:'Archer',cavalry:'Cavalry',horseArcher:'Horse archer'};
 const ranks=['Recruit','Trained','Veteran'];
 list.innerHTML=summary+prisoners.groups.map(group=>{
  const title=group.kind==='outlaw'?'Outlaws':F[group.faction].name+' soldiers';
  const descriptors=[ranks[group.tier],roles[group.role]].filter(Boolean).join(' · ');
  const action=site?(group.kind==='outlaw'?'handoff':'ransom'):'release';
  const choices=site||group.count===1?[group.count]:[1,group.count];
  const locality=site||W.closestSettlement(state.player.x,state.player.y);
  const buttons=choices.map(quantity=>{
   const quote=PRISONERS.quote(prisoners,action,group.id,quantity,locality);
   if(!quote.ok)return '<small class="subtle">'+esc(quote.reason)+'</small>';
   const standing=quote.standing?(quote.standing>0?'+':'')+quote.standing+' standing':'';
   const label=action==='release'?'Release '+quantity+(standing?' · '+standing:''):action==='ransom'?'Ransom · '+quote.gold+' denars':'Hand over · '+quote.gold+' denars';
   return '<button class="btn small secondary" type="button" data-captive-action="'+action+'" data-captive-id="'+esc(group.id)+'" data-captive-quantity="'+quantity+'" data-captive-count="'+quote.expectedCount+'">'+label+'</button>';
  }).join('');
  return '<article class="captive-row"><span class="captive-meta"><b>'+group.count+' × '+esc(title)+'</b>'+
   '<small>'+esc(descriptors)+'</small></span><span class="captive-actions">'+buttons+'</span></article>';
 }).join('')+(site?'':'<p class="subtle">Ransom soldiers in a town, or take outlaws to a garrison.</p>');
}
function handlePrisonerClick(event,atTown){
 const button=event.target.closest('[data-captive-action]');
 if(!button)return false;
 const p=state?.player,site=atTown?S[state?.currentTownId]:null;
 if(!p||button.disabled||(atTown?!site||!smithyIsOpen(site.id):$('screenParty').classList.contains('hidden')))return true;
 const action=button.dataset.captiveAction;
 if(atTown?(action!=='ransom'&&action!=='handoff'):action!=='release')return true;
 const quote=PRISONERS.apply(p.prisoners,action,button.dataset.captiveId,Number(button.dataset.captiveQuantity),
  site||W.closestSettlement(p.x,p.y),Number(button.dataset.captiveCount));
 if(!quote.ok){notify(quote.reason);renderPrisoners(site);return true}
 const previous={prisoners:p.prisoners,gold:p.gold,reputation:p.reputation.slice()};
 p.prisoners=quote.state;p.gold+=quote.gold;
 if(quote.standing)changeStanding(quote.standingFaction,quote.standing);
 if(!saveGame(true)){Object.assign(p,previous);notify('Could not save the prisoner decision.');return true}
 const result=action==='release'?'Released ':action==='ransom'?'Ransomed ':'Handed over ';
 const message=result+quote.quantity+(quote.quantity===1?' prisoner':' prisoners')+
  (quote.gold?' · +'+quote.gold+' denars':'')+(quote.standing?' · '+(quote.standing>0?'+':'')+quote.standing+' standing':'')+'.';
 log(message);notify(message);refreshUI();renderPrisoners(site);
 $(site?'townPrisonerNotice':'partyPrisonerNotice').textContent=message;
 return true;
}
function settlementRoleText(site){
 const role=PLACE_ROLES.get(placeRoles,site.id);
 if(site.type==='village'){
  const destination=site.id===CORRIDORS.PILOT.villageId?S[CORRIDORS.PILOT.townId].name:role.villageSupply.nearestMarketName;
  return role.villageSupply.resourceLabel+' for '+destination+' · '+localHouse(site).name;
 }
 if(site.type==='castle'){
  const neighbors=W.roadLinks.filter(link=>link.includes(site.id)).map(link=>S[link.find(id=>id!==site.id)]);
  const next=site.id===CORRIDORS.PILOT.castleId?S[CORRIDORS.PILOT.townId]:neighbors[0];
  return site.garrison+' defending'+(next?' · Road to '+next.name:'');
 }
 if(site.type==='capital')return localHouse(site).name+' · '+(site.marketTier==='hub'?'Major market':'Seat of the court');
 return role.tradeLabel+' · '+(site.marketTier==='hub'?'Major market':'Regional market');
}
function renderGreatHall(site){
 const house=seatHouse(site.id),noble=nobleByHouse(house?.id),estate=state.nobleHouses.houses.find(h=>h.houseId===house?.id);
 if(!house||!estate)return;
 $('townPeopleHeading').textContent='Great Hall';
 const area=estate.holdings.filter(id=>id!==site.id).map(id=>S[id].name);
 const market=ensureMarket(site);
 const lowest=TRADE_RESOURCES.reduce((a,b)=>market.stock[a]/market.capacity[a]<=market.stock[b]/market.capacity[b]?a:b);
 const problem=market.stock[lowest]<market.capacity[lowest]*.25?
  'The market is low on '+ITEMS[lowest].name.toLowerCase()+' · '+market.stock[lowest]+' in store.':
  'Stores are steady. The steward draws supplies from the house’s villages.';
 $('townPeopleList').insertAdjacentHTML('afterbegin','<article class="town-person"><b>'+esc(house.name)+'</b><p>'+
  esc(noble?nobleActivity(noble):'Court in session')+'</p><small>'+
  esc(area.length?'Holdings · '+area.join(', '):'The seat holds the capital city.')+'</small><p>'+esc(problem)+'</p></article>');
}
function renderCorridor(site){
 const pane=$('townCorridor'),{castleId,townId,villageId}=CORRIDORS.PILOT;
 if(![castleId,townId,villageId].includes(site.id)){pane.hidden=true;pane.innerHTML='';return}
 pane.hidden=false;
 const data=state.corridor,patrol=state.parties.find(p=>p.id===data.patrol?.partyId&&p.active);
 const convoy=state.parties.find(p=>p.id===data.shipment?.partyId&&p.active),stock=ensureMarket(S[townId]).stock.grain;
 const context=corridorContext(),patrolOffer=CORRIDORS.quote(data,'patrol',context),grainOffer=CORRIDORS.quote(data,'shipment',context);
 const patrolLine=patrol?patrol.strength+' guards '+(data.patrol.stage==='return'?'returning to Valecrown.':'on the road to Redmarsh.'):
  corridorOutcome('patrol',data.lastPatrol)||patrolOffer.reason||'Patrol available.';
 const grainLine=convoy?data.shipment.quantity+' grain on the road from Duskford.':
  corridorOutcome('shipment',data.lastShipment)||grainOffer.reason||'Convoy available.';
 const actions=site.id===castleId?(patrol?[{act:'followCorridor',id:patrol.id,label:'Follow the patrol'}]:
  [{act:'dispatchPatrol',label:patrolOffer.ok?'Dispatch '+patrolOffer.quantity+' guards':patrolOffer.reason,disabled:!patrolOffer.ok}]):
  convoy?[{act:'escortConvoy',id:convoy.id,label:'Escort the convoy',primary:true}]:
  site.id===villageId?[{act:'dispatchConvoy',label:grainOffer.ok?'Dispatch '+grainOffer.quantity+' grain':grainOffer.reason,disabled:!grainOffer.ok}]:[];
 pane.innerHTML='<div><b>Valecrown supply road</b><small>Duskford → Redmarsh · '+stock+' grain in Redmarsh'+(stock<12?' · Stock low':'')+
  '</small><small>'+esc(patrolLine)+'</small><small>'+esc(grainLine)+'</small></div><div class="town-corridor-actions">'+renderActions(actions)+'</div>';
}
function showTown(id){
 const site=S[id];if(!site)return;const f=F[site.faction];
 if(id===HOLD.siteId&&!state.player.holding.owned){openHoldingSiege();return}
 const alreadyInside=state.currentTownId===id&&!$('screenTown').classList.contains('hidden');
 if(!alreadyInside)townMarketView='supplies';
 const content=$('screenTown').querySelector('.town-content');
 const activePanel=content?.querySelector('[data-town-panel]:not([hidden])');
 const shop=$('townShop'),contracts=$('townContracts');
 const scrollPositions=alreadyInside?[activePanel,shop,contracts].map(element=>[element,element?.scrollTop||0]):[];
 state.currentTownId=id;
 renderTownPeople(site);
 const hasSmithy=!!smithyUI&&smithyAvailable(id);
 $('townTabSmithy').hidden=!hasSmithy;
 const owned=id===HOLD.siteId&&state.player.holding.owned;
 $('townTabHolding').hidden=!owned;
 const marketLabel=site.marketTier==='hub'?'Major market':site.marketTier==='regional'?'Regional market':site.type==='castle'?'Castle':'Village';
 const siteLabel=site.type==='capital'?'Capital · '+marketLabel:marketLabel;
 const house=localHouse(site),specialty=ITEMS[site.specialty]?.name;
 const role=PLACE_ROLES.get(placeRoles,site.id);
 $('screenTown').dataset.settlementType=site.type;
 $('townIdentity').innerHTML='<b>'+esc(role.title)+'</b><small>'+esc(settlementRoleText(site))+'</small>';
 if(site.type==='capital')renderGreatHall(site);
 renderCorridor(site);
 $('townName').textContent=site.name;$('townFaction').textContent=siteLabel.toUpperCase()+' · '+(owned?state.player.name:f.name);
 const standing=Number(state.player.reputation[site.faction])||0;
 $('townDescription').textContent=house.name+' · '+(specialty?specialty+' production · ':'')+Math.round(site.prosperity)+' prosperity · '+standingLabel(standing)+' standing';
 const destinations=[
  {view:'market',icon:'🛒',name:'Visit the market',detail:workshopSite(site)?'Trade goods or manage a workshop.':'Trade for food, arms, and armor.'},
  {view:'inn',icon:'🍺',name:'Find the inn',detail:'Rest, heal, and recover the company.'},
  {view:'garrison',icon:'🛡',name:'Visit the garrison',detail:site.type!=='village'&&PRISONERS.count(state.player.prisoners)?'Recruit soldiers or handle prisoners.':'Recruit volunteers for your party.'},
  {view:'contracts',icon:'📜',name:'Read the contract board',detail:'Find work and earn coin and renown.'},
  {view:'news',icon:'🗞',name:'Ask around',detail:'Hear what travelers say about the roads.'}
 ];
 if(hasSmithy)destinations.splice(1,0,{view:'smithy',icon:'⚒',name:'Visit the smithy',detail:'Forge weapons, sell or salvage gear.'});
 if(owned)destinations.unshift({view:'holding',icon:'⚒',name:'Manage your holding',detail:'Armory, garrison, stores, and castle defense.'});
 const lead=site.type==='capital'?[{section:'townPeople',icon:'⚑',name:'Great Hall',detail:'Meet the ruling household.'},destinations[0]]:
  site.type==='castle'?[destinations.find(d=>d.view==='garrison'),{section:site.id===CORRIDORS.PILOT.castleId?'townCorridor':'townPeople',
   icon:'⚑',name:site.id===CORRIDORS.PILOT.castleId?'Check the supply road':'Meet the household',
   detail:site.id===CORRIDORS.PILOT.castleId?'Check the patrol and grain convoy.':"See where the house's people are."}]:
  site.type==='village'?[{view:'market',icon:'🛒',name:'Buy local '+role.villageSupply.resource,detail:'Open the village market.'},
   site.id===CORRIDORS.PILOT.villageId?{section:'townCorridor',icon:'➤',name:'Check grain convoy',detail:'See what is on the road.'}:destinations.find(d=>d.view==='garrison')]:
  [destinations[0],destinations.find(d=>d.view===(role.identityKey==='smithing-town'&&hasSmithy?'smithy':'inn'))];
 const serviceCard=d=>'<button class="town-activity-card" type="button" '+(d.section?'data-town-section="'+d.section:'data-town-view="'+d.view)+
  '" aria-label="'+esc(d.name+'. '+d.detail)+'"><span class="town-activity-icon" aria-hidden="true">'+d.icon+'</span><span><b>'+esc(d.name)+
  '</b><small>'+esc(d.detail)+'</small></span><span class="town-activity-arrow" aria-hidden="true">›</span></button>';
 const charter=state.player.holding.charter;
 $('townPriority').innerHTML=lead.map(serviceCard).join('')+(id===HOLD.issuerId?
  renderActions([charter?{act:'holding-route',id,label:'Travel to '+S[HOLD.siteId].name}:
   {act:'holding-charter',id,label:'Request charter for '+S[HOLD.siteId].name+' · '+HOLD.renown+' renown',disabled:state.player.renown<HOLD.renown}]):'');
 $('townServices').innerHTML=destinations.filter(d=>!lead.includes(d)).map(serviceCard).join('');
 const terms=recruitmentTerms(site),rest=innTreatmentPreview();
 $('townInnSummary').innerHTML=
  '<div class="town-service-stat"><b>'+state.player.hp+' → '+(state.player.hp+rest.heroHeal)+' / 100</b><small>Hero health before upkeep</small></div>'+
  '<div class="town-service-stat"><b>'+rest.treated+' of '+rest.wounded+'</b><small>Wounded ready by morning'+
   (rest.treatmentBonus?' · '+signedAmount(rest.treatmentBonus)+' from '+esc(specialistName(rest.medic)):'')+'</small></div>'+
  '<div class="town-service-stat"><b>'+rest.price+' denars</b><small>Room and treatment</small></div>'+
  '<p class="town-service-note">Rest until morning. Daily upkeep is '+rest.wages+' denars and '+rest.provisions+' provisions.</p>';
 const granaryBuilt=!!state.settlementProjects[id]?.granary;
 const defenders=owned?groupTotal(state.player.holding.garrison)+state.player.holding.militia:site.garrison;
 $('townGarrisonSummary').innerHTML='<div class="town-service-stat"><b>'+defenders.toLocaleString()+'</b><small>Garrisoned defenders</small></div><div class="town-service-stat"><b>'+terms.available+'</b><small>Volunteers available</small></div><div class="town-service-stat"><b>'+rosterCount()+' / '+MAXPARTY+'</b><small>Company capacity</small></div>';
 const canRest=state.player.gold>=rest.price;
 $('townInnAction').innerHTML=renderActions([{act:'rest',id,primary:true,label:canRest?'Rest until morning · '+rest.price+' denars':'Rest requires '+rest.price+' denars',disabled:!canRest}]);
 const retainer=retainerOffer(site);
 const actions=[{act:'granary',id,label:granaryBuilt?'Granary built · +40 grain capacity':'+ Build a granary · 8 timber, 3 iron, 4 tools, 180 denars',disabled:granaryBuilt}];
 if(retainer){
  $('townGarrisonSummary').insertAdjacentHTML('beforeend','<p class="town-service-note"><b>'+esc(house.name)+'</b> · '+esc(houseLeader(house))+' · '+houseFavor(house)+' favor</p>');
  const wages=dailyWages(retainer.count*TROOP_WAGES[1])-dailyWages();
  actions.push({act:'retainers',id,disabled:!!retainer.reason,label:retainer.reason?'Trained retainers · '+retainer.reason:'Recruit '+retainer.count+' × '+retainer.name+' · '+retainer.count*retainer.cost+' denars · +'+wages+'/day'});
 }
 $('townGarrisonAction').innerHTML=renderQuantityAction('recruit',id)+renderActions(actions);
 $('townPrisonerNotice').textContent='';renderPrisoners(site);
 $('townNewsText').textContent=townRumor(site);
 $('townNewsAction').innerHTML=renderActions([{act:'rumors',id,primary:true,label:'Ask for fresh news'}]);
 const market=townMarket(id);
 $('townShop').innerHTML=renderMarketBow(site)+market.map(item=>{
  const it=ITEMS[item.id],owned=item.id==='food'?state.player.food:state.player.inventory[item.id]||0;
  const resource=!!it.resource,quantity=marketBuyQuantity(item,state.player.gold),total=item.price*quantity;
  const stockLabel=resource?item.stock+' / '+item.capacity+' in stock':item.stock+' in stock';
  const discount=(marketPrice(site,item.id,false)-item.price)*quantity;
  const priceEffect=discount?' · Persuasion '+signedAmount(-discount)+' denars':'';
  const buyLabel=!item.stock?'Sold out':resource?'Buy '+(quantity||1)+' · '+(total||item.price):
   item.id==='food'?'Buy provisions · '+item.price:'Buy · '+item.price;
  const sell=resource?'<button class="btn small secondary" data-sell-resource="'+item.id+'" '+(owned<1||item.stock>=item.capacity?'disabled':'')+'>Sell up to 5</button>':item.id==='food'?'<button class="btn small secondary" data-sell-food '+(owned<8||item.stock>=item.capacity?'disabled':'')+'>Sell 8 · '+marketSalePrice(site,'food')+'</button>':'';
  const itemDetail=it.slot?ITEM_SLOT_LABELS[it.slot]+' · '+owned+' owned':owned+(resource?' units owned':' owned');
  const favored=PLACE_ROLES.marketFactor(placeRoles,id,item.id,'sale')>1;
  const gear=item.id==='bow'?marketGearDetails(showGearAdvice({itemId:item.id})):'';
  return '<article class="shop-item'+(resource?' resource-item':'')+'" data-shop-kind="'+(it.slot?'gear':'supplies')+'"><span class="shop-icon">'+it.icon+'</span><span><b>'+esc(it.name)+'</b><small>'+esc(itemDetail)+' · '+stockLabel+esc(priceEffect)+(site.specialty===item.id?' · local specialty':favored?' · local demand':'')+'</small>'+gear+'</span><span class="shop-actions"><button class="btn small" data-buy-item="'+item.id+'" '+(quantity?'':'disabled')+'>'+buyLabel+'</button>'+sell+'</span></article>'
 }).join('');
 $('townWorkshopNotice').textContent='';renderWorkshop(site);
 setTownMarketView(townMarketView,false);
 $('townContracts').innerHTML=renderTownContracts(id);
 if(alreadyInside){for(const [element,position] of scrollPositions){if(element)element.scrollTop=position}}
 else{
  setTownView('overview');
  for(const panel of content?.querySelectorAll('[data-town-panel]')||[])panel.scrollTop=0;
  shop.scrollTop=0;contracts.scrollTop=0;
  openModal('screenTown');notify('Entered '+site.name+'.');
 }
}
function marketGoods(site){
 const kind=W.tileAt(site.x,site.y).kind;
 const basic=['food','sword','spear','paddedArmor','roundShield','quiver','rockPouch','arrows','stones'];
 const military=['food','sword','axe','spear','bow','paddedArmor','leatherArmor','mailArmor','plateArmor','roundShield','kiteShield','quiver','rockPouch','arrows','stones'];
 let available=site.type==='village'?basic:site.type==='castle'?military:SHOP_ITEMS.filter(id=>!TRADE_RESOURCES.includes(id));
 if(site.type==='village'&&['snow','tundra'].includes(kind))available=available.filter(id=>!['rockPouch','bow'].includes(id));
 const resources=site.specialty?[site.specialty,...TRADE_RESOURCES.filter(id=>id!==site.specialty)]:TRADE_RESOURCES;
 return ['food',...resources,...available.filter(id=>id!=='food')];
}
function marketPrice(site,itemId,playerQuote=true){
 const item=ITEMS[itemId],tile=W.tileAt(site.x,site.y),market=state.marketStocks?.[site.id];
 const typeFactor=site.type==='capital'?.88:site.type==='town'?.95:site.type==='castle'?.98:1.12;
 const prosperity=clamp(1.16-(site.prosperity||50)/260,.78,1.12);
 const climate=itemId==='food'&&['desert','scrub'].includes(tile.kind)?1.42:
   itemId==='food'&&['forest','grass','marsh'].includes(tile.kind)?.86:1;
 const standing=clamp(1-(state.player.reputation[site.faction]||0)*.001,.82,1.25);
 const trader=state.player.perks.includes('trader')?.90:1;
 const negotiation=playerQuote?1-.12*heroEffect('persuasion'):1;
 const stock=market?.stock?.[itemId]||0,capacity=market?.capacity?.[itemId]||defaultMarketCapacity(itemId,site);
 const supply=clamp(1.55-(stock/Math.max(1,capacity))*.92,.68,1.65);
 const adjusted=Math.round(item.price*typeFactor*prosperity*climate*standing*trader*negotiation*(item.resource||itemId==='food'?supply:1)*
  PLACE_ROLES.marketFactor(placeRoles,site.id,itemId));
 return clamp(adjusted,Math.max(1,Math.round(item.price*.65)),Math.max(1,Math.round(item.price*2)));
}
function marketSalePrice(site,itemId){
 return Math.max(1,Math.floor(marketPrice(site,itemId,false)*.68*(1+.12*heroEffect('persuasion'))*PLACE_ROLES.marketFactor(placeRoles,site.id,itemId,'sale')));
}
function townMarket(id){
 const site=S[id];if(!site)return[];const market=ensureMarket(site);
 return marketGoods(site).map(itemId=>({id:itemId,stock:market.stock[itemId]||0,capacity:market.capacity[itemId]||defaultMarketCapacity(itemId,site),price:marketPrice(site,itemId)}));
}
function workshopSite(site){return site?.type==='town'||site?.type==='capital'}
function setTownMarketView(view,reset=true){
 const buttons=[...$('townPanelMarket').querySelectorAll('[data-market-view]')];
 const canWorkshop=workshopSite(S[state?.currentTownId]);
 const selected=view==='workshop'&&!canWorkshop?'supplies':view;
 if(!buttons.some(button=>button.dataset.marketView===selected))return;
 townMarketView=selected;
 for(const button of buttons){
  button.hidden=button.dataset.marketView==='workshop'&&!canWorkshop;
  button.setAttribute('aria-pressed',String(button.dataset.marketView===selected));
 }
 const shop=$('townShop');
 shop.hidden=selected==='workshop';shop.dataset.kind=selected;
 $('townWorkshop').hidden=selected!=='workshop';
 if(reset)$('townPanelMarket').scrollTop=0;
}
function workshopPrices(site){
 return Object.fromEntries([...FORGE_MATERIALS,...WORKSHOP_ITEMS].map(id=>[id,marketPrice(site,id)]));
}
function workshopMaterials(materials){
 return FORGE_MATERIALS.filter(id=>materials[id]>0).map(id=>materials[id]+' '+id).join(', ');
}
function workshopCanFund(player,deposit){
 return player.gold>=deposit.gold&&FORGE_MATERIALS.every(id=>(player.inventory[id]||0)>=(deposit.materials[id]||0));
}
function stockWeaponAllowed(group,id){
 return WORKSHOP_ITEMS.includes(id)&&ARMORY.allowedWeapons(group.faction,group.tier,group.unitId).includes(id);
}
function needsStockWeapon(member,item,standard){
 return member.issuedWeapon!==item&&(member.issuedWeapon||member.meleeBuild||standard.weaponId!==item);
}
function replaceTroopGear(player,member,slot,item){
 const next={...member};
 const slots=slot==='rangedBuild'?['rangedBuild']:['meleeBuild','issuedWeapon'];
 for(const key of slots){
  if(!next[key])continue;
  if(key==='issuedWeapon')grantItem(next[key]);
  else stashForgedWeapon(player,next[key]);
  delete next[key];
 }
 next[slot]=item;
 return next;
}
function stashForgedWeapon(player,build){
 player.forge.items.push({id:'forge:'+player.forge.nextId++,build});
}
function workshopTroopGroups(item,stock){
 if(!canManageHolding())return [];
 const choices=new Map(),p=state.player;
 for(const group of p.roster){
  const key=ARMORY.designKey(group.faction,group.tier,group.unitId);
  if(!stockWeaponAllowed(group,item))continue;
  const standard=kingdomLoadout(group.faction,group.tier,group.unitId);
  const count=group.members.filter(member=>needsStockWeapon(member,item,standard)).length;
  if(count)choices.set(key,{key,count:(choices.get(key)?.count||0)+count,label:troopName(group)});
 }
 return [...choices.values()].filter(choice=>choice.count<=stock);
}
function workshopButton(action,label,disabled=false,item='',quantity=0){
 return '<button type="button" class="btn small secondary" data-workshop-action="'+action+'"'+
  (item?' data-workshop-item="'+item+'" data-workshop-quantity="'+quantity+'"':'')+
  (disabled?' disabled':'')+'>'+esc(label)+'</button>';
}
function renderForgeBatch(workshop,site){
 const batch=workshop.forgeBatch;if(!batch)return '';
 const quote=WORKSHOPS.quoteForgeBatch(batch,workshopPrices(site));if(!quote)return '';
 const completed=batch.ready===batch.quantity;
 const choice=batchTroopChoices(batch.build).find(entry=>entry.id===batch.kitId);
 const progress=batch.ready+' of '+batch.quantity+' ready'+(choice?' · '+choice.name:'');
 const cost=quote.total?'Remaining · '+workshopMaterials(quote.materials)+' · '+quote.labor+
  ' denars labor · '+quote.total+' denars with purchased materials':'';
 return '<article class="workshop-row"><span class="workshop-meta"><b>'+esc(quote.weapon.name)+'</b><small>'+esc(progress)+'</small>'+
  (cost?'<small>'+esc(cost)+'</small>':'')+'</span><span class="workshop-actions">'+
  (completed?workshopButton(canManageHolding()&&choice?'issueForgeBatch':'closeForgeBatch',canManageHolding()&&choice?'Issue weapons':'Collect weapons'):
   workshopButton('closeForgeBatch',batch.ready?'End order and collect '+batch.ready:'Cancel batch'))+'</span></article>';
}
function renderWorkshop(site){
 const section=$('townWorkshop'),list=$('townWorkshopList'),eligible=workshopSite(site);
 section.hidden=!eligible||townMarketView!=='workshop';if(!eligible)return;
 const p=state.player,workshop=state.workshops[site.id];
 if(!workshop){
  const cost=WORKSHOP_STAKE.gold+' denars, '+workshopMaterials(WORKSHOP_STAKE.materials);
  list.innerHTML='<div class="workshop-row"><span class="workshop-actions">'+
   workshopButton('fund','Fund smithy',!workshopCanFund(p,WORKSHOP_STAKE))+
   '</span><span class="workshop-meta"><small>Deposit '+esc(cost)+'</small></span></div>'+
  '<p class="subtle">Make weapons for the market or order a custom batch from Forged gear.</p>';
  return;
 }
 const recipeId=WORKSHOP_ITEMS.includes(workshop.recipeId)?workshop.recipeId:'sword';
 const options=WORKSHOP_ITEMS.map(id=>'<option value="'+id+'"'+(recipeId===id?' selected':'')+'>'+esc(ITEMS[id].name)+'</option>').join('');
 const quote=WORKSHOPS.quote(recipeId,workshopPrices(site));
 const remaining=workshopMaterials(workshop.materials)||'no materials reserved';
 const stock=ensureMarket(site).stock;
 const stockLine=FORGE_MATERIALS.filter(id=>quote.materials[id]>0).map(id=>stock[id]+' '+id).join(' · ');
 const statuses={no_funds:'Deposit more denars for materials and labor.',market_shortage:'Production is waiting for materials.',market_full:'The market has no room for more weapons.',
  no_demand:'The shop is waiting for buyers.',company_storage_full:'Pick up the finished weapons to make room.'};
 const status=statuses[workshop.blockedReason];
 const reason=status?'<p class="subtle">'+status+'</p>':'';
 const pickup=WORKSHOP_ITEMS.filter(id=>workshop.companyStock[id]>0).map(id=>{
  const quantity=workshop.companyStock[id],choices=workshopTroopGroups(id,quantity);
  const assign=choices.length?'<label class="workshop-meta" for="workshop-unit-'+id+'">Issue to a troop group</label>'+
   '<select id="workshop-unit-'+id+'">'+choices.map(c=>'<option value="'+esc(c.key)+'">'+esc(c.label)+' · '+c.count+' weapons</option>').join('')+'</select>'+
   workshopButton('issue','Issue weapons',false,id,quantity):'';
  return '<article class="workshop-row"><span class="workshop-meta"><b>'+quantity+' × '+esc(ITEMS[id].name)+'</b><small>Ready for pickup</small></span>'+
   '<div class="workshop-actions">'+workshopButton('collect','Collect '+quantity,false,id,quantity)+assign+'</div></article>';
 }).join('');
 list.innerHTML='<div class="workshop-row"><span class="workshop-meta"><b>'+workshop.treasury+' denars in the smithy</b><small>'+esc(remaining)+'</small></span><span class="workshop-actions">'+
  workshopButton('addGold','Deposit 120 denars',p.gold<120)+workshopButton('addMaterials','Deposit materials',!workshopCanFund(p,{gold:0,materials:WORKSHOP_STAKE.materials}))+'</span></div>'+
  '<p class="subtle">Material deposit · '+esc(workshopMaterials(WORKSHOP_STAKE.materials))+'</p>'+
  '<div class="workshop-row"><label class="workshop-meta" for="workshopRecipe">Make</label><select id="workshopRecipe">'+options+'</select></div>'+
  '<div class="workshop-row"><label class="workshop-meta" for="workshopOutput">Send to</label><select id="workshopOutput">'+
  '<option value="market"'+(workshop.output==='market'?' selected':'')+'>Town market</option><option value="company"'+(workshop.output==='company'?' selected':'')+'>Company pickup</option></select></div>'+
  '<p class="subtle">Per weapon · '+esc(workshopMaterials(quote.materials))+' · '+quote.labor+' denars labor'+
  (workshop.output==='market'?' · '+quote.ownerSharePerSale+' denar share before costs':'')+'<br>Local stock · '+esc(stockLine)+'</p>'+reason+
  '<div class="workshop-row"><span class="workshop-meta"><b>'+Math.min(workshop.earnings,workshop.treasury).toLocaleString()+' denars to collect</b><small>'+
  workshop.producedTotal+' made · '+workshop.soldTotal+' sold</small></span><span class="workshop-actions">'+
  workshopButton('earnings','Collect proceeds',Math.min(workshop.earnings,workshop.treasury)<1)+'</span></div>'+pickup+renderForgeBatch(workshop,site);
}
function handleWorkshopAction(event){
 const button=event.target.closest?.('[data-workshop-action]');
 const control=event.type==='change'&&['workshopRecipe','workshopOutput'].includes(event.target.id);
 if(!button&&!control)return false;
 const p=state?.player,site=S[state?.currentTownId];
 if(!p||!workshopSite(site)||!smithyIsOpen(site.id)||button?.disabled)return true;
 const workshops=state.workshops,workshop=workshops[site.id];
 const before=workshop?JSON.parse(JSON.stringify(workshop)):null;
 const playerBefore={gold:p.gold,inventory:{...p.inventory},roster:p.roster,
  forge:{...p.forge,items:p.forge.items.slice()}};
 const savePrevious=()=>{
  if(before)workshops[site.id]=before;
  else delete workshops[site.id];
  Object.assign(p,playerBefore);
 };
 let result,message='';
 const action=button?.dataset.workshopAction,item=button?.dataset.workshopItem,quantity=Number(button?.dataset.workshopQuantity);
 if(action==='fund'&&!workshop&&workshopCanFund(p,WORKSHOP_STAKE)){
  result=WORKSHOPS.fund(workshops,site.id,p,WORKSHOP_STAKE,state.day);
  if(result.valid)result=WORKSHOPS.setOrder(workshops,site.id,{recipeId:'sword',output:'market'});
  message='Smithy funded in '+site.name+'. Production starts the next campaign day.';
 }else if(!workshop)return true;
 else if(control){
  result=WORKSHOPS.setOrder(workshops,site.id,{recipeId:$('workshopRecipe').value,output:$('workshopOutput').value});
  message='Workshop order updated.';
 }else if(action==='addGold'||action==='addMaterials'){
  const deposit=action==='addGold'?{gold:120,materials:{}}:{gold:0,materials:WORKSHOP_STAKE.materials};
  if(!workshopCanFund(p,deposit))return true;
  result=WORKSHOPS.fund(workshops,site.id,p,deposit);
  message=action==='addGold'?'Deposited 120 denars.':'Deposited materials.';
 }else if(action==='earnings'){
  result=WORKSHOPS.collectEarnings(workshops,site.id,p);
  message=result.valid?'Collected '+result.amount.toLocaleString()+' denars from workshop sales.':'';
 }else if(action==='issueForgeBatch'||action==='closeForgeBatch'){
  message=finishForgeBatch(workshop,action==='issueForgeBatch');
  result={valid:!!message};
 }else if((action==='collect'||action==='issue')&&WORKSHOP_ITEMS.includes(item)&&workshop.companyStock[item]===quantity&&quantity>0){
  if(action==='collect'){
   result=WORKSHOPS.collect(workshops,site.id,p,item,quantity);
   message='Collected '+quantity+' × '+ITEMS[item].name+'.';
  }else{
   const key=$('workshop-unit-'+item)?.value;
   const choice=workshopTroopGroups(item,quantity).find(c=>c.key===key);
   if(!choice)return true;
   result=WORKSHOPS.collect(workshops,site.id,p,item,choice.count);
   if(result.valid){
    p.inventory[item]-=choice.count;
    p.roster=p.roster.map(group=>{
     if(ARMORY.designKey(group.faction,group.tier,group.unitId)!==key||!stockWeaponAllowed(group,item))return group;
     const standard=kingdomLoadout(group.faction,group.tier,group.unitId);
     return {...group,members:group.members.map(member=>needsStockWeapon(member,item,standard)?
      replaceTroopGear(p,member,'issuedWeapon',item):member)};
    });
   }
   message='Issued '+choice.count+' weapons to '+choice.label+'.';
  }
 }
 if(!result?.valid){
  savePrevious();renderWorkshop(site);notify('Review the workshop’s current funds, stock, and order.');return true;
 }
 if(!saveGame(true)){
  savePrevious();renderWorkshop(site);notify('Could not save the workshop change.');return true;
 }
 log(message);notify(message);refreshUI();renderWorkshop(site);$('townWorkshopNotice').textContent=message;
 if(control)$(event.target.id).focus();
 return true;
}
function marketBowOffer(site){
 if(site?.type!=='capital')return null;
 const stock=state.player.bowMarketPurchases[site.id]!==state.day;
 const build={...FORGE.defaultBuild('bow'),limbs:'long',grip:'light',string:'waxed',finish:'balanced',name:'Border Longbow'};
 const weapon=FORGE.resolve(build);
 if(!weapon)return null;
 const base=ITEMS.bow.price+weapon.cost.gold+FORGE_MATERIALS.reduce((total,id)=>total+weapon.cost[id]*ITEMS[id].price,0);
 const price=Math.round(base*(1-.12*heroEffect('persuasion')));
 return {build,weapon,price,discount:base-price,stock,...equipmentAdvice({weapon})};
}
function renderMarketBow(site){
 const offer=marketBowOffer(site);
 if(!offer)return '';
 const {weapon,price,discount,stock,requirement,bowComparison}=offer,canBuy=stock&&state.player.gold>=price;
 return '<article class="shop-item" data-shop-kind="gear"><span class="shop-icon">🏹</span><span><b>'+esc(weapon.name)+'</b><small>'+
  (stock?'1 in stock':'Restocks tomorrow')+(discount?' · Persuasion '+signedAmount(-discount)+' denars':'')+'</small>'+
  marketGearDetails(CHAR_UI.renderGearRequirement(requirement)+CHAR_UI.renderBowComparison(bowComparison),requirement.eligible?'Compare bow':'Requirements and comparison')+
  '</span><button class="btn small" type="button" data-buy-market-bow'+(canBuy?'':' disabled')+'>Buy · '+price+'</button></article>';
}
function marketGearDetails(content,label='Compare bow'){
 return '<details class="market-gear-details"><summary>'+label+'</summary>'+content+'</details>';
}
function marketBuyQuantity(item,gold){
 return Math.min(ITEMS[item.id].resource?5:1,Math.floor(item.stock),Math.max(0,Math.floor(gold/item.price)));
}
function activeTown(){
 const site=S[state?.currentTownId];
 return site&&!$('screenTown').classList.contains('hidden')&&withinReach(state.player,site,TOWN_ENTRY_RANGE)?site:null;
}
function buyMarketBow(){
 const site=activeTown(),p=state?.player;
 if(!site)return false;
 const offer=marketBowOffer(site);
 if(!offer?.stock||p.gold<offer.price)return false;
 const recipe=FORGE.normalizeBuild(offer.build),purchased=commitSmithy('Bought '+offer.weapon.name+'.',player=>{
  player.gold-=offer.price;player.bowMarketPurchases[site.id]=state.day;
  player.forge.items.push({id:'forge:'+player.forge.nextId++,build:recipe});
  practiceHero('persuasion',7,true);
 });
 if(purchased)showTown(site.id);
 return purchased;
}
function buyItem(id){
 const it=ITEMS[id],p=state?.player,site=activeTown();if(!it||!site)return;
 const market=ensureMarket(site),item=townMarket(site.id).find(v=>v.id===id);if(!item||item.stock<1){notify('The local market is sold out.');return}
 const quantity=marketBuyQuantity(item,p.gold),total=item.price*quantity;
 if(!quantity){notify('Not enough denars.');return}
 p.gold-=total;market.stock[id]-=quantity;
 practiceHero('persuasion',7,true);
 if(state.workshops[site.id]&&WORKSHOP_ITEMS.includes(id))WORKSHOPS.recordPlayerPurchase(state.workshops,site.id,id,quantity);
 if(site.faction!==p.origin){setFactionRelation(p.origin,site.faction,factionRelation(p.origin,site.faction)+1);setFactionTension(p.origin,site.faction,factionTension(p.origin,site.faction)-1)}
 if(it.resource)grantItem(id,quantity);else if(id==='food')p.food+=8;else grantItem(id,id==='arrows'?12:id==='stones'?6:1);
 log('Bought '+(it.resource?quantity+' '+it.name.toLowerCase():it.name)+' in '+site.name+' for '+total+' denars.');
 refreshUI();saveGame(true);showTown(site.id);
}
function sellResource(id){
 const item=ITEMS[id],site=activeTown(),p=state?.player;if(!item?.resource||!site)return;
 const market=ensureMarket(site),owned=Number(p.inventory[id])||0,room=Math.max(0,market.capacity[id]-market.stock[id]);
 const quantity=Math.min(5,owned,room);if(!quantity){notify(owned?'This market has no room for more.':'You have none to sell.');return}
 const unit=marketSalePrice(site,id),total=unit*quantity;
 p.inventory[id]-=quantity;market.stock[id]+=quantity;p.gold+=total;
 practiceHero('persuasion',7,true);
 if(site.faction!==p.origin){setFactionRelation(p.origin,site.faction,factionRelation(p.origin,site.faction)+1);setFactionTension(p.origin,site.faction,factionTension(p.origin,site.faction)-1)}
 log('Sold '+quantity+' '+item.name.toLowerCase()+' in '+site.name+' for '+total+' denars.');
 refreshUI();saveGame(true);showTown(site.id);
}
function sellFood(){
 const site=activeTown(),p=state?.player;if(!site)return;
 const market=ensureMarket(site),room=(market.capacity.food||defaultMarketCapacity('food',site))-market.stock.food;
 if(p.food<8||room<1){notify(p.food<8?'You need eight provisions to sell a bundle.':'This market has no room for more provisions.');return}
 const price=marketSalePrice(site,'food');
 p.food-=8;market.stock.food++;p.gold+=price;if(site.faction!==p.origin){setFactionRelation(p.origin,site.faction,factionRelation(p.origin,site.faction)+1);setFactionTension(p.origin,site.faction,factionTension(p.origin,site.faction)-1)}log('Sold eight provisions in '+site.name+' for '+price+' denars.');
 refreshUI();saveGame(true);showTown(site.id);
}
function normalizeCampaignForge(raw){
 const items=[],ids=new Set(),troops={},rangedTroops={};
 let nextId=Number.isInteger(raw?.nextId)&&raw.nextId>0&&raw.nextId<=999999999?raw.nextId:1;
 for(const item of Array.isArray(raw?.items)?raw.items:[]){
  if(typeof item?.id!=='string'||!/^forge:[1-9]\d{0,8}$/.test(item.id)||ids.has(item.id))continue;
  const build=FORGE.normalizeBuild(item.build);
  if(!build)continue;
  items.push({id:item.id,build,...(build.version===2&&item.recovered===true?{recovered:true}:{})});
  ids.add(item.id);nextId=Math.max(nextId,Number(item.id.slice(6))+1);
 }
 for(const faction of F){
  const slots=faction.troops.map((_,tier)=>({tier})).concat(ARMORY.branchSlots(faction.id));
  for(const {tier,unitId} of slots){
   const key=ARMORY.designKey(faction.id,tier,unitId),kit=ARMORY.getLoadout(faction.id,tier,null,unitId);
   const weapon=FORGE.normalizeBuild(raw?.troops?.[key]),bow=FORGE.normalizeBuild(raw?.rangedTroops?.[key]);
   if(weapon&&weapon.category!=='bow'&&smithyBaseWeapon(kit,weapon.category))troops[key]=weapon;
   if(bow?.category==='bow'&&smithyBaseWeapon(kit,'bow'))rangedTroops[key]=bow;
  }
 }
 const validParts=new Set(regionalForgePatterns().flatMap(pattern=>pattern.parts.map(part=>part.id)));
 const learned=Array.isArray(raw?.learned)?[...new Set(raw.learned.filter(id=>validParts.has(id)))]:[];
 return {items,troops,rangedTroops,equipped:ids.has(raw?.equipped)?raw.equipped:null,nextId,learned};
}
function smithyAvailable(siteId){
 const site=S[siteId],p=state?.player;
 return !!(site&&p&&['capital','town','castle'].includes(site.type)&&state.currentTownId===site.id&&
  dist(p.x,p.y,site.x,site.y)<=TOWN_ENTRY_RANGE);
}
function smithyIsOpen(siteId){return smithyAvailable(siteId)&&!$('screenTown').classList.contains('hidden')}
function currentForgedWeapon(){
 const forge=state?.player?.forge;
 const item=forge?.items.find(item=>item.id===forge.equipped);
 return item?FORGE.resolve(item.build):null;
}
function regionalForgePatterns(){return FORGE.regionalPatterns||[]}
function patternHome(pattern){
 const indexed=S[pattern.settlementId];
 return indexed?.name===pattern.sourceName&&indexed.faction===pattern.factionId?indexed:
  S.find(site=>site.faction===pattern.factionId&&site.name===pattern.sourceName);
}
function unknownForgeParts(build){
 if(build?.version!==2)return [];
 const learned=state.player.forge.learned;
 return regionalForgePatterns().filter(pattern=>pattern.category===build.category).flatMap(pattern=>pattern.parts
  .filter(part=>build[part.slot]===part.partId&&!learned.includes(part.id)).map(part=>({...part,source:pattern.sourceName})));
}
function smithyOptions(build,siteId){
 const category=build?.category,kit=FORGE.catalogV2?.[category]||FORGE.catalog[category];
 if(!kit)return null;
 const learned=state.player.forge.learned;
 const patterns=regionalForgePatterns().filter(pattern=>pattern.category===category);
 const presets=patterns.map(pattern=>({id:pattern.id,name:pattern.name||pattern.build.name,source:pattern.sourceName,
  build:pattern.build,known:pattern.parts.every(part=>learned.includes(part.id)),local:patternHome(pattern)?.id===siteId}));
 const parts=Object.fromEntries(Object.entries(kit.parts).map(([slot,choices])=>[slot,choices.map(part=>{
  const pattern=patterns.find(pattern=>pattern.parts.some(candidate=>candidate.slot===slot&&candidate.partId===part.id));
  const regional=pattern?.parts.find(candidate=>candidate.slot===slot&&candidate.partId===part.id);
  return {id:part.id,name:part.name,known:!regional||learned.includes(regional.id),source:pattern?.sourceName,
   unlockId:regional?.id,local:!!pattern&&patternHome(pattern)?.id===siteId,
   hint:regional?'Learn at '+pattern.sourceName+' or study recovered regional gear.':''};
 })]));
 return {templates:Object.entries(kit.baseWeapons).map(([id,template])=>({id,name:template.name})),parts,presets};
}
function learnSmithyPattern(siteId,id){
 if(!smithyIsOpen(siteId))return false;
 const pattern=regionalForgePatterns().find(pattern=>patternHome(pattern)?.id===siteId&&
  (pattern.id===id||pattern.parts.some(part=>part.id===id)));
 if(!pattern)return false;
 const parts=pattern.parts.filter(part=>pattern.id===id||part.id===id).map(part=>part.id),learned=state.player.forge.learned;
 const name=pattern.parts.find(part=>part.id===id)?.name||pattern.name;
 if(parts.every(part=>learned.includes(part)))return false;
 return commitSmithy('Learned '+name+'.',p=>{
  p.forge.learned=[...new Set(learned.concat(parts))];
 });
}
function equipmentAdvice(candidate){
 const p=state.player;
 const current={itemId:p.equipment.weapon,weapon:currentForgedWeapon()};
 const requirement=EQUIPMENT_RULES.check(p.profile,candidate);
 const bow=candidate.itemId==='bow'||candidate.weapon?.category==='bow';
 return {requirement,bowComparison:bow?EQUIPMENT_RULES.compareBows(p.profile,current,candidate,{perks:p.perks}):null,
  meleeComparison:!bow&&(candidate.weapon||forgeCategory(candidate.itemId))?
   MELEE_WEAPONS.compare(p.profile,current,candidate,{perks:p.perks,specializations:p.specializations}):null};
}
function showGearAdvice(candidate){
 const {requirement,bowComparison,meleeComparison}=equipmentAdvice(candidate);
 return CHAR_UI.renderGearRequirement(requirement)+CHAR_UI.renderBowComparison(bowComparison)+CHAR_UI.renderMeleeComparison(meleeComparison);
}
function equipRequirement(candidate){
 const requirement=EQUIPMENT_RULES.check(state.player.profile,candidate);
 if(!requirement.eligible)notify(requirement.reason||'Train the required skills before equipping this weapon.');
 return requirement.eligible;
}
function smithyQuote(build,siteId,preserveQuality=false){
 const p=state?.player,recipe=FORGE.normalizeBuild(build);
 if(!recipe||!p)return null;
 const v2=recipe.version===2;
 const craftsmanship=v2?(preserveQuality?{quality:recipe.quality}:
  FORGE.qualityPreview(recipe,{smithing:p.profile.skills.smithing})):null;
 const weapon=FORGE.resolve(v2?{...recipe,quality:craftsmanship.quality}:recipe);
 if(!weapon)return null;
 const locked=unknownForgeParts(recipe),available=smithyAvailable(siteId);
 const materials=Object.fromEntries(FORGE_MATERIALS.map(id=>[id,weapon.cost[id]]));
 const gold=Math.max(1,Math.round(weapon.cost.gold*(1-.18*heroEffect('smithing'))));
 const market=v2&&available?ensureMarket(S[siteId]):null;
 const fullGold=gold+Math.ceil(FORGE_MATERIALS.reduce((sum,id)=>sum+materials[id]*(market?marketPrice(S[siteId],id):ITEMS[id].price),0)*1.5);
 const canSupply=!market||FORGE_MATERIALS.every(id=>(market.stock[id]||0)>=materials[id]);
 const buildStatus=locked.length?'Learn '+locked[0].name+' at '+locked[0].source+'.':
  !canSupply?'The local market is short on materials. You can bring your own.':'';
 return {weapon,materials,gold,fullGold,craftsmanship,buildStatus,...equipmentAdvice({weapon}),
  canMaterials:available&&!locked.length&&p.gold>=gold&&FORGE_MATERIALS.every(id=>(p.inventory[id]||0)>=materials[id]),
  canGold:available&&!locked.length&&canSupply&&p.gold>=fullGold};
}
function commitSmithy(message,apply,market=null){
 const p=state.player,forge=p.forge;
 const before={gold:p.gold,inventory:{...p.inventory},equipment:{...p.equipment},roster:p.roster,
  profile:{...p.profile,skills:{...p.profile.skills},skillXp:{...p.profile.skillXp}},statPracticeDay:{...p.statPracticeDay},
  bowMarketPurchases:{...p.bowMarketPurchases},
  forge:{...forge,items:forge.items.slice(),troops:{...forge.troops},rangedTroops:{...forge.rangedTroops}}};
 const stock=market?{...market.stock}:null;
 apply(p);
 if(!saveGame(true)){
  Object.assign(p,before);if(stock)market.stock=stock;
  notify('Could not save the equipment change.');return false;
 }
 log(message);notify(message);inspectorDirty=true;refreshUI();
 return true;
}
function craftSmithyWeapon(siteId,build,payment){
 const quote=smithyQuote(build,siteId);
 if(!smithyIsOpen(siteId)||!quote||!(payment==='materials'?quote.canMaterials:payment==='gold'&&quote.canGold)){
  notify(quote?.buildStatus||'The smithy cannot complete this order. Check your gold and materials.');return null;
 }
 const id='forge:'+state.player.forge.nextId,recipe=quote.weapon.build;
 const market=payment==='gold'&&recipe.version===2?ensureMarket(S[siteId]):null;
 const crafted=commitSmithy('Forged '+quote.weapon.name+'.',p=>{
  p.gold-=payment==='materials'?quote.gold:quote.fullGold;
  if(payment==='materials')for(const key of FORGE_MATERIALS)p.inventory[key]-=quote.materials[key];
  if(market)for(const key of FORGE_MATERIALS)market.stock[key]=Math.max(0,(market.stock[key]||0)-quote.materials[key]);
  p.forge.nextId++;p.forge.items.push({id,build:recipe});
  practiceHero('smithing',14,true);
 },market);
 return crafted?id:null;
}
function smithyTroopChoices(build){
 const field=build.category==='bow'?'rangedBuild':'meleeBuild';
 return state.player.roster.flatMap((group,groupIndex)=>{
  const loadout=kingdomLoadout(group.faction,group.tier,group.unitId);
  const baseWeapon=memberWeaponBase(build,loadout);
  if(!baseWeapon)return [];
  const weapon=FORGE.resolve(build,{baseWeapon});
  const needsTraining=EQUIPMENT_RULES.check(null,{weapon}).requirements.length>0;
  return group.members.flatMap((member,slot)=>{
   const current=FORGE.resolve(member[field],{baseWeapon});
   if(current?.id===weapon.id||needsTraining&&!EQUIPMENT_RULES.check(troopCharacter(group,slot,loadout),{weapon}).eligible)return [];
   return [{id:String(member.id),name:'Soldier '+member.id+' · '+troopName(group),groupIndex,slot,field}];
  });
 });
}
function batchTroopChoices(build){
 const choices=new Map(),weapon=FORGE.resolve(build);
 if(!weapon)return [];
 for(const group of state.player.roster){
  const kit=kingdomLoadout(group.faction,group.tier,group.unitId);
  if(kit.weapon!==build.baseWeapon)continue;
  const id=ARMORY.designKey(group.faction,group.tier,group.unitId);
  const count=group.members.filter(member=>FORGE.resolve(member.meleeBuild)?.id!==weapon.id).length;
  if(count)choices.set(id,{id,name:troopName(group),count:(choices.get(id)?.count||0)+count});
 }
 return [...choices.values()];
}
function queueSmithyBatch(siteId,id,kitId){
 if(!canManageHolding()||!smithyIsOpen(siteId)||!workshopSite(S[siteId]))return false;
 const workshop=WORKSHOPS.get(state.workshops,siteId),p=state.player;
 const build=p.forge.items.find(item=>item.id===id)?.build;
 if(build?.version!==2||unknownForgeParts(build).length){
  notify('Learn this weapon’s parts before ordering a batch.');return false;
 }
 const choice=batchTroopChoices(build).find(entry=>entry.id===kitId),previousStatus=workshop?.blockedReason;
 if(!choice||!WORKSHOPS.queueForgeBatch(workshop,{build,kitId,quantity:choice.count}))return false;
 if(!saveGame(true)){
  workshop.forgeBatch=null;workshop.blockedReason=previousStatus;notify('Could not save your workshop order.');return false;
 }
 const message='Ordered '+choice.count+' weapons for '+choice.name+'.';
 log(message);notify(message);setTownView('market',true);setTownMarketView('workshop');renderWorkshop(S[siteId]);
 $('townWorkshopNotice').textContent=message;
 return true;
}
function finishForgeBatch(workshop,issue){
 const batch=workshop.forgeBatch,p=state.player;
 if(issue&&!canManageHolding())return '';
 if(!batch||issue&&batch.ready!==batch.quantity)return '';
 const build=batch.build,weapon=FORGE.resolve(build);
 let remaining=batch.ready;
 if(issue&&remaining){
  p.roster=p.roster.map(group=>{
   if(ARMORY.designKey(group.faction,group.tier,group.unitId)!==batch.kitId||
    kingdomLoadout(group.faction,group.tier,group.unitId).weapon!==build.baseWeapon)return group;
   const members=group.members.map(member=>{
    if(!remaining||FORGE.resolve(member.meleeBuild)?.id===weapon.id)return member;
    remaining--;return replaceTroopGear(p,member,'meleeBuild',build);
   });
   return {...group,members};
  });
 }
 for(let i=0;i<remaining;i++)stashForgedWeapon(p,build);
 workshop.forgeBatch=null;workshop.blockedReason='idle';
 const issued=batch.ready-remaining;
 return [issued?'Issued '+issued+' × '+weapon.name:'',remaining?'Collected '+remaining+' × '+weapon.name:'']
  .filter(Boolean).join(' · ')||'Custom workshop order cancelled.';
}
function smithyInventory(siteId){
 const p=state?.player;
 if(!p)return [];
 const available=smithyAvailable(siteId);
 const crafted=p.forge.items.map(({id,build,recovered})=>{
  const weapon=FORGE.resolve(build),equipped=p.forge.equipped===id;
  const salvage=Object.fromEntries(FORGE_MATERIALS.filter(key=>weapon.cost[key]>=2).map(key=>[key,Math.floor(weapon.cost[key]/2)]));
  const cost=smithyQuote(build,siteId,true),unknown=recovered?unknownForgeParts(build)[0]:null;
  const workshop=available&&WORKSHOPS.get(state.workshops,siteId);
  const canBatch=available&&canManageHolding()&&build.version===2;
  const hasUnknown=canBatch&&unknownForgeParts(build).length>0;
  const batchChoices=canBatch&&workshop&&!workshop.forgeBatch&&!hasUnknown?batchTroopChoices(build):[];
  const batchHint=!canBatch||batchChoices.length?'':hasUnknown?'Learn its parts to order copies.':
   !workshopSite(S[siteId])?'Batch orders are available at town and capital workshops.':
   !workshop?'Fund a workshop in the Market to order a batch.':
   workshop.forgeBatch?'This workshop already has a batch in progress.':'No compatible soldiers need this weapon.';
  const canIssue=available&&canManageHolding()&&!equipped&&build.version!==2;
  const troopChoices=canIssue?smithyTroopChoices(build):[];
  return {id,name:weapon.name,quantity:1,crafted:true,weapon,equipped,
   requirement:cost.requirement,bowComparison:equipped?null:cost.bowComparison,meleeComparison:equipped?null:cost.meleeComparison,
   craftsmanship:cost.craftsmanship,canEquip:!equipped&&cost.requirement.eligible,
   studiable:!!unknown&&!equipped,studyName:unknown?.name,batchChoices,batchHint,
   sellPrice:Math.floor(cost.fullGold*.42),salvage,troopChoices,
   issueHint:canIssue&&!troopChoices.length?'No eligible soldier needs this weapon.':''};
 });
 const stock=Object.entries(FORGE_GEAR_SALVAGE).filter(([id])=>p.inventory[id]>=1).map(([id,salvage])=>{
  const item=ITEMS[id];
  return {id,name:item.name,quantity:p.inventory[id],crafted:false,equipped:false,canEquip:!item.lootOnly,...equipmentAdvice({itemId:id}),
   sellPrice:Math.floor(item.price*.42),salvage,troopChoices:[]};
 });
 return crafted.concat(stock);
}
function equipSmithyWeapon(id){
 const p=state?.player;
 if(!p)return false;
 const forged=p.forge.items.find(item=>item.id===id);
 if(forged){
  if(p.forge.equipped===id)return false;
  const weapon=FORGE.resolve(forged.build);
  if(!weapon||!equipRequirement({weapon}))return false;
  return commitSmithy('Equipped '+weapon.name+'.',p=>{
   if(p.equipment.weapon)grantItem(p.equipment.weapon);
   p.equipment.weapon=null;p.forge.equipped=id;
  });
 }
 const item=Object.hasOwn(ITEMS,id)?ITEMS[id]:null;
 if(!item?.slot||item.lootOnly||!(p.inventory[id]>=1)||!equipRequirement({itemId:id}))return false;
 return commitSmithy('Equipped '+item.name+'.',p=>{
  const slot=item.slot,old=p.equipment[slot];
  p.inventory[id]--;
  if(old)grantItem(old);
  p.equipment[slot]=id;
  if(slot==='weapon')p.forge.equipped=null;
 });
}
function removeSmithyGear(p,row){
 if(row.crafted)p.forge.items=p.forge.items.filter(item=>item.id!==row.id);
 else p.inventory[row.id]--;
}
function processSmithyGear(siteId,id,action){
 if(!smithyIsOpen(siteId)||!['sell','salvage','study'].includes(action))return false;
 const row=smithyInventory(siteId).find(item=>item.id===id&&!item.equipped);
 if(!row||action==='salvage'&&!Object.keys(row.salvage).length)return false;
 if(action==='study'){
  const part=row.studiable&&unknownForgeParts(row.weapon.build)[0];
  if(!part)return false;
  return commitSmithy('Studied '+part.name+' from '+row.name+'.',p=>{
   removeSmithyGear(p,row);p.forge.learned=p.forge.learned.concat(part.id);practiceHero('smithing',12,true);
  });
 }
 const gain=action==='sell'?row.sellPrice+' denars':Object.entries(row.salvage).map(([key,value])=>value+' '+key).join(', ');
 return commitSmithy((action==='sell'?'Sold ':'Salvaged ')+row.name+' for '+gain+'.',p=>{
  removeSmithyGear(p,row);
  if(action==='sell')p.gold+=row.sellPrice;
  else for(const [key,value] of Object.entries(row.salvage))grantItem(key,value);
 });
}
function issueSmithyWeapon(siteId,id,soldierId){
 if(!canManageHolding()||!smithyIsOpen(siteId))return false;
 const forge=state.player.forge;
 const item=forge.equipped!==id&&forge.items.find(entry=>entry.id===id);
 if(!item||item.build.version===2)return false;
 const choice=smithyTroopChoices(item.build).find(entry=>entry.id===soldierId);
 if(!choice)return false;
 return commitSmithy('Issued one '+FORGE.resolve(item.build).name+' to '+choice.name+'.',p=>{
  const group=p.roster[choice.groupIndex],members=group.members.slice();
  members[choice.slot]=replaceTroopGear(p,members[choice.slot],choice.field,item.build);
  p.roster=p.roster.slice();p.roster[choice.groupIndex]={...group,members};
  p.forge.items=p.forge.items.filter(entry=>entry.id!==id);
 });
}
function buildGranary(id){
 const site=S[id],p=state?.player;if(!site||!p)return;
 const project=state.settlementProjects[id]||{};
 if(project.granary){notify('This settlement already has a granary.');return}
 const cost={gold:180,timber:8,iron:3,tools:4};
 if(p.gold<cost.gold||p.inventory.timber<cost.timber||p.inventory.iron<cost.iron||p.inventory.tools<cost.tools){
  notify('A granary needs 180 denars, 8 timber, 3 iron and 4 tools.');return;
 }
 p.gold-=cost.gold;p.inventory.timber-=cost.timber;p.inventory.iron-=cost.iron;p.inventory.tools-=cost.tools;
 state.settlementProjects[id]={...project,granary:true};
 const market=ensureMarket(site);market.stock.grain=Math.min(market.capacity.grain,market.stock.grain+12);
 market.stock.food=Math.min(market.capacity.food||defaultMarketCapacity('food',site),market.stock.food+3);
 log('Built a granary in '+site.name+'. Grain stores now hold more and provisions reach the market faster.');
 notify('Granary built · larger grain stores and more provisions.');saveGame(true);showTown(id);
}function contractOffers(townId){
 const town=S[townId];if(!town)return[];const day=state.day;
 const destinations=S.filter(s=>s.id!==townId).sort((a,b)=>dist(town.x,town.y,a.x,a.y)-dist(town.x,town.y,b.x,b.y));
 const landmark=(W.landmarks||[]).filter(a=>!state.visitedLandmarks.includes(a.id)).sort((a,b)=>dist(town.x,town.y,a.x,a.y)-dist(town.x,town.y,b.x,b.y))[0]||W.landmarks?.[0];
 const target=state.parties.filter(p=>p.active&&p.kind==='bandit').sort((a,b)=>dist(town.x,town.y,a.x,a.y)-dist(town.x,town.y,b.x,b.y))[0];
 const destination=destinations[(townId*7+day)%Math.max(1,destinations.length)]||town;
 return[
  {id:'courier-'+townId+'-'+day,type:'courier',title:'Rider’s dispatch',description:'Carry a sealed message to '+destination.name+'.',destinationId:destination.id,reward:80+Math.round(dist(town.x,town.y,destination.x,destination.y)/45),xp:35,faction:destination.faction},
  {id:'survey-'+townId+'-'+day,type:'survey',title:'Survey the old roads',description:landmark?'Explore '+landmark.name+'.':'Explore any landmark.',landmarkId:landmark?.id??null,reward:75,xp:45,faction:town.faction},
  {id:'bounty-'+townId+'-'+day,type:'bounty',title:'Roadside bounty',description:target?'Defeat the outlaw band near '+W.closestSettlement(target.x,target.y).name+'.':'Defeat an outlaw party on the roads.',partyId:target?.id,reward:120+(target?.strength||6)*14,xp:55,faction:town.faction}
 ].map(offer=>({...offer,houseId:localHouse(town).id}));
}
function renderTownContracts(townId){
 const active=state.player.activeContracts,offers=contractOffers(townId),completed=new Set(state.completedContracts||[]);
 const current=active.map(c=>'<article class="contract-card active"><div><b>📜 '+esc(c.title)+'</b><small>'+esc(c.description)+' · Reward '+c.reward+' denars</small></div><button class="btn small" type="button" data-contract-cancel="'+esc(c.id)+'">Abandon</button></article>').join('');
 const board=offers.map(c=>{const claimed=completed.has(c.id),already=active.some(a=>a.id===c.id),full=active.length>=3;
  return '<article class="contract-card"><div><b>'+esc(c.title)+'</b><small>'+esc(c.description)+' · '+c.reward+' denars · +8 '+esc(HOUSES[c.houseId].name)+' favor</small></div><button class="btn small" data-contract-accept="'+esc(c.id)+'" '+(claimed||already||full?'disabled':'')+'>'+(claimed?'Claimed':already?'Accepted':full?'Party full':'Accept')+'</button></article>'
 }).join('');
 return '<div class="smallcaps">ACTIVE CONTRACTS · '+active.length+'/3</div>'+(current||'<p class="subtle">No contracts underway.</p>')+'<div class="smallcaps contract-board-title">AVAILABLE WORK</div>'+board;
}
function acceptContract(contractId,townId){
 const p=state.player;if(p.activeContracts.length>=3){notify('Your company can carry three contracts at a time.');return}
 const offer=contractOffers(townId).find(c=>c.id===contractId);
 if(!offer||(state.completedContracts||[]).includes(contractId)||p.activeContracts.some(c=>c.id===contractId))return;
 p.activeContracts.push(offer);log('Accepted contract: '+offer.title+'.');saveGame(true);refreshUI();showTown(townId);
}
function abandonContract(contractId){
 const active=state.player.activeContracts;
 const index=active.findIndex(contract=>contract.id===contractId);
 if(index<0)return;
 const [contract]=active.splice(index,1);
 log('Abandoned contract: '+contract.title+'.');
 showTown(state.currentTownId);refreshUI();saveGame(true);
 notify('Contract abandoned.');
}
function closeUnavailableBounties(){
 const p=state.player,active=p.activeContracts;
 const remaining=active.filter(contract=>contract.type!=='bounty'||contract.partyId==null||
  state.parties.some(party=>party.id===contract.partyId&&party.kind==='bandit'&&party.active));
 const count=active.length-remaining.length;
 if(!count)return false;
 p.activeContracts=remaining;
 const notice=count===1?'Bounty closed. The target is gone.':count+' bounties closed. Their targets are gone.';
 log(notice);notify(notice);return true;
}
function completeContract(contractId){
 const p=state.player,index=p.activeContracts.findIndex(c=>c.id===contractId);if(index<0)return;
 const c=p.activeContracts.splice(index,1)[0];p.gold+=c.reward;grantXP(c.xp);p.renown+=1;
 const issuingSite=S[Number(String(c.id).split('-')[1])];
 const house=HOUSES[c.houseId]||(issuingSite?localHouse(issuingSite):null);
 if(house)p.houseFavor[house.id]=Math.min(100,houseFavor(house)+8);
 if(Number.isInteger(c.faction)){changeStanding(c.faction,5);if(c.faction!==p.origin){setFactionRelation(p.origin,c.faction,factionRelation(p.origin,c.faction)+2);setFactionTension(p.origin,c.faction,factionTension(p.origin,c.faction)-2)}}
 state.completedContracts=state.completedContracts||[];state.completedContracts.push(c.id);
 log('Contract complete: '+c.title+'. +'+c.reward+' denars, +'+c.xp+' XP.');notify('Contract complete · '+c.title+' · +'+c.reward+' denars');
}
function equipItem(id){
 if(equipSmithyWeapon(id))showCharacter();
}
function improveStat(name){
 const p=state?.player;
 if(!p||p.statPoints<1||!Object.hasOwn(STATS.ATTRIBUTES,name)||p.stats[name]>=STATS.MAX_ATTRIBUTE)return;
 p.stats[name]++;p.statPoints--;
 log('Improved '+name+'.');saveGame(true);refreshUI();showCharacter();
}
function chooseSpecialization(id){
 const p=state.player,previous=p.specializations;
 const next=SPECIALIZATIONS.select(p.profile,previous,id);
 if(!next){notify('This specialization is unavailable.');return}
 p.specializations=next;
 if(!saveGame(true)){p.specializations=previous;notify('Could not save your specialization.');return}
 log('You chose a new combat specialization.');
 showCharacter();
}
function renderSpecializations(p){
 const rows=SPECIALIZATIONS.choices(p.profile,p.specializations);
 return '<details class="eventbox"'+(rows.some(row=>!row.chosen&&p.profile.skills[row.skill]>=row.required)?' open':'')+
  '><summary>Combat specializations</summary>'+rows.map(row=>{
   const value=p.profile.skills[row.skill],available=value>=row.required;
   return '<div class="section-caption">'+esc(STATS.SKILLS[row.skill])+' '+value+' / '+row.required+'</div>'+
    row.choices.map(perk=>'<article class="perk-card"><div><b>'+esc(perk.name)+'</b><small>'+esc(perk.description)+
     '</small></div><button class="btn small" type="button" data-specialization="'+esc(perk.id)+'"'+
     (row.chosen||!available?' disabled':'')+'>'+(row.chosen===perk.id?'Chosen':row.chosen?'Closed':available?'Choose':'Locked')+
     '</button></article>').join('');
  }).join('')+'</details>';
}
function learnPerk(id){
 const p=state?.player;if(!p||p.perkPoints<1||!PERKS[id]||p.perks.includes(id))return;
 p.perkPoints--;p.perks.push(id);log('Learned the '+PERKS[id].name+' perk.');
 notify('Perk learned · '+PERKS[id].name);saveGame(true);refreshUI();showCharacter();
}
function promotionOptions(index){
 const p=state.player,g=p.roster[index];
 if(!canManageHolding()||!g||g.designId||g.tier>=2)return [];
 const {ready,trainingNeeded}=partyGroupStatus(g),tier=g.tier+1,unitCost=PROMOTION_PRICE[g.tier];
 const max=Math.min(ready,Math.floor(p.gold/unitCost)),wageChange=TROOP_WAGES[tier]-TROOP_WAGES[g.tier];
 const reason=!ready?'Needs healthy troops with '+trainingNeeded+' training':!max?'Not enough denars':'';
 return ARMORY.promotionPaths(g.faction,g.tier,g.unitId).map(id=>{
  const loadout=kingdomLoadout(g.faction,tier,id);
  return {id,name:loadout.name,role:loadout.role,loadout,unitCost,wageChange,ready,max,trainingNeeded,reason};
 });
}
function upgradeRoster(index,quantity=1,optionId){
 const p=state.player,g=p.roster[index],options=promotionOptions(index);
 const option=options.find(o=>o.id===(optionId??options[0]?.id));
 const number=Number(quantity);
 if(!option||!Number.isInteger(number)||number<1||number>option.max){
  notify(option?.reason||'Choose an available promotion quantity.');return false;
 }
 const healthy=g.count-g.wounded,transfers=[];
 for(let slot=healthy-1;slot>=0&&transfers.length<number;slot--){
  if(g.training[slot]<option.trainingNeeded)continue;
  g.training.splice(slot,1);
  const member=g.members.splice(slot,1)[0];
  const nextGroup={faction:g.faction,tier:g.tier+1,unitId:option.id};
  if(member.issuedWeapon&&!stockWeaponAllowed(nextGroup,member.issuedWeapon)){
   grantItem(member.issuedWeapon);delete member.issuedWeapon;
  }
  for(const field of ['meleeBuild','rangedBuild']){
   const build=member[field];
   if(build&&!memberWeaponBase(build,option.loadout)){
    stashForgedWeapon(p,build);delete member[field];
   }
  }
  transfers.unshift(member);
 }
 g.count-=number;
 addHealthyTroops(g.faction,g.tier+1,option.id==='standard'?undefined:option.id,number,transfers);
 p.roster=p.roster.filter(group=>group.count>0);
 p.gold-=number*option.unitCost;
 log('Promoted '+number+' troops into '+option.name+'.');
 notify('Promoted '+number+' · '+option.name);refreshUI();saveGame(true);return true;
}
function openEncounter(party,resumeFollow=false){
 if(!state||!party?.active||menuOpen||!withinReach(state.player,party,PARTY_ENCOUNTER_RANGE))return;
 state.interruptedFollowId=resumeFollow&&state.followPartyId!==party.id?state.followPartyId:null;
 state.followPartyId=null;state.path=[];state.pathIndex=0;state.targetSettlement=null;state.targetLandmark=null;
 if(party.kind!=='bandit')state.escortPartyId=null;
 selected={type:'party',id:party.id};inspectorDirty=true;
 const kind=party.kind,profile=kind==='bandit'?banditProfile(party):null;
 const banditInfo=$('encounterBanditInfo'),camp=profile?banditCampForParty(party.id):null;
 const leader=partyLeader(party,camp);
 banditInfo.hidden=!leader;
 banditInfo.innerHTML=leader?'<b>'+esc(leader.name)+'</b>'+
  (profile?'<small>'+esc((camp?'Level '+camp.level+' · ':'')+profile.name+' · '+profile.tacticalSpecialties.join(', '))+'</small>':'')+
  CHAR_UI.renderCharacterSummary(leader.profile):'';
 const noble=state.nobleParties.get(party.id);
 const mission=CORRIDORS.mission(state.corridor,party.id);
 $('encounterNobleDetails').hidden=!noble;
 $('encounterNobleRoads').hidden=!noble;
 const family=$('encounterTravelingFamily'),guests=noble?.dependents||[];
 family.hidden=!guests.length;
 $('encounterFamilyActions').innerHTML=guests.map(person=>'<button class="btn small" type="button" data-encounter-person="'+esc(person.id)+
  '" aria-label="Speak to '+esc(person.name)+'">'+esc(person.name)+'</button>').join('');
 for(const id of ['encounterRoster','encounterTrade','encounterDeploy','encounterFight'])$(id).hidden=!!noble;
 if(mission){$('encounterDeploy').hidden=true;$('encounterFight').hidden=true}
 $('encounterTalk').textContent=noble?'Speak':'💬 Speak to their leader';
 $('encounterName').textContent=partyName(party);
 if(noble){
  const house=HOUSES[noble.houseId],person=state.people.get(noble.personId);
  const guards=party.strength-1;
  $('encounterIntro').textContent=person.name+(guards?' rides with '+guards+(guards===1?' guard.':' guards.'):
   guests.length?' travels with family.':' rides alone.');
  $('encounterNobleRole').textContent=nobleRole(person)+' · '+house.name;
  $('encounterNobleStatus').textContent=nobleActivity(noble);
  $('encounterNobleFavor').textContent=houseFavor(house)+' / 16';
  $('encounterDialogue').textContent=guards?'The escort makes room for you to speak.':person.name+' stops to speak.';
  openModal('screenEncounter');
  return;
 }
 $('encounterIntro').textContent=kind==='bandit'?
  'Armed outlaws block your road. They eye your company and await your decision.':
  kind==='caravan'?'A merchant caravan slows. Its guards watch your approach.':
  'A column of soldiers halts beneath its banners. Their captain awaits you.';
 $('encounterOwnCount').textContent=rosterCount()+' troops · '+state.player.name;
 const healthyTroops=state.player.roster.reduce((n,g)=>n+g.count-g.wounded,0);
 $('encounterOwnDetail').textContent='Hero '+state.player.hp+'% · '+healthyTroops+' fit'+
  (healthyTroops>MAX_DEPLOYED?' · '+MAX_DEPLOYED+' field places':!healthyTroops?' · Hero only':'')+
  (state.player.hp<=35?' · Rest at an inn to heal.':'');
 $('encounterEnemyCount').textContent=party.strength+' '+(kind==='bandit'?'outlaws':kind==='caravan'?'travelers':'soldiers');
 $('encounterEnemyDetail').textContent=kind==='bandit'?'Hostile raiders':
  F[party.faction].name+' · '+(kind==='patrol'?'Guarding the realm':'Trading goods');
 $('encounterDialogue').innerHTML='<b>The party stops before you.</b><p>You can speak, trade, fight or leave. The choice is yours.</p>';
 $('encounterTrade').disabled=kind==='bandit';
 $('encounterTrade').textContent=kind==='caravan'?'🪙 Buy caravan provisions':'📜 Ask for news';
 if(mission?.kind==='shipment'){
  $('encounterIntro').textContent='Duskford’s grain convoy is carrying '+mission.quantity+' grain to Redmarsh.';
  $('encounterDialogue').textContent='Escort the convoy to Redmarsh. Help drive off raiders if they approach.';
  $('encounterTrade').textContent='Escort to Redmarsh';
 }else if(mission?.kind==='patrol')$('encounterIntro').textContent='Valecrown sent '+party.strength+' guards along the supply road.';
 openModal('screenEncounter');
}
function localBattleTerrain(origin,opponent){
 const size=13,span=W.TILE*20;
 const centerX=(origin.x+opponent.x)*.5,centerY=(origin.y+opponent.y)*.5;
 const left=centerX-span*.5,top=centerY-span*.5;
 const normalize=point=>({x:+((point.x-left)/span).toFixed(4),y:+((point.y-top)/span).toFixed(4)});
 const inside=(point,margin=0)=>point.x>=left-margin&&point.x<=left+span+margin&&
  point.y>=top-margin&&point.y<=top+span+margin;
 const localPaths=paths=>{
  const visible=[];
  const margin=W.TILE*3;
  for(const {points,bounds} of paths){
   if(bounds&&(bounds.maxX<left-margin||bounds.minX>left+span+margin||
      bounds.maxY<top-margin||bounds.minY>top+span+margin))continue;
   let run=[];
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(Math.min(a.x,b.x)<=left+span+margin&&Math.max(a.x,b.x)>=left-margin&&
       Math.min(a.y,b.y)<=top+span+margin&&Math.max(a.y,b.y)>=top-margin){
     if(!run.length)run.push(normalize(a));
     run.push(normalize(b));
    }else if(run.length){
     visible.push(run);
     run=[];
    }
   }
   if(run.length)visible.push(run);
  }
  return visible;
 };
 const cells=Array.from({length:size*size},(_,i)=>{
  const x=clamp(left+i%size/(size-1)*span,0,W.WIDTH-1);
  const y=clamp(top+Math.floor(i/size)/(size-1)*span,0,W.HEIGHT-1);
  const tile=W.tileAt(x,y);
  const tier=W.roadTier[W.tileIndex(Math.floor(x/W.TILE),Math.floor(y/W.TILE))];
  return [+tile.e.toFixed(4),+tile.m.toFixed(4),tile.kind,tier||0];
 });
 const crossings=[
  ...W.bridgePoints.map(point=>({x:point.x,y:point.y,kind:'bridge'})),
  ...W.landmarks.filter(place=>place.kind==='ford')
 ].filter(point=>inside(point,W.TILE)).map(point=>({...normalize(point),kind:point.kind}));
 return {size,span,cells,crossings,theme:W.tileAt(centerX,centerY).kind,
  bearing:Math.atan2(opponent.y-origin.y,opponent.x-origin.x),
  separation:Math.hypot(opponent.x-origin.x,opponent.y-origin.y),
  rivers:localPaths(W.riverPaths),roads:localPaths(W.roadSegments)};
}
function launchCampaignBattle(party,deploymentPlanner=false){
 if(!party?.active||!state)return;
 const troops=[],siege=party.siege,roster=siege?holdingBattleRoster(siege.mode):state.player.roster;
 for(let groupIndex=0;groupIndex<roster.length;groupIndex++){
  const g=roster[groupIndex],n=Math.max(0,g.count-(g.wounded||0));
  const groupLoadout=kingdomLoadout(g.faction,g.tier,g.unitId);
  for(let slot=0;slot<n&&troops.length<MAXPARTY;slot++){
   const loadout=memberBattleLoadout(g,g.members[slot],groupLoadout);
   troops.push({groupIndex,slot,memberId:g.members[slot].id,faction:g.faction,tier:g.tier,unitId:g.unitId,
    ...(g.designId?{combatTier:Math.floor((DESIGNS.get(state.player.holding.designs,g.designId)?.tier-1)/2)}:{}),
    loadout,profile:troopCharacter(g,slot,loadout)});
  }
 }
 const sessionId='battle-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1e7).toString(36);
 const battlePoint=party.campAssaultId!=null||siege?party:state.player;
 const tile=W.tileAt(battlePoint.x,battlePoint.y);
 const tileX=Math.floor(battlePoint.x/W.TILE),tileY=Math.floor(battlePoint.y/W.TILE);
 const battleSeed=Math.floor(W.hash(Math.floor(tileX/3),Math.floor(tileY/3))*50);
 const terrainRoad=W.roadTier[W.tileIndex(tileX,tileY)]||0;
 const terrainApproach=Math.sign(party.y-state.player.y);
  const camp=party.campAssaultId!=null?CAMPS.lookup(state.hideouts,party.campAssaultId):banditCampForParty(party.id);
 const opposingLeader=partyLeader(party,camp);
 const session={status:'active',sessionId,partyId:party.id,kind:party.kind,
  ...(siege?{siege}:{}),
  heroProfile:state.player.profile,specializations:state.player.specializations,
  enemyCommanderProfile:opposingLeader?.profile,enemyCommanderName:opposingLeader?.name,
  ...(party.kind==='bandit'?{banditProfileId:banditProfile(party).id,banditCampLevel:camp?.level||1,
   banditName:party.campAssaultId!=null?camp?.name:partyName(party),banditSeed:state.hideouts.seed+'-'+party.id,campAssaultId:party.campAssaultId}:{}),
  faction:party.faction,enemyCount:Math.min(MAX_DEPLOYED,party.strength),
   playerName:state.player.name,heroHealth:state.player.hp,playerMorale:state.player.morale,level:state.player.level,troops,
   equipment:state.player.equipment,heroWeapon:currentForgedWeapon(),inventory:state.player.inventory,stats:state.player.stats,perks:state.player.perks,
   terrainKind:tile.kind,terrainRoad,terrainApproach,terrainContext:localBattleTerrain(state.player,party),battleX:battlePoint.x,battleY:battlePoint.y,mapSeed:battleSeed,
   deploymentPool:true,deploymentPlanner};
 const previousBattle=state.pendingBattleId;
 try{localStorage.setItem('ua-campaign-battle-session-v1',JSON.stringify(session))}
 catch(e){notify('Could not open battle. Please allow local browser storage.');return}
 state.pendingBattleId=sessionId;
 state.lastEncounter=state.day+state.hour/24;
 state.followPartyId=null;state.path=[];state.pathIndex=0;
 if(!saveGame(true)){
  state.pendingBattleId=previousBattle;
  try{localStorage.removeItem('ua-campaign-battle-session-v1')}catch(e){}
  notify('Browser storage is needed for campaign battles.');return;
 }
 window.location.href='campaign-battle.html?campaign=1&v=4.34'+(deploymentPlanner?'&deploy=1':'');
}
function skirmish(id,deploymentPlanner=false){
 const party=state?.parties.find(p=>p.id===id&&p.active);
 if(!party||party.kind==='noble'||CORRIDORS.mission(state.corridor,id))return;
 if(!withinReach(state.player,party,155)){followParty(id);return}
 launchCampaignBattle(party,deploymentPlanner);
}
function applyTroopBattleResult(result,session,roster=state.player.roster){
 const reported=new Map();
 const snapshot=session?.sessionId===result.sessionId&&Array.isArray(session?.troops)?session.troops:null;
 const eligible=new Map(),launched=snapshot&&new Map(snapshot.filter(Boolean).map(t=>[t.groupIndex+':'+t.slot,t]));
 // Without a matching legacy snapshot, the original launch order was limited to 50 fit slots.
 let remaining=launched?MAXPARTY:MAX_DEPLOYED;
 for(const [groupIndex,group] of roster.entries()){
  const count=Math.min(remaining,group.count-group.wounded);
  for(let slot=0;slot<count;slot++){
   const key=groupIndex+':'+slot;
   const source=launched?.get(key);
   if(!launched||(source&&source.faction===group.faction&&source.tier===group.tier&&source.unitId===group.unitId&&
      (source.memberId==null||source.memberId===group.members[slot].id)))
    eligible.set(key,group);
  }
  remaining-=count;
 }
 for(const fighter of result.entries){
  if(reported.size>=MAX_DEPLOYED)break;
  if(!Number.isInteger(fighter?.groupIndex)||!Number.isInteger(fighter.slot)||fighter.slot<0)continue;
  const key=fighter.groupIndex+':'+fighter.slot,group=eligible.get(key);
  if(!group||reported.has(key)||!['standing','escaped','incapacitated','killed','surrendered'].includes(fighter.result))continue;
  if(fighter.memberId!=null&&fighter.memberId!==group.members[fighter.slot].id)continue;
  if((fighter.faction!=null&&fighter.faction!==group.faction)||(fighter.tier!=null&&fighter.tier!==group.tier)||
     (fighter.unitId!=null&&fighter.unitId!==group.unitId))continue;
  reported.set(key,fighter);
 }
 const casualties={killed:0,wounded:0,survivors:0,trained:0};
 for(const [groupIndex,group] of roster.entries()){
  const healthy=[],wounded=[],healthyMembers=[],woundedMembers=[];
  const fitCount=group.count-group.wounded,threshold=trainingThreshold(group);
  for(let slot=0;slot<fitCount;slot++){
   const fighter=reported.get(groupIndex+':'+slot),old=group.training[slot],member=group.members[slot];
   if(!fighter){healthy.push(old);healthyMembers.push(member);continue}
   if(fighter.result==='killed'||fighter.result==='surrendered'){casualties.killed++;continue}
   const engaged=fighter.engaged===true||(fighter.engaged==null&&result.winner==='friend');
   const earned=!engaged||result.winner==='retreat'?0:result.winner==='friend'&&fighter.result!=='escaped'?2:1;
   const training=Math.min(threshold,old+earned);
   if(training>old)casualties.trained++;
   if(earned)member.service=Math.min(36,member.service+earned);
   if(fighter.result==='incapacitated'){
    wounded.push(training);woundedMembers.push(member);casualties.wounded++;
   }else{healthy.push(training);healthyMembers.push(member);casualties.survivors++}
  }
  wounded.push(...group.training.slice(fitCount));
  woundedMembers.push(...group.members.slice(fitCount));
  group.training=healthy.concat(wounded);group.members=healthyMembers.concat(woundedMembers);
  group.count=group.training.length;group.wounded=wounded.length;
 }
 return casualties;
}
function clearBattleRecords(){
 try{
  localStorage.removeItem('ua-campaign-battle-result-v1');
  localStorage.removeItem('ua-campaign-battle-session-v1');
 }catch(e){}
}
function consumeSiegeResult(result,session){
 const p=state.player,h=p.holding,mode=session?.siege?.mode;
 if(session?.sessionId!==result.sessionId||session.partyId!==HOLD.partyId||result.partyId!==HOLD.partyId||
    session.siege?.siteId!==HOLD.siteId||result.siege?.siteId!==HOLD.siteId||result.siege.mode!==mode||
    result.siege.breached!==(session.siege.breached===true)||
    !(mode==='assault'&&h.charter&&!h.owned||mode==='defend'&&h.owned&&!h.defended&&state.day>=h.defenseDay))return false;
 const previousPlayer=JSON.stringify(p),roster=holdingBattleRoster(mode),defense=mode==='defend';
 const casualties=applyTroopBattleResult(result,session,roster);
 p.roster=p.roster.filter(group=>group.count>0);
 h.garrison=h.garrison.filter(group=>group.count>0);
 if(defense)h.militia=roster.at(-1).count-roster.at(-1).wounded;
 state.pendingBattleId=null;
 p.hp=clamp(Math.round(100*result.heroHp/result.heroMaxHp),14,100);
 for(const [item,spent] of [['arrows',result.heroAmmoSpent],['stones',result.stonesSpent]]){
  if(Number.isFinite(spent))p.inventory[item]=Math.max(0,(p.inventory[item]||0)-Math.max(0,Math.floor(spent)));
 }
 const won=result.winner==='friend';
 p.morale=clamp(p.morale+(won?5:-5)-casualties.killed*2-casualties.wounded,0,100);
 let reason='';
 const site=S[HOLD.siteId];
 if(won){
  if(defense){
   h.defended=true;h.defenseDay=null;
   reason='The counterattack was repelled. '+site.name+' remains yours.';
  }else{
   h.owned=true;h.preparedAt=null;h.defenseDay=state.day+3;h.defended=false;
   if(!h.established){
    h.established=true;h.provisions=24;h.treasury=180;h.militia=6;
    h.stock.spear=(h.stock.spear||0)+8;h.stock.paddedArmor=(h.stock.paddedArmor||0)+8;
   }else h.militia=Math.max(3,h.militia);
   reason=site.name+' is held in your name. Its Armory is open. Expect a counterattack on day '+h.defenseDay+'.';
  }
  const gear=collectBattleGear(result,{id:HOLD.partyId,kind:'siege',strength:session.enemyCount},session);
  p.gold+=defense?160:120;grantXP(defense?160:110);p.renown+=defense?3:2;
  if(gear.length)reason+=' Gear recovered: '+gear.join(', ')+'.';
 }else if(defense){
  h.defenseDay=state.day+1;
  reason='Your company pulled back inside the castle. A second assault is expected on day '+h.defenseDay+'.';
 }else{
  h.preparedAt=null;
  const survivors=Number.isInteger(result.enemySurvivors)?result.enemySurvivors:h.defenders;
  h.defenders=clamp(survivors,8,h.defenders);
  reason='The castle remains under renegade control. Rally your company to try again.';
 }
 if(!saveGame(true)){
  state.player=JSON.parse(previousPlayer);state.pendingBattleId=result.sessionId;
  notify('Battle result kept for retry. Browser storage is full or unavailable.');return true;
 }
 clearBattleRecords();
 log(reason);selected={type:'settlement',id:HOLD.siteId};inspectorDirty=true;refreshUI();
 $('aftermathTitle').textContent=won?(defense?'Castle defended':'Castle captured'):'Siege company withdrawn';
 $('aftermathDetails').innerHTML='<b>'+esc(reason)+'</b><p>'+casualties.killed+' killed or captured · '+casualties.wounded+
  ' wounded · '+casualties.survivors+' returned fit.</p><p>Hero health '+p.hp+'%.</p>';
 $('aftermathInn').classList.add('hidden');
 modalStack=[];showScreen('screenAftermath');return true;
}
function collectBattleGear(result,party,session){
 const recovered=new Map(),crafted=[];
 if(Array.isArray(result.enemyLoot)){
  for(const piece of result.enemyLoot.slice(0,3)){
   const id=BATTLE_LOOT[piece?.kind]?.[piece?.id];
   if(!Object.hasOwn(ITEMS,id)||piece.quantity!==1)continue;
   const pattern=piece.kind==='weapon'&&piece.meleeBuild&&session?.sessionId===result.sessionId&&
    session.partyId===result.partyId&&session.kind==='patrol'&&FORGE.patternForEnemy(session.faction,id);
   const build=pattern&&FORGE.normalizeBuild(piece.meleeBuild);
   if(build?.version===2&&build.baseWeapon===id&&build.finish===pattern.build.finish&&
    Object.keys(FORGE.catalogV2[build.category].parts).every(slot=>build[slot]===pattern.build[slot])){
    const forge=state.player.forge,weapon=FORGE.resolve({...pattern.build,quality:build.quality});
    forge.items.push({id:'forge:'+forge.nextId++,build:weapon.build,recovered:true});crafted.push(weapon.name);continue;
   }
   recovered.set(id,(recovered.get(id)||0)+1);
  }
 }else{
  // A battle left open on an older build still receives its original reward.
  const drops=['arrows','stones','sword','leatherArmor','buckler'];
  const id=drops[Math.abs((party?.id||0)*11+(party?.strength||5)+state.day)%drops.length];
  recovered.set(id,id==='arrows'?12:id==='stones'?6:1);
 }
 for(const [id,amount] of recovered)grantItem(id,amount);
 return [...crafted,...[...recovered].map(([id,amount])=>ITEMS[id].name+(amount>1&&ITEMS[id].slot?' ×'+amount:''))];
}
function recoverBanditStash({gold,goods}){
 state.player.gold+=gold;
 const items=[];
 for(const [id,quantity] of Object.entries(goods)){
  if(id==='food')state.player.food+=quantity*8;
  else if(ITEMS[id]?.resource)grantItem(id,quantity);
  else continue;
  items.push(quantity+' '+ITEMS[id].name.toLowerCase());
 }
 return [gold?gold+' denars':'',...items].filter(Boolean).join(', ');
}
function consumeBattleResult(){
 if(!state?.pendingBattleId)return false;
 let result=null,session=null;
 try{result=JSON.parse(localStorage.getItem('ua-campaign-battle-result-v1')||'null')}catch(e){}
 try{session=JSON.parse(localStorage.getItem('ua-campaign-battle-session-v1')||'null')}catch(e){}
 if(!result||result.sessionId!==state.pendingBattleId)return false;
 if(result.cancelled===true&&session?.sessionId===result.sessionId&&session.deploymentPlanner===true){
  state.pendingBattleId=null;
  if(!saveGame(true)){
   state.pendingBattleId=result.sessionId;notify('Could not close deployment. Reload to retry.');return true;
  }
  clearBattleRecords();
  const party=state.parties.find(p=>p.id===session.partyId&&p.active);
  if(session.siege?.siteId===HOLD.siteId)openHoldingSiege();
  else if(party&&withinReach(state.player,party,155))openEncounter(party);
  else notify('Deployment cancelled.');
  return true;
 }
 if(!['friend','foe','draw','retreat'].includes(result.winner)||!Array.isArray(result.entries)||
    !Number.isFinite(result.heroHp)||!Number.isFinite(result.heroMaxHp)||result.heroMaxHp<=0)return false;
 if(session?.siege||result.siege||result.partyId===HOLD.partyId)return consumeSiegeResult(result,session);
 state.pendingBattleId=null;state.followPartyId=null;
 const p=state.player,roadParty=state.parties.find(a=>a.id===result.partyId);
 const campId=session?.campAssaultId;
 const hideout=Number.isSafeInteger(campId)&&session.sessionId===result.sessionId&&
  session.partyId===result.partyId&&result.partyId===-50000-campId?CAMPS.lookup(state.hideouts,campId):null;
 const party=hideout?{id:result.partyId,kind:'bandit',strength:session.enemyCount}:roadParty;
 if(party?.kind==='patrol'){
  changeStanding(party.faction,-18);
  if(party.faction!==p.origin&&!factionsAtWar(p.origin,party.faction)){setFactionRelation(p.origin,party.faction,factionRelation(p.origin,party.faction)-8);setFactionTension(p.origin,party.faction,factionTension(p.origin,party.faction)+18);recordDiplomacy('A clash with '+F[party.faction].name+' patrols strained relations with '+F[p.origin].name+'.')}
  const war=p.origin!==party.faction&&state.diplomacy.wars.find(w=>pairHas([w],p.origin,party.faction));
  if(war&&['friend','foe'].includes(result.winner)){
   const winner=result.winner==='friend'?p.origin:party.faction;
   war.score=(war.score||0)+(war.attacker===winner?1:-1);
  }
  log('Attacking a realm patrol damaged your standing with '+F[party.faction].name+'.');
 }else if(party?.kind==='caravan'){
  changeStanding(party.faction,-28);log('Raiding a merchant caravan damaged your standing with '+F[party.faction].name+'.');
 }
 const casualties=applyTroopBattleResult(result,session);
 p.roster=p.roster.filter(group=>group.count>0);
 const pursuit=result.heroPractice,practiceReport=[];
 const practiceSources={melee:'landed melee hits',archery:'landed ranged hits',riding:'mounted movement'};
 if(session?.sessionId===result.sessionId){
  for(const [skill,source] of Object.entries(practiceSources)){
   const actions=Number.isFinite(pursuit?.[skill])?clamp(Math.floor(pursuit[skill]),0,12):0;
   if(!actions||p.profile.skills[skill]>=STATS.MAX_SKILL)continue;
   const before=p.profile.skills[skill],progress=p.profile.skillXp[skill];
   const ranks=practiceHero(skill,Math.min(24,actions*4));
   let gained=p.profile.skillXp[skill]-progress;
   for(let rank=before;rank<before+ranks;rank++)gained+=STATS.threshold(rank);
   const unlock=ranks&&SPECIALIZATIONS.choices(p.profile,p.specializations).some(row=>
    row.skill===skill&&row.available&&before<row.required);
   if(gained>0)practiceReport.push(STATS.SKILLS[skill]+' +'+gained+' practice · '+source+
    (ranks?' · now '+p.profile.skills[skill]:'')+(unlock?' · specialization now available':''));
  }
 }
 p.hp=clamp(Math.round(100*result.heroHp/result.heroMaxHp),14,100);
 p.inventory.arrows=Math.max(0,(p.inventory.arrows||0)-Math.max(0,Number(result.heroAmmoSpent)||0));
 p.inventory.stones=Math.max(0,(p.inventory.stones||0)-Math.max(0,Number(result.stonesSpent)||0));
 let reason,captives=null;
 if(result.winner==='friend'){
   p.morale=clamp(p.morale+3-casualties.wounded*1.2-casualties.killed*3,0,100);
  if(party?.kind==='bandit'){
   const local=W.closestSettlement(p.x,p.y);if(local)changeStanding(local.faction,3);
  }
   const loot=65+(party?.strength||result.enemyInitial||5)*12;
  const exp=50+(party?.strength||result.enemyInitial||5)*8;
   p.gold+=loot;grantXP(exp);p.renown+=party?.kind==='bandit'?3:1;
  p.food+=party?.kind==='caravan'?5:1;
  let haul='';
  if(hideout){
   const cleared=CAMPS.clear(state.hideouts,hideout.id,state.day);
   state.hideouts=cleared.state;
   for(const band of state.parties)if(cleared.bandIds.includes(band.id))band.active=false;
   haul=recoverBanditStash(cleared);
   reportWorldEvent(hideout.x,hideout.y,hideout.name+' was cleared. Its bands have scattered.');
  }
  if(roadParty?.plunder){
   haul=recoverBanditStash(roadParty.plunder);roadParty.plunder=null;
  }
  if(roadParty){
   roadParty.active=false;
   if(roadParty.cargo){
    const {resource,quantity}=roadParty.cargo;
    if(resource==='food')p.food+=quantity*8;
    else if(ITEMS[resource]?.resource)grantItem(resource,quantity);
    log('Recovered the caravan’s '+ITEMS[resource].name.toLowerCase()+'.');
    roadParty.cargo=null;roadParty.tradeTargetId=null;
   }
  }
   const gear=collectBattleGear(result,party,session);
   captives=PRISONERS.capture(p.prisoners,result,party);
   p.prisoners=captives.state;
   reason='Victory. Recovered '+loot+' denars and earned '+exp+' experience.'+
    (gear.length?' Gear recovered: '+gear.join(', ')+'.':'')+
    (hideout?' '+hideout.name+' was cleared.':'')+(haul?' Plunder recovered: '+haul+'.':'');
  log(reason);
  if(p.quest?.id===2&&party?.kind==='bandit')completeQuest(2);
  for(const c of [...p.activeContracts])if(c.type==='bounty'&&party?.kind==='bandit'&&(c.partyId==null||c.partyId===party.id))completeContract(c.id);
 }else if(result.winner==='foe'||result.winner==='draw'){
  p.morale=clamp(p.morale-12-casualties.killed*3,0,100);
  const lost=Math.min(p.gold,Math.round(p.gold*.14));p.gold-=lost;
  const refuge=W.closestSettlement(p.x,p.y);
  if(refuge){p.x=refuge.x;p.y=refuge.y;resetView()}
  reason='Your party was defeated and retreated. '+lost+' denars lost.';
  log(reason);
 }else{p.morale=clamp(p.morale-3,0,100);reason='You withdrew. '+(hideout?'The hideout remains active.':'The enemy party remains on the roads.');log(reason)}
 if(roadParty&&result.winner!=='friend'&&Number.isInteger(result.enemySurvivors)&&Number.isInteger(result.enemyInitial)){
  const losses=clamp(result.enemyInitial-result.enemySurvivors,0,roadParty.strength);
  roadParty.strength-=losses;
  roadParty.active=roadParty.strength>0;
 }
 closeUnavailableBounties();
 syncHideouts(false);
 selected={type:'land'};inspectorDirty=true;state.lastEncounter=state.day+state.hour/24;
 $('aftermathTitle').textContent=result.winner==='friend'?'⚔ Victory':
  result.winner==='retreat'?'↩ Withdrawn from battle':'⚑ Battle lost';
 $('aftermathDetails').innerHTML='<b>'+esc(reason)+'</b><p>'+
  casualties.killed+' killed or captured · '+casualties.wounded+' incapacitated · '+
  casualties.survivors+' returned fit · '+casualties.trained+' gained training.</p><p>Hero health '+p.hp+'% · Company morale '+Math.round(p.morale)+
  '/100. Wounded troops recover at inns.</p>'+
  (practiceReport.length?'<ul class="aftermath-practice">'+practiceReport.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ul>':'');
 if(captives&&(captives.captured||captives.overflow)){
  const secured=captives.captured?captives.captured+' taken prisoner. ':'';
  const released=captives.overflow?captives.overflow+' surrendered and were released.':'';
  $('aftermathDetails').insertAdjacentHTML('beforeend','<p>'+secured+released+'</p>');
 }
 const nearbyInn=aftermathInnSite();
 $('aftermathInn').classList.toggle('hidden',!nearbyInn);
 if(nearbyInn)$('aftermathInn').textContent='Visit the inn at '+nearbyInn.name;
 if(saveGame(true))clearBattleRecords();
 else notify('Battle result kept for retry. Browser storage is full or unavailable.');
 refreshUI();modalStack=[];showScreen('screenAftermath');
 return true;
}
function settlementGlyphRadius(site){
 if(site.type==='capital')return 24;
 if(site.marketTier==='hub')return 21;
 if(site.type==='castle')return 18;
 return site.type==='village'?11:15;
}
function settlementMapVisible(site,zoom){
 if(site.type==='capital'||site.marketTier==='hub')return true;
 return zoom>=(site.type==='village'?.30:site.type==='castle'?.15:.20);
}
function settlementLabelVisible(site,zoom){
 if(!state.options.labels)return false;
 if(site.type==='capital')return true;
 if(site.marketTier==='hub')return zoom>=.20;
 return zoom>=(site.type==='village'?.51:.32);
}
function landmarkMapVisible(place,zoom){return zoom>=((place.kind==='pass'||place.kind==='hideout')?.18:.26)}
function mapTarget(local){
 let hit=null,nearest=Infinity;
 function consider(type,entity,radius,labelOffset=0,label=''){
  const marker=toScreen(entity.x,entity.y);
  let distance=dist(local.x,local.y,marker.x,marker.y);
  if(label&&labelOffset){
   const labelY=marker.y+labelOffset*camera.zoom;
   const halfWidth=label.length*4.5*camera.zoom;
   const labelDistance=Math.hypot(Math.max(0,Math.abs(local.x-marker.x)-halfWidth),local.y-labelY);
   distance=Math.min(distance,labelDistance+6);
  }
  if(distance<=radius&&distance<nearest){hit={type,id:entity.id};nearest=distance}
 }
 for(const s of S){
  if(!settlementMapVisible(s,camera.zoom))continue;
  const glyph=settlementGlyphRadius(s);
  const hasLabel=shownSettlementLabels.has(s.id);
  consider('settlement',s,Math.max(22,(glyph+7)*camera.zoom),glyph+21,hasLabel?s.name:'');
 }
 for(const p of state.parties)if(p.active){
  const label=camera.zoom>.38?partyMapLabel(p):'';
  consider('party',p,Math.max(22,16*camera.zoom),20,label);
 }
 for(const place of campaignLandmarks())if(landmarkMapVisible(place,camera.zoom)){
  consider('landmark',place,Math.max(21,18*camera.zoom),31,camera.zoom>.51?place.name:'');
 }
 return hit;
}
function chooseSelection(point,hit=mapTarget(point),world=toWorld(point.x,point.y)){
 const x=clamp(world.x,0,W.WIDTH),y=clamp(world.y,0,W.HEIGHT);
 selected=hit||{type:'land',x,y};inspectorDirty=true;
 if(hit?.type==='settlement'){const site=S[hit.id];travelTo(site.x,site.y,site.id)}
 else if(hit?.type==='party')followParty(hit.id);
 else if(hit?.type==='landmark')exploreLandmark(hit.id);
 else travelTo(x,y,null);
}
function colorAlpha(hex,alpha){
 if(!/^#[0-9a-fA-F]{6}$/.test(hex))return'rgba(190,215,159,'+alpha+')';
 const n=parseInt(hex.slice(1),16);return'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+alpha+')';
}
function inView(x,y,pad=120){const a=toScreen(x,y);return a.x>-pad&&a.y>-pad&&a.x<view.w+pad&&a.y<view.h+pad}
function drawLand(){
 window.UAMapPainter.draw(ctx,W,camera,view,state.options);
}
function drawFlag(x,y,f){
 ctx.fillStyle='#151d1a';ctx.fillRect(x-1,y-35,3,42);
 ctx.fillStyle=f.color;ctx.beginPath();ctx.moveTo(x,y-33);ctx.lineTo(x+36,y-29);ctx.lineTo(x+23,y-18);ctx.lineTo(x,y-20);ctx.fill();
 ctx.strokeStyle='#f5e8cc';ctx.lineWidth=1.5;ctx.stroke();
}
function paintSettlementMarker(pen,site,r){
 const {x,y}=site;
 const capital=site.type==='capital',castle=site.type==='castle',village=site.type==='village',hub=site.marketTier==='hub';
 pen.fillStyle='#172b24ef';
 pen.beginPath();pen.arc(x,y,r+7,0,Math.PI*2);pen.fill();
 pen.lineWidth=hub?5:3;
 pen.strokeStyle=hub?'#eac781':F[site.faction].color;
 pen.stroke();
 pen.fillStyle=capital?'#f1dba2':castle?'#bcc2bb':village?'#d4b48f':'#ded2b4';
 if(capital||castle){
  pen.fillRect(x-r*.8,y-r*.4,r*1.6,r*1.15);
  for(let i=-1;i<=1;i++)pen.fillRect(x+i*r*.55-r*.17,y-r*.84,r*.34,r*.52);
  pen.fillStyle='#30413a';pen.fillRect(x-r*.22,y+r*.18,r*.44,r*.57);
 }else if(hub){
  pen.fillRect(x-r*.78,y-r*.14,r*1.56,r*.84);
  pen.fillStyle='#a96148';pen.fillRect(x-r*.94,y-r*.7,r*1.88,r*.62);
  pen.fillStyle='#f2d794';
  for(let i=-1;i<=1;i++)pen.fillRect(x+i*r*.55-r*.14,y-r*.70,r*.28,r*.62);
  pen.fillStyle='#624933';pen.fillRect(x-r*.56,y+r*.11,r*1.12,r*.26);
 }else{
  pen.beginPath();pen.moveTo(x-r,y+r*.06);pen.lineTo(x,y-r*.87);pen.lineTo(x+r,y+r*.06);pen.closePath();pen.fill();
  pen.fillRect(x-r*.61,y,r*1.22,r*.73);
  pen.fillStyle='#624933';pen.fillRect(x-r*.16,y+r*.30,r*.32,r*.43);
 }
}
function drawVillageSpecialty(site,r){
 const style=W.resourceStyles[site.specialty];
 if(!style||camera.zoom<.35)return;
 const x=site.x+r+12,y=site.y-r-10,badgeRadius=Math.max(11,6/camera.zoom);
 ctx.fillStyle='#172b24';ctx.strokeStyle=style.color;ctx.lineWidth=2/camera.zoom;
 ctx.beginPath();ctx.arc(x,y,badgeRadius,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.fillStyle=style.color;ctx.font='bold '+Math.max(13,9/camera.zoom)+'px system-ui';
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(style.icon,x,y+.5/camera.zoom);
}
function drawLocations(){
 if(camera.zoom<.24){
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 44px Georgia,serif';
  for(const f of F){ctx.fillStyle=colorAlpha(f.color,.8);ctx.fillText(f.name.toUpperCase(),f.capital[0],f.capital[1]+360)}
 }
 shownSettlementLabels.clear();
 const labels=[];
 for(const s of S){
  if(!settlementMapVisible(s,camera.zoom)||!inView(s.x,s.y,190))continue;
  const f=F[s.faction],r=settlementGlyphRadius(s);
  const isSel=selected?.type==='settlement'&&selected.id===s.id,owned=s.id===HOLD.siteId&&state.player.holding.owned;
  if(isSel){ctx.beginPath();ctx.arc(s.x,s.y,r+19,0,6.283);ctx.strokeStyle='#ffe5a5';ctx.lineWidth=4;ctx.stroke()}
  paintSettlementMarker(ctx,s,r);
  if(owned){ctx.beginPath();ctx.arc(s.x,s.y,r+8,0,Math.PI*2);ctx.strokeStyle='#83d6ac';ctx.lineWidth=4;ctx.stroke()}
  if(s.type==='capital')drawFlag(s.x+r+3,s.y,f);
  if(s.type==='village')drawVillageSpecialty(s,r);
  if(isSel&&state.options.labels||settlementLabelVisible(s,camera.zoom))labels.push({site:s,r,priority:isSel?0:s.type==='capital'?1:s.marketTier==='hub'?2:s.type==='village'?4:3});
 }
 const space=[];
 labels.sort((a,b)=>a.priority-b.priority||a.site.id-b.site.id);
 for(const {site:s,r,priority} of labels){
  const major=priority<=2;
  ctx.font=(major?'bold ':'600 ')+Math.max(major?23:19,(major?12:10)/camera.zoom)+'px Georgia,serif';
  const point=toScreen(s.x,s.y+r+11),half=s.name.length*(major?3.8:3.3);
  const bounds={left:point.x-half,right:point.x+half,top:point.y,bottom:point.y+(major?17:14)};
  if(space.some(b=>bounds.left<b.right&&bounds.right>b.left&&bounds.top<b.bottom&&bounds.bottom>b.top))continue;
  space.push(bounds);shownSettlementLabels.add(s.id);
  ctx.textAlign='center';ctx.textBaseline='top';ctx.lineWidth=2/camera.zoom;ctx.strokeStyle='#0b1b17eb';
  ctx.strokeText(s.name,s.x,s.y+r+11);
  ctx.fillStyle=s.marketTier==='hub'?'#ffdc94':'#fff2d2';ctx.fillText(s.name,s.x,s.y+r+11);
 }
 // Show the selected hideout's operating range beneath its marker.
 const camp=selected?.type==='landmark'&&CAMPS.byLandmark(state.hideouts,selected.id);
 if(camp){
  const {raidRadius}=CAMPS.quote(state.hideouts,camp.id,{day:state.day});
  ctx.beginPath();ctx.arc(camp.x,camp.y,raidRadius,0,Math.PI*2);
  ctx.fillStyle='#cf625826';ctx.fill();ctx.lineWidth=2/camera.zoom;ctx.strokeStyle='#dc897ab3';ctx.stroke();
 }
 for(const place of campaignLandmarks())if(landmarkMapVisible(place,camera.zoom)){
  if(!inView(place.x,place.y,110))continue;
  const explored=state.visitedLandmarks.includes(place.id);
  const outlaw=place.kind==='hideout';
  ctx.fillStyle=outlaw?'#663d36':explored?'#53665bd9':'#4b3d2cf2';
  ctx.beginPath();ctx.arc(place.x,place.y,16,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=selected?.type==='landmark'&&selected.id===place.id?'#fff4ba':'#d5bc8ba8';
  ctx.lineWidth=3;ctx.stroke();
  ctx.fillStyle=explored?'#abb9a5':'#ffe4ad';
  ctx.font='bold 21px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(place.icon,place.x,place.y+1);
  if(camera.zoom>.51){
   ctx.textBaseline='top';ctx.font='bold 15px Georgia,serif';
   ctx.strokeStyle='#0b2118';ctx.lineWidth=4;ctx.strokeText(place.name,place.x,place.y+24);
   ctx.fillStyle='#f5e0b8';ctx.fillText(place.name,place.x,place.y+24);
  }
 }
}
function drawParties(){
 for(const p of state.parties)if(p.active&&inView(p.x,p.y,100)){
  const f=p.faction>=0?F[p.faction]:null,c=p.kind==='noble'?'#edce88':p.kind==='bandit'?'#d47d70':f.color;
  ctx.fillStyle='#0d1d18d9';ctx.beginPath();ctx.arc(p.x,p.y,15,0,6.283);ctx.fill();
  ctx.lineWidth=3;ctx.strokeStyle=c;ctx.stroke();
  if(state.followPartyId===p.id){
   ctx.strokeStyle='#ffe5a9';ctx.lineWidth=3.5;
   ctx.beginPath();ctx.arc(p.x,p.y,26,0,Math.PI*2);ctx.stroke();
  }
  ctx.fillStyle=c;
  if(p.kind==='bandit'){ctx.beginPath();ctx.moveTo(p.x,p.y-11);ctx.lineTo(p.x+10,p.y+10);ctx.lineTo(p.x-10,p.y+10);ctx.fill()}
  else if(p.kind==='noble'){
   ctx.beginPath();ctx.moveTo(p.x-10,p.y-6);ctx.lineTo(p.x-5,p.y-1);ctx.lineTo(p.x,p.y-9);
   ctx.lineTo(p.x+5,p.y-1);ctx.lineTo(p.x+10,p.y-6);ctx.lineTo(p.x+7,p.y+7);ctx.lineTo(p.x-7,p.y+7);ctx.closePath();ctx.fill();
  }
  else if(p.kind==='caravan'){ctx.fillRect(p.x-8,p.y-6,16,11);ctx.beginPath();ctx.arc(p.x-6,p.y+7,4,0,6.283);ctx.arc(p.x+6,p.y+7,4,0,6.283);ctx.fill()}
  else{ctx.beginPath();ctx.moveTo(p.x,p.y-11);ctx.lineTo(p.x+11,p.y);ctx.lineTo(p.x,p.y+11);ctx.lineTo(p.x-11,p.y);ctx.fill()}
  if(camera.zoom>.38){ctx.textAlign='center';ctx.textBaseline='top';ctx.font='bold 13px system-ui';ctx.strokeStyle='#071611';ctx.lineWidth=4;
   const label=partyMapLabel(p);
   ctx.strokeText(label,p.x,p.y+20);ctx.fillStyle='#f7ead0';ctx.fillText(label,p.x,p.y+20)}
 }
}
function drawPlayer(time){
 const p=state.player;
 if(state.path.length){ctx.strokeStyle='#fee5a5b5';ctx.lineWidth=5/camera.zoom;ctx.setLineDash([14/camera.zoom,10/camera.zoom]);ctx.beginPath();ctx.moveTo(p.x,p.y);
  for(let i=state.pathIndex;i<state.path.length;i++)ctx.lineTo(state.path[i].x,state.path[i].y);ctx.stroke();ctx.setLineDash([])}
 ctx.fillStyle='#0b1812dd';ctx.beginPath();ctx.ellipse(p.x,p.y+12,22,11,0,0,6.283);ctx.fill();
 ctx.beginPath();ctx.arc(p.x,p.y,21+Math.sin(time*.003)*2,0,6.283);ctx.fillStyle='#f0dfae30';ctx.fill();
 ctx.strokeStyle='#f9e5ad';ctx.lineWidth=3;ctx.stroke();
 ctx.fillStyle='#ead9b4';ctx.beginPath();ctx.arc(p.x,p.y-8,7.5,0,6.283);ctx.fill();
 ctx.fillStyle='#41664b';ctx.beginPath();ctx.moveTo(p.x-13,p.y+16);ctx.lineTo(p.x-8,p.y-2);ctx.lineTo(p.x+10,p.y-2);ctx.lineTo(p.x+15,p.y+16);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#f1dba0';ctx.lineWidth=2;ctx.stroke();
 drawFlag(p.x+19,p.y+8,F[p.origin]);
 ctx.font='bold 18px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.strokeStyle='#0b1914';ctx.lineWidth=5;
 ctx.strokeText(p.name,p.x,p.y-31);ctx.fillStyle='#ffe6ad';ctx.fillText(p.name,p.x,p.y-31);
}
function drawWorld(time){
 if(!state||$('game').classList.contains('hidden'))return;
 const ratio=Math.min(window.devicePixelRatio||1,2);
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,view.w,view.h);
 ctx.fillStyle='#182f30';ctx.fillRect(0,0,view.w,view.h);
 ctx.translate(view.w/2,view.h/2);ctx.scale(camera.zoom,camera.zoom);ctx.translate(-camera.x,-camera.y);
 drawLand();drawLocations();drawParties();drawPlayer(time);
}
function initMiniBase(){
 miniBase=window.UAMapPainter.mini(W);
}
function drawMini(){
 if(!state||!state.options.minimap)return;
 if(!miniBase)initMiniBase();
 const ratio=Math.min(window.devicePixelRatio||1,2),width=mini.width/ratio,height=mini.height/ratio;
 mctx.setTransform(ratio,0,0,ratio,0,0);mctx.clearRect(0,0,width,height);
 mctx.drawImage(miniBase,0,0,width,height);
 for(const f of F){const x=f.capital[0]/W.WIDTH*width,y=f.capital[1]/W.HEIGHT*height;
  mctx.fillStyle=f.color;mctx.beginPath();mctx.arc(x,y,3.1,0,6.283);mctx.fill()}
 const x=state.player.x/W.WIDTH*width,y=state.player.y/W.HEIGHT*height;
 mctx.fillStyle='#ffe49e';mctx.beginPath();mctx.arc(x,y,4.5,0,6.283);mctx.fill();
 mctx.strokeStyle='#fff5d0';mctx.lineWidth=1.5;mctx.stroke();
 const ow=view.w/camera.zoom/W.WIDTH*width,oh=view.h/camera.zoom/W.HEIGHT*height;
 mctx.strokeStyle='#f1e2bb';mctx.lineWidth=1;mctx.strokeRect(camera.x/W.WIDTH*width-ow/2,camera.y/W.HEIGHT*height-oh/2,ow,oh);
}
function currentRegion(){return F[W.tileAt(state.player.x,state.player.y).owner]||F[state.player.origin]}
function refreshUI(){
 if(!state)return;
 const p=state.player,region=currentRegion(),near=W.closestSettlement(p.x,p.y);
 const minutes=Math.floor(state.hour*60);
 $('hudDay').textContent='Day '+state.day+' · '+String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
 $('hudRegion').textContent=region.name;
 $('hudParty').textContent=rosterCount()+'/'+MAXPARTY;
 $('hudGold').textContent=p.gold.toLocaleString();
 $('hudFood').textContent=String(p.food);
 const traveling=hasTravelOrder(),running=state.waiting||traveling&&!state.pausedManual;
 const action=state.waiting?'Stop waiting':state.followPartyId!=null?
  (state.pausedManual?'Resume following':'Pause following'):traveling?(state.pausedManual?'Resume travel':'Pause travel'):'Wait here';
 $('hudPause').textContent=(running?'⏸ ':'▶ ')+action;
 $('mobilePause').textContent=running?'Ⅱ':'▶';
 for(const id of ['hudPause','mobilePause']){
  $(id).setAttribute('aria-label',action);
  $(id).title=action;
 }
 for(const button of document.querySelectorAll('.speed-choice')){
  const active=state.waiting&&Number(button.dataset.speed)===state.waitSpeed;
  button.classList.toggle('selected',active);
  button.setAttribute('aria-pressed',String(active));
 }
 $('charName').textContent=p.name;$('charCulture').textContent='Level '+p.level+' · '+F[p.origin].name;
 $('charAvatar').textContent=F[p.origin].symbol;
 $('statGold').textContent=p.gold.toLocaleString();$('statFood').textContent=p.food;
 $('statRenown').textContent=p.renown;$('statParty').textContent=rosterCount();
 $('healthBar').style.width=p.hp+'%';$('healthLabel').textContent=p.hp+'/100';
 $('partyRoster').innerHTML=p.roster.map(g=>'<li><span>'+esc(troopName(g))+'<small> · '+F[g.faction].name+(g.wounded?' · '+g.wounded+' wounded':'')+'</small></span><b>'+g.count+'</b></li>').join('')||'<li>No soldiers</li>';
 $('statMorale').textContent=Math.round(p.morale);$('statMorale').title='Daily troop wages: '+dailyWages()+' denars. Morale falls when wages or food are short.';
 $('contractsText').innerHTML=p.activeContracts.length?p.activeContracts.map(c=>'<div class="contract-mini"><b>'+esc(c.title)+'</b><small>'+esc(c.description)+'</small></div>').join(''):'No contracts. Visit a town to find work.';
 $('questText').textContent=questText();
 $('logList').innerHTML=state.messages.slice(0,6).map(m=>'<li><b>Day '+m.day+':</b> '+esc(m.text)+'</li>').join('');
 $('mapCoordinates').textContent=near&&dist(p.x,p.y,near.x,near.y)<300?
  'Near '+near.name+' · '+region.name:region.name+' · '+Math.floor(p.x)+', '+Math.floor(p.y);
 $('travelText').textContent=state.waiting?'Waiting here · '+state.waitSpeed+'×':state.followPartyId!=null?
  (state.pausedManual?'Paused · ':state.followRouteTarget===false?'No route · ':state.escortPartyId===state.followPartyId?'Escorting ':'Following ')+
   partyName(state.parties.find(p=>p.id===state.followPartyId)):
  state.path.length?(state.pausedManual?'Route ready · resume to travel':'Traveling · '+Math.max(0,state.path.length-state.pathIndex)+' route steps remaining'):
  'Tap to travel · Drag to pan · Pinch to zoom';
 $('minimapHolder').classList.toggle('hidden',!state.options.minimap);
 if(selected?.type==='party'&&state.followPartyId!=null)inspectorDirty=true;
 if(inspectorDirty)refreshInspector();
}
function installHideouts(raw){
 state.hideouts=CAMPS.create(W,{seed:state.familySeed,day:state.day,origin:state.player.origin,saved:raw?.hideouts||raw?.banditCamps});
 const saved=raw?.banditChief,camp=state.hideouts.camps.find(camp=>camp.id===saved?.campId)||
  state.hideouts.camps.find(camp=>camp.type==='woodland'&&camp.clearedDay===null)||state.hideouts.camps.find(camp=>camp.clearedDay===null);
 state.banditChief=camp?makeBanditChief(camp,saved?.campId===camp.id?saved:null):null;
 for(const party of state.parties)if(party.kind==='bandit'){
  party.banditType=banditProfile(party).id;
 }
}
function makeBanditChief(camp,saved){
 const seed=state.hideouts.seed+'-chief-'+camp.id;
 const names=['Ren','Tamsin','Bren','Vera','Marek','Hale','Ivo','Sorrel'];
 const name=typeof saved?.name==='string'&&saved.name.trim()?saved.name.trim().slice(0,48):
  names[STATS.hash(seed)%names.length]+' of '+camp.name;
 const profile=STATS.createProfile({...saved?.profile,seed,role:'chief',level:2+camp.level});
 return {campId:camp.id,name,profile};
}
function activeChief(camp){
 const chief=state?.banditChief;
 return camp&&camp.clearedDay===null&&chief?.campId===camp.id?chief:null;
}
function partyLeader(party,camp){
 const noble=state.nobleParties?.get(party.id);
 if(noble)return state.people.get(noble.personId);
 const chief=activeChief(camp);
 if(chief)return chief;
 let captain=partyLeaders.get(party);
 if(!captain){
  const seed=state.familySeed+'-captain-'+party.id;
  const title=party.kind==='caravan'?'Caravan master':party.kind==='patrol'?'Patrol captain':'Band leader';
  captain={name:title,profile:STATS.createProfile({seed,role:party.kind==='bandit'?'chief':party.kind,level:3})};
  partyLeaders.set(party,captain);
 }
 return captain;
}
function banditCampForParty(id){return CAMPS.forParty(state?.hideouts,id)}
function banditSheltered(party){
 const camp=banditCampForParty(party.id);
 return camp&&dist(camp.x,camp.y,party.x,party.y)<=215;
}
function banditProfile(party){
 const camp=banditCampForParty(party.id);
 return OUTLAWS.get(camp?.type||party.banditType)||OUTLAWS.classify({
  terrainKind:W.tileAt(party.x,party.y).kind,
  roadTier:W.roadTier[W.tileIndex(Math.floor(party.x/W.TILE),Math.floor(party.y/W.TILE))]
 });
}
function syncHideouts(allowSpawn){
 const activeIds=new Set(state.parties.filter(p=>p.active&&p.kind==='bandit').map(p=>p.id));
 state.hideouts=CAMPS.advance(state.hideouts,W,{day:state.day,activePartyIds:activeIds,allowPlacement:allowSpawn});
 if(!allowSpawn)return;
 let totalBands=activeIds.size, id=nextRoadPartyId();
 for(const camp of state.hideouts.camps){
  const quote=CAMPS.quote(state.hideouts,camp.id,{day:state.day,totalBands});
  for(let i=0;i<quote.vacancies;i++){
   const angle=id*2.39996,radius=88+W.hash(id,camp.id)*96;
   const x=camp.x+Math.cos(angle)*radius,y=camp.y+Math.sin(angle)*radius;
   const point=W.travelLine(camp.x,camp.y,x,y)?{x,y}:camp;
   const strength=quote.minStrength+Math.floor(W.hash(id,camp.id+53)*(quote.maxStrength-quote.minStrength+1));
   state.hideouts=CAMPS.attachBand(state.hideouts,camp.id,id,{day:state.day,totalBands});
   state.parties.push({id,kind:'bandit',faction:-1,active:true,x:point.x,y:point.y,tx:point.x,ty:point.y,
    strength,banditType:camp.type,path:[],pathIndex:0,targetPartyId:null});
   totalBands++;id++;
  }
 }
 inspectorDirty=true;
}
function raidTolerance(camp){
 const chief=activeChief(camp)?.profile;
 const appetite=chief?.temperament==='bold'?.23:chief?.temperament==='cautious'?-.22:0;
 return 1+appetite+.16*STATS.effect(chief,'tactics');
}
function raidVillage(party,site){
 if(!site||!withinReach(party,site,100))return false;
 party.villageTargetId=null;
 if((state.villageRaidDays[site.id]||0)>campaignHours()||site.garrison>party.strength*2.5*raidTolerance(banditCampForParty(party.id)))return false;
 const resource=TRADE_RESOURCES.includes(site.specialty)?site.specialty:'grain';
 const market=ensureMarket(site),quantity=Math.min(4+Math.floor(party.strength/4),Math.max(0,Math.floor(market.stock[resource])-2));
 if(quantity<1)return false;
 market.stock[resource]-=quantity;
 state.villageRaidDays[site.id]=campaignHours()+48;
 party.plunder={receipt:'village-'+site.id+'-'+Math.floor(campaignHours()*60),gold:0,goods:{[resource]:quantity}};
 reportWorldEvent(site.x,site.y,partyName(party)+' took '+quantity+' '+ITEMS[resource].name.toLowerCase()+' from '+site.name+'.');
 return true;
}
function depositBanditLoot(party,camp){
 const credit=CAMPS.credit(state.hideouts,camp.id,{...party.plunder,partyId:party.id});
 party.plunder=null;
 state.hideouts=credit.state;
 const chief=activeChief(camp);
 if(chief&&credit.ok&&(credit.gold||Object.keys(credit.goods).length)){
  STATS.train(chief.profile,'scouting',9);
  if(credit.levelUp)chief.profile.level=3+camp.level;
 }
 if(!credit.levelUp)return;
 const rank=CAMPS.quote(state.hideouts,camp.id,{day:state.day});
 for(const band of state.parties)if(band.active&&camp.bandIds.includes(band.id)){
  band.strength=clamp(band.strength+(rank.level-camp.level)*2,rank.minStrength,rank.maxStrength);
 }
 reportWorldEvent(camp.x,camp.y,camp.name+' rose to level '+rank.level+' after its raiders returned with loot.');
 syncHideouts(true);saveGame(true);
}
function banditDestination(party,camp){
 party.targetPartyId=null;
 const radius=camp?CAMPS.quote(state.hideouts,camp.id,{day:state.day}).raidRadius:1450;
 const center=camp||party,inside=point=>dist(center.x,center.y,point.x,point.y)<=radius;
 if(camp){
  const village=party.villageTargetId==null?null:S[party.villageTargetId];
  if(!party.plunder&&village?.type==='village'&&inside(village))raidVillage(party,village);
  party.villageTargetId=null;
  if(party.plunder){
   if(!withinReach(party,camp,84))return camp;
   depositBanditLoot(party,camp);
  }
 }
 const chief=activeChief(camp)?.profile,tolerance=raidTolerance(camp);
 const sight=1450*(1+.20*STATS.effect(chief,'scouting'));
 if(chief?.temperament==='cautious'&&dist(camp.x,camp.y,party.x,party.y)>120&&
    state.parties.some(other=>other.active&&other.kind==='patrol'&&other.strength>party.strength&&
     dist(party.x,party.y,other.x,other.y)<330))return camp;
 const prey=state.parties.filter(other=>other.active&&other.kind==='caravan'&&inside(other)&&
  other.strength*.48<=party.strength*tolerance&&dist(party.x,party.y,other.x,other.y)<sight)
  .sort((a,b)=>dist(party.x,party.y,a.x,a.y)-dist(party.x,party.y,b.x,b.y))[0];
 if(prey){party.targetPartyId=prey.id;return prey}
 if(camp){
  const target=S.filter(site=>site.type==='village'&&inside(site)&&site.garrison<=party.strength*2.5*tolerance&&
   (state.villageRaidDays[site.id]||0)<=campaignHours()&&
   ensureMarket(site).stock[TRADE_RESOURCES.includes(site.specialty)?site.specialty:'grain']>=4)
   .sort((a,b)=>dist(party.x,party.y,a.x,a.y)-dist(party.x,party.y,b.x,b.y))[0];
  if(target){party.villageTargetId=target.id;return target}
 }
 const angle=(party.id*2.39996+Math.floor(campaignHours()/4)*1.7)%6.28319;
 const stride=camp?radius*.79:680;
 return {x:clamp(center.x+Math.cos(angle)*stride,50,W.WIDTH-50),y:clamp(center.y+Math.sin(angle)*stride,50,W.HEIGHT-50)};
}
function hideoutLandmark(camp){
 return {id:camp.landmarkId??camp.id,name:camp.name,x:camp.x,y:camp.y,faction:camp.region,kind:'hideout',icon:'⚔'};
}
function landmarkAt(id){
 const camp=CAMPS.byLandmark(state?.hideouts,id);
 return camp?hideoutLandmark(camp):W.landmarks[id];
}
function campaignLandmarks(){
 const hideouts=(state?.hideouts?.camps||[]).filter(camp=>camp.clearedDay===null);
 const replacedIds=new Set(hideouts.map(camp=>camp.landmarkId).filter(id=>id!=null));
 return [...W.landmarks.filter(place=>!replacedIds.has(place.id)),...hideouts.map(hideoutLandmark)];
}
function landmarkRole(place){
 if(place.kind==='hideout')return ['Bandit hideout','Raiders bring stolen goods and gold back to this camp.'];
 return {watchtower:['Watchtower','Survey the roads and locate outlaw parties.'],
  camp:['Roadside rest','Make camp here and recover while time passes.'],
  ford:['River ford','A shallow crossing gives you another way across the river.'],
  pass:['Mountain pass','This gap is a route through the high ridge.'],
  ruins:['Ruins','Search the remains for supplies and coin.'],
  grove:['Woodland grove','Search for local materials and food.'],
  shrine:['Shrine','Visit the shrine to lift the company’s morale.']}[place.kind];
}
function arriveLandmark(id){
 const place=landmarkAt(id);if(!place)return;
 state.path=[];state.pathIndex=0;state.targetSettlement=null;state.targetLandmark=null;
 state.followPartyId=null;state.escortPartyId=null;selected={type:'landmark',id};
 state.currentLandmarkId=id;inspectorDirty=true;renderLandmark(place);openModal('screenLandmark');
 refreshUI();
}
function exploreLandmark(id){
 const place=landmarkAt(id);if(!place||!state)return;
 travelTo(place.x,place.y,null,id);
}
function landmarkThreats(place,range){
 return state.parties.filter(p=>p.active&&p.kind==='bandit'&&dist(p.x,p.y,place.x,place.y)<range)
  .sort((a,b)=>dist(a.x,a.y,place.x,place.y)-dist(b.x,b.y,place.x,place.y));
}
function scoutRange(scout=specialistFor('scout')){return Math.round(2100*(1+.28*scout.effect))}
function renderLandmark(place,scouted=false){
 const [role,description]=landmarkRole(place),visited=state.visitedLandmarks.includes(place.id);
 const camp=place.kind==='hideout'&&CAMPS.byLandmark(state.hideouts,place.id);
 const panel=$('landmarkHideout');
 panel.hidden=!camp;panel.innerHTML='';
 let detail='<p>'+esc(description)+'</p>',actions=[];
 if(camp){
  const quote=CAMPS.quote(state.hideouts,camp.id,{day:state.day}),profile=OUTLAWS.get(camp.type);
  const raider=landmarkThreats(place,quote.raidRadius+1).find(p=>camp.bandIds.includes(p.id));
  const stash=Object.entries(camp.goods).map(([id,quantity])=>quantity+' '+ITEMS[id].name.toLowerCase());
  panel.innerHTML='<dl class="hideout-stats">'+
   [['Level',camp.level+' / 5'],['Bands',camp.bandIds.length+' / '+quote.maxBands],
    ['Guards',quote.defenders],['Raid range',(quote.raidRadius/100).toFixed(1)+' leagues'],
    ['Stash',camp.gold+' denars']].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+
   '</dl>'+(activeChief(camp)?'<b>'+esc(activeChief(camp).name)+'</b>'+CHAR_UI.renderCharacterSummary(activeChief(camp).profile):'')+
   '<p class="hideout-activity">'+esc(profile.name+' · '+profile.tacticalSpecialties.join(', ')+
    (stash.length?' · Stolen supplies: '+stash.join(', '):''))+'</p>'+
   (quote.nextThreshold===null?'<p>Maximum camp level</p>':
    '<label class="hideout-meter"><span>Loot toward level '+(camp.level+1)+' · '+quote.progress+' / '+quote.nextThreshold+
    '</span><progress value="'+quote.progress+'" max="'+quote.nextThreshold+'"></progress></label>');
  actions.push({act:'attackHideout',primary:true,label:'Attack hideout'});
  if(raider)actions.push({act:'trackOutlaws',id:raider.id,label:'Track raiders'});
 }else if(place.kind==='watchtower'){
  const scout=specialistFor('scout'),range=scoutRange(scout),bonus=range-2100;
  actions.push({act:'scoutRoads',primary:true,label:'Scout the roads'});
  if(bonus)detail+='<p>Scouting range '+(range/100).toFixed(1)+' leagues · '+
   esc(signedAmount(Math.round(bonus/10)/10)+' leagues from '+specialistName(scout))+'</p>';
  if(scouted){
   const sightings=landmarkThreats(place,range),nearest=sightings[0];
   detail+='<p>'+esc(nearest?sightings.length+' outlaw '+(sightings.length===1?'party':'parties')+' in sight. Closest near '+W.closestSettlement(nearest.x,nearest.y).name+'.':
    'The roads within sight are clear of outlaws.')+'</p>';
   if(nearest)actions.push({act:'trackOutlaws',id:nearest.id,label:'Find closest outlaws'});
  }
 }else if(place.kind==='camp'){
  const rest=fieldRestPreview(),threat=landmarkThreats(place,235)[0];
  const reason=threat?'Outlaws nearby':rest.reason;
  actions.push({act:'restAtLandmark',primary:true,label:reason||'Camp · 2 provisions · 6 hours',disabled:!!reason});
 }else if((place.kind==='ford'||place.kind==='pass')&&landmarkCrossing(place)){
  actions.push({act:'crossLandmark',primary:true,label:place.kind==='ford'?'Cross to the other bank':'Cross the mountain pass'});
 }
 if(!visited&&!camp)actions.push({act:'searchLandmark',primary:!actions.length,label:place.kind==='shrine'?'Visit shrine':'Search this place'});
 if(visited&&!camp)detail+='<p>You have already searched this site.</p>';
 $('landmarkName').textContent=place.name;$('landmarkType').textContent=role;
 $('landmarkDetail').innerHTML=detail;$('landmarkActions').innerHTML=renderActions(actions);
}
function searchLandmark(place){
 const id=place.id;
 if(state.visitedLandmarks.includes(id)){notify('Already explored this landmark.');return}
 state.visitedLandmarks.push(id);
 for(const c of [...state.player.activeContracts])if(c.type==='survey'&&(c.landmarkId==null||c.landmarkId===id))completeContract(c.id);
 const food=['camp','grove','ford'].includes(place.kind)?5:2;
 const gold=['ruins','watchtower','shrine'].includes(place.kind)?45:15;
 const biome=W.tileAt(place.x,place.y).kind,resource=['forest','taiga','rainforest'].includes(biome)?'timber':['mountain','hills'].includes(biome)?'iron':['desert','scrub'].includes(biome)?'salt':['steppe','grass','marsh'].includes(biome)?'grain':'tools',found=2+Math.floor(W.hash(id,state.day+71)*4);
 state.player.food+=food;state.player.gold+=gold;grantItem(resource,found);grantXP(20);
 practiceDuty('scout',9);
 if(place.kind==='shrine')state.player.morale=clamp(state.player.morale+8,0,100);
 log('Explored '+place.name+'. Found '+food+' provisions, '+found+' '+resource+', '+gold+' denars and gained 20 XP.');
 notify(place.name+' explored · +'+food+' food · +'+found+' '+resource+' · +'+gold+' denars · +20 XP');
 inspectorDirty=true;refreshUI();saveGame(true);renderLandmark(place);
}
function landmarkCrossing(place){
 if(place.kind==='ford')return W.fordCrossings.get(place.id);
 const pass=W.passPoints.find(point=>point.name===place.name&&point.x===place.x&&point.y===place.y);
 return pass?.route?.map(i=>({x:(i%W.COLS+.5)*W.TILE,y:((i/W.COLS|0)+.5)*W.TILE}));
}
function crossLandmark(place){
 const crossing=landmarkCrossing(place);if(!crossing)return;
 const p=state.player,first=crossing[0],last=crossing.at(-1);
 const directions=dist(p.x,p.y,first.x,first.y)<=dist(p.x,p.y,last.x,last.y)?crossing:[...crossing].reverse();
 const bank=directions[0],route=W.findPath(p.x,p.y,bank.x,bank.y);
 if(!route.length){notify('No route to the riverbank.');return}
 closeModal();
 state.path=[...route,...directions.slice(1)];state.pathIndex=0;
 focus=state.options.follow;inspectorDirty=true;refreshUI();
}
function renderActions(items){return items.map(a=>'<button class="btn'+(a.primary?' primary':'')+'" data-act="'+a.act+'"'+(a.id!==undefined?' data-id="'+a.id+'"':'')+(a.disabled?' disabled':'')+'>'+esc(a.label)+'</button>').join('')}
function holdingGear(id,catalog=state?.player.holding.catalog){
 const build=catalog?.[id];
 if(build){
  const weapon=FORGE.resolve(build);
  if(!weapon)return null;
  const base=weapon.baseWeapon||build.baseWeapon||(build.category==='bow'?'bow':'sword'),baseGear=holdingGear(base,{});
  if(!baseGear)return null;
  return {...baseGear,base,name:weapon.name,weapon,price:baseGear.price+Math.max(0,Number(weapon.cost?.gold)||0)};
 }
 const item=Object.hasOwn(ITEMS,id)&&ITEMS[id];
 if(!item)return null;
 const ranged=HOLD_RANGED.includes(id),slot=ranged?'ranged':id==='ridingHorse'?'mount':item.slot;
 if(!Object.hasOwn(HOLD_SLOTS,slot))return null;
 const minTier={plateArmor:5,mailArmor:3,greatsword:3,lance:2,crossbow:2,horsebow:2}[id]||1;
 const roles=id==='javelin'?['infantry']:id==='horsebow'?['horseArcher']:id==='crossbow'?['archer']:
  id==='bow'?['archer','horseArcher']:id==='ridingHorse'?['cavalry','horseArcher']:undefined;
 return {name:item.name,base:id,slot,price:item.price,minTier,roles,twoHanded:['greatsword','pike','bow','crossbow','horsebow'].includes(id),
  requirements:id==='plateArmor'?{attributes:{strength:12}}:id==='mailArmor'?{attributes:{strength:7}}:
   id==='ridingHorse'?{skills:{riding:15}}:undefined};
}
function normalizeHolding(raw){
 const amount=(value,limit=1e6)=>Number.isFinite(value)?clamp(Math.floor(value),0,limit):0;
 const record=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 const catalog=Object.create(null);
 for(const [id,value] of Object.entries(record(raw?.catalog))){
  const build=FORGE.normalizeBuild(value);
  if(build&&forgedGearKey(build)===id)catalog[id]=build;
 }
 const stock=Object.fromEntries(Object.entries(record(raw?.stock)).filter(([id])=>holdingGear(id,catalog))
  .map(([id,count])=>[id,amount(count,10000)]));
 const owned=raw?.owned===true;
 return {owned,charter:owned||raw?.charter===true,preparedAt:Number.isFinite(raw?.preparedAt)?raw.preparedAt:null,
  defenders:Number.isInteger(raw?.defenders)?clamp(raw.defenders,8,24):16,
  defenseDay:owned?amount(raw?.defenseDay)||null:null,defended:owned&&raw?.defended===true,established:owned||raw?.established===true,
  provisions:amount(raw?.provisions),treasury:amount(raw?.treasury),militia:amount(raw?.militia,12),
  garrison:owned&&Array.isArray(raw?.garrison)?raw.garrison:[],stock,catalog,
  designs:DESIGNS.normalize(raw?.designs,{gear:id=>holdingGear(id,catalog)})};
}
function forgedGearKey(build){return 'forged:'+FORGE.resolve(build)?.id}
function canManageHolding(){
 return !!state?.player.holding.owned&&state.currentTownId===HOLD.siteId&&
  !$('screenTown').classList.contains('hidden')&&withinReach(state.player,S[HOLD.siteId],TOWN_ENTRY_RANGE);
}
function designLoadout(design){
 const gear=Object.fromEntries(Object.entries(design.equipment).map(([slot,id])=>[slot,id&&holdingGear(id)]));
 const loadout={name:design.name,role:design.role,weapon:gear.weapon.base,weaponName:gear.ranged?.name||gear.weapon.name,
  sidearmName:gear.ranged?gear.weapon.name:undefined,ranged:gear.ranged?.base||null,armor:gear.armor?gear.armor.base.replace('Armor',''):'none',
  shield:gear.shield?gear.shield.base.replace('Shield',''):null,horseArmor:'none'};
 if(gear.weapon.weapon)applyMeleeLoadout(loadout,gear.weapon.weapon);
 if(gear.ranged?.weapon)loadout.rangedStats=gear.ranged.weapon.stats;
 return loadout;
}
function trainingThreshold(group){return group.designId?4:PROMOTION_TRAINING[group.tier]||0}
function troopWage(group){
 const design=group.designId&&DESIGNS.get(state.player.holding.designs,group.designId);
 return design?Math.ceil(1+design.tier*2+Object.values(design.equipment).reduce((sum,id)=>sum+(holdingGear(id)?.price||0),0)*.015):TROOP_WAGES[group.tier];
}
const groupTotal=groups=>groups.reduce((sum,group)=>sum+group.count,0);
const campaignTime=()=>state.day*24+state.hour;
function advanceHolding(){
 const h=state.player.holding;
 if(!h.owned)return;
 const source=ensureMarket(S[HOLD.villageId]);
 if((state.villageRaidDays[HOLD.villageId]||0)<state.day-1&&source.stock.grain>=3&&h.provisions<48){
  source.stock.grain-=3;h.provisions+=3;
 }
 const count=groupTotal(h.garrison),need=Math.ceil((count+h.militia)/8);
 const wages=h.garrison.reduce((sum,group)=>sum+group.count*troopWage(group),0);
 const supplied=h.provisions>=need,paid=h.treasury>=wages;
 h.provisions=Math.max(0,h.provisions-need);h.treasury=Math.max(0,h.treasury-wages);
 if(supplied&&paid){
  for(const group of h.garrison)group.wounded=Math.max(0,group.wounded-1);
  if(state.day%2===0&&h.militia<12)h.militia++;
 }else if(count||h.militia)log('The garrison at '+S[HOLD.siteId].name+' needs '+(!supplied&&!paid?'provisions and wages.':!supplied?'provisions.':'wages.'));
}
function holdingCommit(change,message){
 const previous=JSON.stringify(state.player);
 change();
 if(!saveGame(true)){state.player=JSON.parse(previous);notify('Could not write the campaign save.');return false}
 if(message){log(message);notify(message)}
 inspectorDirty=true;refreshUI();return true;
}
function convoyMilitia(){
 const h=state.player.holding;
 return {faction:6,tier:0,count:h.militia,wounded:0,training:Array(h.militia).fill(0),
  members:Array.from({length:h.militia},(_,slot)=>({id:-20000-slot,service:0,dutyPractice:{}}))};
}
function holdingBattleRoster(mode){
 const h=state.player.holding;
 return mode==='defend'?h.garrison.concat(state.player.roster,convoyMilitia()):state.player.roster;
}
function siegeModel(){
 const h=state.player.holding,site=S[HOLD.siteId],defense=h.owned;
 const ready=h.preparedAt!=null&&h.preparedAt<=campaignTime();
 const materials=Object.entries(HOLD_PREP).every(([id,count])=>state.player.inventory[id]>=count);
 const hours=h.preparedAt==null?0:Math.max(0,Math.ceil(h.preparedAt-campaignTime()));
 return {status:site.name,subtitle:site.name,phase:defense?'Defend the hold':ready?'Breach ready':hours?'Preparing the breach':'Siege camp',
  attacker:defense?'Returning garrison':'Your company',defender:defense?state.player.name:'Renegade garrison',
  wall:ready&&!defense?'Breached wall':'Intact wall',food:state.player.food,
  days:defense?'Counterattack available':hours?hours+' hours until breach':h.defenders+' defenders',
  actions:defense?[{id:'defend',label:'Defend the castle',enabled:true}]:
   h.charter?[
    {id:'prepare',label:'Prepare breach',enabled:h.preparedAt==null&&materials,reason:h.preparedAt!=null?'Breach preparation started.':materials?'':'Requires 4 timber, 2 iron and 1 tool.'},
    {id:'wait',label:'Wait '+hours+' hours',enabled:hours>0&&state.player.food>=2,reason:hours<=0?'A breach must be under construction.':state.player.food<2?'Requires 2 provisions.':''},
    {id:'assault',label:ready?'Storm the breach':'Assault the gate',enabled:true}
   ]:[{id:'charter-info',label:'Charter required',enabled:false,reason:'Speak to the Great Hall at '+S[HOLD.issuerId].name+' with '+HOLD.renown+' renown.'}]};
}
function openHoldingSiege(){
 if(!withinReach(state.player,S[HOLD.siteId],TOWN_ENTRY_RANGE))return;
 state.currentTownId=null;holdingUI?.renderSiege(siegeModel());openModal('screenSiege');
}
function siegeAction(action){
 const p=state.player,h=p.holding,site=S[HOLD.siteId];
 if($('screenSiege').classList.contains('hidden')||!withinReach(p,site,TOWN_ENTRY_RANGE)||
    !siegeModel().actions.find(item=>item.id===action&&item.enabled))return;
 if(action==='prepare'){
  holdingCommit(()=>{
   for(const [id,count] of Object.entries(HOLD_PREP))p.inventory[id]-=count;
   h.preparedAt=campaignTime()+12;
  },'Breach works started. Keep the company supplied for 12 hours.');
 }else if(action==='wait'){
  const hours=Math.max(0,h.preparedAt-campaignTime());
  p.food-=2;advanceCampaignHours(hours);saveGame(true);refreshUI();
 }else if(action==='assault'||action==='defend'){
  const mode=action==='defend'?'defend':'assault',breached=mode==='assault'&&h.preparedAt!=null&&h.preparedAt<=campaignTime();
  const count=mode==='defend'?24:h.defenders;
 const roster=holdingBattleRoster(mode);
  if(!roster.some(group=>group.count>group.wounded)){notify('Bring fit soldiers before you give battle.');return}
  const enemyTroops=Array.from({length:count},(_,slot)=>({faction:site.faction,tier:slot%5===0?1:0,groupIndex:0,slot}));
  launchCampaignBattle({id:HOLD.partyId,kind:'siege',faction:site.faction,active:true,strength:count,x:site.x,y:site.y,
   siege:{siteId:site.id,siteName:site.name,mode,breached,enemyTroops}},true);
  return;
 }
 holdingUI?.renderSiege(siegeModel());
}
let holdingTab='armory',holdingSelected=null,holdingDraft=null,holdingDraftKind=null;
let holdingRefitGroup=null,holdingPromotionGroup=null,holdingPromotionBranch=null;
function resetHoldingEditor(){
 holdingTab='armory';holdingSelected=null;holdingDraft=null;holdingDraftKind=null;
 holdingRefitGroup=null;holdingPromotionGroup=null;holdingPromotionBranch=null;
}
function carriedHoldingGear(){
 const p=state.player,items=Object.create(null);
 for(const [id,count] of Object.entries(p.inventory)){
  const gear=holdingGear(id,{});
  if(gear&&Number.isSafeInteger(count)&&count>0)items[id]={count};
 }
 for(const item of p.forge.items){
  if(p.forge.equipped===item.id)continue;
  const id=forgedGearKey(item.build);
  items[id]??={count:0,build:item.build,ids:[]};
  items[id].count++;items[id].ids.push(item.id);
 }
 return items;
}
function draftGear(carried,id){return holdingGear(id)||holdingGear(id,{[id]:carried[id]?.build})}
function depositHoldingGear(h,carried,id){
 const available=carried[id],p=state.player;
 if(available.build){
  h.catalog[id]=available.build;
  p.forge.items=p.forge.items.filter(item=>item.id!==available.ids[0]);
 }else p.inventory[id]--;
 h.stock[id]=(h.stock[id]||0)+1;
}
function gearDelta(from,to){
 const delta={};
 for(const [items,direction] of [[from,-1],[to,1]])for(const id of Object.values(items||{})){
  if(id)delta[id]=(delta[id]||0)+direction;
 }
 return delta;
}
function withdrawKit(stock,delta){
 if(Object.entries(delta).some(([id,count])=>count>(stock[id]||0)))return false;
 for(const [id,count] of Object.entries(delta))stock[id]=(stock[id]||0)-count;
 return true;
}
function addHoldingMembers(roster,source,members){
 let target=roster.find(group=>group.faction===source.faction&&group.tier===source.tier&&group.unitId===source.unitId&&group.designId===source.designId);
 if(!target){target={faction:source.faction,tier:source.tier,unitId:source.unitId,designId:source.designId,count:0,wounded:0,training:[],members:[]};roster.push(target)}
 for(const row of members){
  const slot=row.wounded?target.count:target.count-target.wounded;
  target.members.splice(slot,0,row.member);target.training.splice(slot,0,row.training);
  target.count++;target.wounded+=Number(row.wounded);
 }
}
function holdingRows(group,slots){
 const rows=slots.map(slot=>({member:group.members[slot],training:group.training[slot],wounded:slot>=group.count-group.wounded}));
 for(const slot of [...slots].sort((a,b)=>b-a)){group.members.splice(slot,1);group.training.splice(slot,1)}
 group.count-=rows.length;group.wounded-=rows.filter(row=>row.wounded).length;
 return rows;
}
function holdingDesignCheck(h,draft,carried){
 if(!draft)return null;
 const result=DESIGNS.validate(h.designs,draft,{gear:id=>draftGear(carried,id)});
 const previous=DESIGNS.get(h.designs,draft.id);
 const parent=draft.parentId&&DESIGNS.get(h.designs,draft.parentId,draft.parentRevision);
 const required=[...new Set(Object.values(draft.equipment))].filter(id=>id&&
  !Object.values(previous?.equipment||{}).includes(id)&&!Object.values(parent?.equipment||{}).includes(id)&&!(h.stock[id]>0));
 for(const id of required)if(!carried[id]?.count)result.errors.push('Bring '+(draftGear(carried,id)?.name||id)+' to the armory first.');
 result.valid=!result.errors.length;
 return {...result,required};
}
function holdingRecruitQuote(design,h){
 if(!design||design.parentId)return {enabled:false,reason:'Select the rank-one design.'};
 const gear=Object.values(design.equipment).reduce((sum,id)=>sum+(holdingGear(id)?.price||0),0);
 const cost=Math.ceil(18+design.tier*12+gear*.3);
 const available=Math.min(...Object.values(design.equipment).filter(Boolean).map(id=>h.stock[id]||0));
 const max=Math.min(available,MAXPARTY-rosterCount(),Math.floor(state.player.gold/cost));
 return {enabled:max>0,reason:available<1?'Deposit a complete kit in the armory.':max<1?'Company is full or hiring funds are short.':cost+' denars per recruit',cost,max};
}
function holdingSupplyRows(h,carried){
 const rows=[{id:'provisions',name:'Provisions',stock:h.provisions,dailyUse:Math.ceil((groupTotal(h.garrison)+h.militia)/8),canTransfer:state.player.food>0,transferLimit:state.player.food},
  {id:'treasury',name:'Garrison treasury',stock:h.treasury,dailyUse:h.garrison.reduce((sum,g)=>sum+g.count*troopWage(g),0),canTransfer:state.player.gold>0,transferLimit:state.player.gold}];
 for(const id of new Set([...Object.keys(h.stock),...Object.keys(carried)])){
  const gear=draftGear(carried,id);
  if(gear)rows.push({id,name:gear.name,stock:h.stock[id]||0,canTransfer:!!carried[id]?.count,transferLimit:carried[id]?.count||0});
 }
 return rows;
}
function renderHolding(){
 if(!canManageHolding())return;
 const p=state.player,h=p.holding,site=S[HOLD.siteId],carried=carriedHoldingGear();
 const design=holdingSelected&&DESIGNS.get(h.designs,holdingSelected);
 const draft=holdingDraft,checked=holdingDesignCheck(h,draft,carried);
 const parent=draft?.parentId?DESIGNS.get(h.designs,draft.parentId,draft.parentRevision):null;
 const caps=draft&&DESIGNS.caps[draft.tier],points={available:0,used:0};
 const allocations=draft&&caps?['attributes','skills'].flatMap(kind=>DESIGNS[kind].map(key=>{
  const attribute=kind==='attributes',min=parent?.profile[kind][key]??(attribute?3:5),value=draft.profile[kind][key];
  points.used+=value-min;
  return {field:kind+'.'+key,label:(attribute?STATS.ATTRIBUTES[key]:STATS.SKILLS[key])||key,value,min,max:caps[attribute?'attribute':'skill'],step:1};
 })):[]; 
 if(caps)points.available=caps.attributePoints+caps.skillPoints;
 const list=DESIGNS.list(h.designs),toRow=(group,id)=>({id:String(id),name:troopName(group),
  tier:group.designId?DESIGNS.get(h.designs,group.designId)?.tier:group.tier+1,count:group.count,wounded:group.wounded,
  ready:group.training.slice(0,group.count-group.wounded).filter(value=>value>=trainingThreshold(group)).length});
 const company=p.roster.map((group,id)=>({...toRow(group,id),canLeave:groupTotal(h.garrison)<HOLD.capacity,
  transferLimit:Math.min(group.count,HOLD.capacity-groupTotal(h.garrison))}));
 const stored=h.garrison.map((group,id)=>({...toRow(group,id),canTake:rosterCount()<MAXPARTY,transferLimit:Math.min(group.count,MAXPARTY-rosterCount())}));
 const refittable=design?p.roster.flatMap((group,id)=>group.designId===design.id&&group.members.some(member=>member.gearRevision!==design.revision)?[toRow(group,id)]:[]):[];
 const branches=design?list.filter(row=>row.parentId===design.id):[];
 const promotionGroups=design?p.roster.flatMap((group,id)=>group.designId===design.id?[toRow(group,id)]:[]):[];
 const slots=draft?Object.entries(HOLD_SLOTS).map(([id,label])=>{
  const itemId=draft.equipment[id];
  const ids=new Set([...Object.keys(ITEMS),...Object.keys(h.catalog),...Object.keys(carried)]);
  const options=Array.from(ids).flatMap(key=>{
   const gear=draftGear(carried,key);
   if(gear?.slot!==id)return [];
   const restriction=gear.minTier>draft.tier?'Requires rank '+gear.minTier:
    gear.roles&&!gear.roles.includes(draft.role)?'Requires '+gear.roles.map(role=>DESIGNS.roles[role]).join(' or '):'';
   const known=key===itemId||!!(h.stock[key]||carried[key]?.count||parent?.equipment[id]===key);
   return [{id:key,name:gear.name,known,eligible:!restriction&&known,reason:restriction||(!known?'Bring this item to the armory.':''),stats:gear.weapon?.stats}];
  });
  if(id!=='weapon')options.unshift({id:'',name:'Empty',known:true,eligible:true});
  return {id,label,itemId,itemName:draftGear(carried,itemId)?.name||'Empty',options};
 }):[];
 holdingUI?.render({site:{id:site.id,name:site.name,type:'Castle',owner:p.name,isPlayerOwned:true},activeTab:holdingTab,playerGold:p.gold,
  tabs:[{id:'armory',label:'Troop designs',available:true},{id:'garrison',label:'Garrison',available:true},{id:'supplies',label:'Stores',available:true},{id:'siege',label:'Defense',available:true}],
  company:{count:rosterCount(),capacity:MAXPARTY,groups:company},
  garrison:{count:groupTotal(h.garrison),capacity:HOLD.capacity,groups:stored},
  supplies:{items:holdingSupplyRows(h,carried),treasury:h.treasury,provisions:h.provisions,status:'Daily grain comes from '+S[HOLD.villageId].name+'.'},
  armory:{tree:DESIGNS.tree(h.designs),selectedId:holdingSelected,draft:draft&&{...draft,kind:holdingDraftKind},
   canCreate:!list.length,canBranch:!!design&&design.tier<6&&branches.length<2,
   roles:Object.entries(DESIGNS.roles).map(([id,label])=>({id,label})),parents:parent?[parent]:[],points,allocations,slots,
   quote:checked&&{valid:checked.valid,errors:checked.errors,cost:checked.quote.recruit,points:points.used,gearCount:checked.required.length,
    gearPreview:slots.filter(slot=>slot.itemId).map(slot=>({name:slot.itemName,detail:slot.label}))},
   canSave:!!checked?.valid,canRefit:refittable.length>0,refit:refittable.length?{groups:refittable,groupId:holdingRefitGroup,
    max:refittable.find(group=>group.id===holdingRefitGroup)?.count||20}:null,recruit:holdingRecruitQuote(design,h),
   promotion:branches.length&&promotionGroups.length?{enabled:promotionGroups.some(group=>group.ready),branches,groups:promotionGroups,
    groupId:holdingPromotionGroup,designId:holdingPromotionBranch,reason:'Needs four training and equipment for the selected branch.'}:null},
  siege:h.defended?{status:'Castle secure',phase:'Counterattack repelled',actions:[]}:
   {status:h.defenseDay<=state.day?'Counterattack at the gates':'Garrison on alert',phase:'Day '+h.defenseDay,
    defender:groupTotal(h.garrison)+' garrison · '+h.militia+' militia',
    actions:[{id:'open-defense',label:'Prepare to defend',enabled:h.defenseDay<=state.day,reason:h.defenseDay>state.day?'The returning army is expected on day '+h.defenseDay+'.':''},
     {id:'wait-defense',label:'Wait 12 hours',enabled:h.defenseDay>state.day&&p.food>=2,reason:p.food<2?'Requires 2 provisions.':''}]}});
 const legacy=$('holdingStandardPromotions');
 legacy.innerHTML=holdingTab==='armory'?'<h3>Faction troop promotions</h3>'+p.roster.map((group,index)=>
  !group.designId&&group.tier<2?'<details><summary>'+esc(troopName(group))+'</summary>'+renderQuantityAction('promote',index)+'</details>':'').join(''):'';
}
function holdingAction(event){
 if(event.type==='siege-action'&&!$('screenSiege').classList.contains('hidden')){siegeAction(event.action);return}
 if(!canManageHolding())return;
 const p=state.player,h=p.holding,quantity=Number(event.quantity??1);
 const memberCount=Number.isInteger(quantity)&&quantity>=1&&quantity<=MAXPARTY;
 const design=holdingSelected&&DESIGNS.get(h.designs,holdingSelected);
 const carried=carriedHoldingGear();
 let changed=false;
 switch(event.type){
  case 'tab':
   if(['garrison','supplies','armory','siege'].includes(event.tabId??event.tab))holdingTab=event.tabId??event.tab;
   break;
  case 'design-select':
  case 'design-edit':
   holdingSelected=event.designId??event.id;
   holdingDraftKind='edit';
   holdingDraft=DESIGNS.draft(h.designs,{kind:'edit',id:holdingSelected});
   holdingRefitGroup=null;holdingPromotionGroup=null;holdingPromotionBranch=null;
   break;
  case 'design-new':
   holdingDraftKind=event.kind;
   holdingDraft=DESIGNS.draft(h.designs,{kind:event.kind,parentId:event.parentId,name:event.kind==='child'?'Company veteran':'Company recruit'});
   break;
  case 'design-field':{
   const [kind,key]=String(event.field).split('.');
   if(holdingDraft&&['name','role'].includes(kind))holdingDraft[kind]=event.value;
   if(holdingDraft&&['attributes','skills'].includes(kind)&&DESIGNS[kind].includes(key))holdingDraft.profile[kind][key]=Number(event.value);
   break;
  }
  case 'design-slot-item':
   if(holdingDraft&&Object.hasOwn(HOLD_SLOTS,event.slot))holdingDraft.equipment[event.slot]=event.itemId||null;
   break;
  case 'design-save':{
   const check=holdingDesignCheck(h,holdingDraft,carried);
   if(!check?.valid)break;
   const saved=DESIGNS.save(h.designs,holdingDraft,{gear:id=>draftGear(carried,id)});
   if(saved.valid&&holdingCommit(()=>{
    for(const id of check.required)depositHoldingGear(h,carried,id);
    h.designs=saved.state;
   },'Saved '+saved.design.name+' · revision '+saved.design.revision+'.')){
    holdingSelected=saved.design.id;holdingDraftKind='edit';holdingDraft=DESIGNS.draft(saved.state,{kind:'edit',id:holdingSelected});
   }
   break;
  }
  case 'garrison-transfer':{
   if(!['take','leave','deposit','withdraw'].includes(event.direction))break;
   const incoming=event.direction==='leave'||event.direction==='deposit';
   const source=incoming?p.roster:h.garrison,target=incoming?h.garrison:p.roster;
   const group=source[Number(event.groupId)],limit=incoming?HOLD.capacity:MAXPARTY;
   if(!memberCount||!group||quantity>group.count||groupTotal(target)+quantity>limit){notify('Choose a quantity that fits the destination.');break}
   changed=holdingCommit(()=>{
    addHoldingMembers(target,group,holdingRows(group,Array.from({length:quantity},(_,slot)=>slot)));
    if(!group.count)source.splice(source.indexOf(group),1);
   },'Transferred '+quantity+' soldiers.');
   break;
  }
  case 'supply-buy':
  case 'supply-transfer':{
   const id=event.itemId??event.id,amount=Number(event.quantity??1);
   if(!Number.isSafeInteger(amount)||amount<1)break;
   if(id==='provisions'||id==='treasury'){
    const key=id==='provisions'?'food':'gold';
    const withdrawn=['withdraw','take','out'].includes(event.direction);
    if(amount>(withdrawn?h[id]:p[key])){notify('There are not enough supplies to transfer.');break}
    changed=holdingCommit(()=>{p[key]+=withdrawn?amount:-amount;h[id]+=withdrawn?-amount:amount},'Stores updated.');
   }else if(carried[id]?.count>=amount){
    changed=holdingCommit(()=>{for(let i=0;i<amount;i++)depositHoldingGear(h,carriedHoldingGear(),id)},'Equipment deposited.');
   }else notify('There are not enough spare items to deposit.');
   break;
  }
  case 'armory-recruit':{
   const quote=holdingRecruitQuote(design,h);
   if(!memberCount||quantity>(quote.max||0)){notify('Check armory stock, hiring funds and company capacity.');break}
   changed=holdingCommit(()=>{
    for(let i=0;i<quantity;i++)withdrawKit(h.stock,gearDelta(null,design.equipment));
    p.gold-=quote.cost*quantity;
    const rows=Array.from({length:quantity},()=>({training:0,wounded:false,member:{id:p.nextTrooperId++,service:0,dutyPractice:{},
     designRevision:design.revision,gearRevision:design.revision}}));
    addHoldingMembers(p.roster,{faction:p.origin,tier:0,designId:design.id},rows);
   },'Recruited '+quantity+' · '+design.name+'.');
   break;
  }
  case 'armory-refit-target':holdingRefitGroup=event.targetId;break;
  case 'promotion-design':holdingPromotionBranch=event.designId;break;
  case 'promotion-group':holdingPromotionGroup=event.groupId;break;
  case 'armory-promote':
  case 'armory-refit':{
   const promoting=event.type==='armory-promote',group=event.groupId==null||event.groupId===''?null:p.roster[Number(event.groupId)];
   const target=promoting?DESIGNS.get(h.designs,event.designId):design;
   if(!target||!memberCount||!group||group.designId!==(promoting?target.parentId:target.id))break;
   const stock={...h.stock},slots=[];
   const gearValue=Object.values(target.equipment).reduce((sum,id)=>sum+(holdingGear(id)?.price||0),0);
   const cost=promoting?Math.ceil(20+target.tier*18+gearValue*.2):0;
   if(p.gold<cost*quantity){notify('Not enough denars for training.');break}
   for(let slot=0;slot<(promoting?group.count-group.wounded:group.count)&&slots.length<quantity;slot++){
    const member=group.members[slot],old=DESIGNS.get(h.designs,group.designId,member.gearRevision);
    const trained=DESIGNS.get(h.designs,group.designId,member.designRevision);
    if(promoting){
     if(group.training[slot]<trainingThreshold(group))continue;
     if(['attributes','skills'].some(kind=>DESIGNS[kind].some(key=>target.profile[kind][key]<trained.profile[kind][key])))continue;
    }else{
     if(member.gearRevision===target.revision||trained.role!==target.role)continue;
     const adapted={...target,revision:target.revision+1,profile:trained.profile};
     if(!DESIGNS.validate(h.designs,adapted,{gear:holdingGear}).valid)continue;
    }
    if(withdrawKit(stock,gearDelta(old.equipment,target.equipment)))slots.push(slot);
   }
   if(slots.length!==quantity){notify('The requested quantity needs compatible soldiers and spare equipment.');break}
   changed=holdingCommit(()=>{
    h.stock=stock;p.gold-=cost*quantity;
    if(promoting){
     const rows=holdingRows(group,slots);
     for(const row of rows){row.training=0;row.member.designRevision=target.revision;row.member.gearRevision=target.revision}
     addHoldingMembers(p.roster,{faction:group.faction,tier:0,designId:target.id},rows);
     if(!group.count)p.roster.splice(p.roster.indexOf(group),1);
    }else for(const slot of slots)group.members[slot].gearRevision=target.revision;
   },(promoting?'Promoted ':'Refitted ')+quantity+' · '+target.name+'.');
   break;
  }
  case 'siege-action':
   if(event.action==='open-defense'&&!h.defended&&state.day>=h.defenseDay){openHoldingSiege();return}
   if(event.action==='wait-defense'&&!h.defended&&state.day<h.defenseDay&&p.food>=2){
    p.food-=2;advanceCampaignHours(12);saveGame(true);refreshUI();changed=true;
   }
   break;
 }
 if(changed)inspectorDirty=true;
 renderHolding();
}
const holdingUI=window.UAHoldingUI?.create({root:$('holdingPanel'),siegeRoot:$('siegePanel'),onAction:holdingAction});
const smithyUI=window.UASmithyUI?.create({
 quote:smithyQuote,craft:craftSmithyWeapon,inventory:smithyInventory,equip:equipSmithyWeapon,
 process:processSmithyGear,issue:issueSmithyWeapon,options:smithyOptions,learn:learnSmithyPattern,batch:queueSmithyBatch,
 resources:()=>state.player.inventory,refreshCharacter:showCharacter
});
function setTownView(name,focusTab=false){
 const tabs=[...document.querySelectorAll('.town-nav [data-town-view]:not([hidden])')],panels=[...document.querySelectorAll('[data-town-panel]')];
 if(!tabs.some(tab=>tab.dataset.townView===name))name='overview';
 for(const tab of tabs){const active=tab.dataset.townView===name;tab.setAttribute('aria-selected',active?'true':'false');tab.classList.toggle('is-active',active);tab.tabIndex=active?0:-1;if(active&&focusTab)tab.focus()}
 for(const panel of panels)panel.hidden=panel.dataset.townPanel!==name;
 if(name==='smithy')smithyUI?.showTown(state.currentTownId);
 if(name==='holding')renderHolding();
}
function townRumor(site){
 const {castleId,townId,villageId}=CORRIDORS.PILOT;
 const shipment=state.corridor.lastShipment,patrol=state.corridor.lastPatrol;
 if((site.id===townId||site.id===villageId)&&shipment&&state.day-shipment.day<=3){
  const stock=ensureMarket(S[townId]).stock.grain;
  return corridorOutcome('shipment',shipment)+' Redmarsh has '+stock+' grain in store.';
 }
 if(site.id===castleId&&patrol&&state.day-patrol.day<=3)return corridorOutcome('patrol',patrol);
 const nearby=state.parties.filter(p=>p.active&&dist(site.x,site.y,p.x,p.y)<1050)
  .sort((a,b)=>dist(site.x,site.y,a.x,a.y)-dist(site.x,site.y,b.x,b.y))[0];
 if(!nearby){const worldNews=state.diplomacy?.history?.[0];if(worldNews&&state.day-worldNews.day<=4)return 'Travelers bring word from the wider realm: '+worldNews.text;return 'The roads around '+site.name+' are quiet for now. Local traders are watching the weather and waiting for the next caravan.';}
 const nearest=W.closestSettlement(nearby.x,nearby.y)?.name||'the nearby roads';
 if(nearby.kind==='noble')return 'Travelers saw '+partyName(nearby)+' and their escort near '+nearest+'.';
 if(nearby.kind==='bandit')return 'Travelers warn that Outlaw Bandits were seen near '+nearest+'. Keep a watch on the road.';
 if(nearby.kind==='patrol')return (F[nearby.faction]?.name||'A local')+' patrol is moving near '+nearest+'.';
 return 'Merchants say a '+partyName(nearby).toLowerCase()+' passed near '+nearest+' recently.';
}
function refreshInspector(){
 if(!state||!selected){selected={type:'land'}}
 const box=$('inspectorContent');let html='';
 if(selected.type==='settlement'){
  const site=S[selected.id],f=F[site.faction],distance=Math.round(dist(state.player.x,state.player.y,site.x,site.y));
  const close=withinReach(state.player,site,TOWN_ENTRY_RANGE);
  const role=PLACE_ROLES.get(placeRoles,site.id);
  const holding=site.id===HOLD.siteId?state.player.holding:null;
  html='<div class="smallcaps">'+esc(role.title)+' · '+esc(holding?.owned?state.player.name:holding?'Renegade garrison':f.name)+'</div><h2>'+esc(site.name)+'</h2><div class="banner-strip" style="background:'+(holding?.owned?'#83d6ac':f.color)+'"></div>';
  html+='<p>'+esc(settlementRoleText(site))+'</p>';
  html+='<div class="smallcaps">'+(close?'YOU ARE AT THE GATES':'DISTANCE: '+distance+' MAP UNITS')+'</div>';
  if(close&&holding&&!holding.owned)html+=renderActions([{act:'visit',id:site.id,label:'Open siege camp',primary:true}]);
  else if(close){const terms=recruitmentTerms(site);html+=renderActions([{act:'visit',id:site.id,label:holding?.owned?'Enter your castle':'🏰 Enter settlement',primary:true},{act:'recruit',id:site.id,label:terms.access?'⚔ Recruit up to '+terms.count+' · '+terms.unit+' denars each':'⚔ Recruitment denied · outlawed',disabled:!terms.access||terms.count<1},{act:'food',id:site.id,label:'🍞 Buy provisions at local market'},{act:'rest',id:site.id,label:'🛌 Rest at an inn · 20 denars'},{act:'rumors',id:site.id,label:'📜 Ask for local rumors'}])}
  else html+=renderActions([{act:'travelSettlement',id:site.id,label:'➤ Travel to '+site.name,primary:true}]);
  html+='<p class="subtle">'+esc(role.overview)+'</p>';
 }else if(selected.type==='party'){
  const enemy=state.parties.find(p=>p.id===selected.id);
  if(!enemy||!enemy.active){selected={type:'land'};return refreshInspector()}
  const noble=state.nobleParties.get(enemy.id);
  const mission=CORRIDORS.mission(state.corridor,enemy.id);
  const label=partyName(enemy);
  html='<div class="smallcaps">'+(noble?'NOBLE ESCORT':'ROAMING PARTY')+'</div><h2>'+esc(label)+'</h2><div class="banner-strip" style="background:'+(noble?'#edce88':enemy.kind==='bandit'?'#c57966':F[enemy.faction].color)+'"></div>';
  html+='<p>Party size: <b>'+enemy.strength+'</b>. Distance: '+Math.round(dist(state.player.x,state.player.y,enemy.x,enemy.y))+' map units.</p>';
  if(noble)html+='<div class="eventbox"><b>'+esc(HOUSES[noble.houseId].name)+'</b><p>'+esc(nobleActivity(noble))+'</p>'+
   (noble.dependents?.length?'<p>With '+esc(noble.dependents.map(person=>person.name).join(', '))+'</p>':'')+'</div>';
  else if(mission)html+='<div class="eventbox"><b>'+esc(S[mission.originId].name)+' → '+esc(S[mission.destinationId].name)+'</b><p>'+
   (mission.kind==='shipment'?mission.quantity+' grain bound for Redmarsh.':'Castle guards protecting the supply road.')+'</p></div>';
  else html+='<div class="eventbox"><b>'+esc(enemy.kind==='bandit'?'Hostile raiders':'Traveling party')+'</b><p>'+
   (enemy.kind==='bandit'?'Bandits threaten the roads. Follow them to negotiate, flee, or enter a real battle.':
   (enemy.targetPartyId!=null?(enemy.kind==='patrol'?'Patrolling against nearby outlaws.':enemy.kind==='bandit'?'Hunting a merchant caravan.':'Moving between markets.'):
    'You can speak, trade or challenge this party after catching it.'))+'</p></div>';
  const nearby=withinReach(state.player,enemy,PARTY_ENCOUNTER_RANGE);
  html+=renderActions([{act:'travelParty',id:enemy.id,
   label:state.followPartyId===enemy.id?'◎ Following · route updating':'➤ Follow moving party',primary:true},
   ...(mission?.kind==='shipment'?[{act:'escortConvoy',id:enemy.id,label:'Escort to Redmarsh'}]:[]),
   {act:'meetParty',id:enemy.id,label:'💬 Meet this party',disabled:!nearby}]);
 }else if(selected.type==='landmark'){
  const place=landmarkAt(selected.id);
  if(!place){selected={type:'land'};return refreshInspector()}
  const d=Math.round(dist(state.player.x,state.player.y,place.x,place.y));
  const [role,description]=landmarkRole(place);
  html='<div class="smallcaps">'+esc(role)+' · '+esc(W.factions[place.faction]?.name||'Wilderness')+'</div>'+
   '<h2>'+esc(place.icon)+' '+esc(place.name)+'</h2>'+
   '<div class="banner-strip" style="background:#bda66f"></div>'+
   '<p>'+esc(description)+' · '+d+' map units</p>';
  const close=withinReach(state.player,place,LANDMARK_RANGE);
  html+=renderActions([{act:'travelLandmark',id:place.id,label:close?'Open '+role.toLowerCase():'➤ Travel to '+place.name,primary:true}]);
 }else{
  const p=state.player,land=W.tileAt(p.x,p.y),region=currentRegion();
  html='<div class="smallcaps">EXPLORING ASTERRA</div><h2>'+esc(region.name)+'</h2><div class="banner-strip" style="background:'+region.color+'"></div>';
  const biomeNames={taiga:'northern evergreen forest',tundra:'windy tundra',
   rainforest:'humid southern forest',scrub:'arid scrubland',
   steppe:'open grass steppe',desert:'sun-baked desert',
   forest:'temperate woodland',hills:'rolling highland',
   mountain:'mountain range',marsh:'wetland',river:'river crossing',
   snow:'snow-covered land',grass:'fertile grassland',sea:'coastal water'};
  html+='<p>'+esc(region.trait)+'. The landscape here is '+esc(biomeNames[land.kind]||land.kind)+
   ', shaped by a north-to-south climate and local rainfall.</p>';
  html+='<div class="eventbox"><b>Current objective</b><p>'+esc(questText())+'</p></div>';
  html+=renderActions([{act:'nearest',label:'➤ Find nearest settlement',primary:true},{act:'partyPanel',label:'⚔ Review your army'},{act:'factions',label:'🛡 Explore 10 factions'}]);
 }
 box.innerHTML=html;inspectorDirty=false;
}
// World Atlas is accessible before creating a character. It uses the exact
// live map renderer, not a separately illustrated or hand-edited map.
const atlasCanvas=$('atlasCanvas'),atlasCtx=atlasCanvas.getContext('2d');
let atlasView={w:940,h:570},atlasCam={x:W.WIDTH/2,y:W.HEIGHT/2,zoom:.07},atlasDrag=null;
function resetAtlas(){
 const rect=atlasCanvas.getBoundingClientRect();
 atlasView={w:Math.max(1,rect.width),h:Math.max(1,rect.height)};
 atlasCam.x=W.WIDTH/2;atlasCam.y=W.HEIGHT/2;
 atlasCam.zoom=Math.min(atlasView.w/W.WIDTH,atlasView.h/W.HEIGHT)*.94;
 drawAtlas();
}
function drawAtlas(){
 if($('screenAtlas').classList.contains('hidden'))return;
 const rect=atlasCanvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
 atlasView={w:Math.max(1,rect.width),h:Math.max(1,rect.height)};
 const sw=Math.ceil(atlasView.w*dpr),sh=Math.ceil(atlasView.h*dpr);
 if(atlasCanvas.width!==sw||atlasCanvas.height!==sh){atlasCanvas.width=sw;atlasCanvas.height=sh}
 atlasCtx.setTransform(dpr,0,0,dpr,0,0);
 atlasCtx.clearRect(0,0,atlasView.w,atlasView.h);
 atlasCtx.fillStyle='#294c59';atlasCtx.fillRect(0,0,atlasView.w,atlasView.h);
 atlasCtx.translate(atlasView.w/2,atlasView.h/2);
 atlasCtx.scale(atlasCam.zoom,atlasCam.zoom);
 atlasCtx.translate(-atlasCam.x,-atlasCam.y);
 window.UAMapPainter.draw(atlasCtx,W,atlasCam,atlasView,{borders:true,roads:true});
 for(const site of S){
  if(site.type==='capital'||!settlementMapVisible(site,atlasCam.zoom))continue;
  const radius=Math.max(settlementGlyphRadius(site),site.marketTier==='hub'?3/atlasCam.zoom:0);
  paintSettlementMarker(atlasCtx,site,radius);
 }
 for(const f of F){
  const x=f.capital[0],y=f.capital[1];
  atlasCtx.fillStyle='#13241b';atlasCtx.beginPath();atlasCtx.arc(x,y,54,0,Math.PI*2);atlasCtx.fill();
  atlasCtx.strokeStyle=f.color;atlasCtx.lineWidth=14;atlasCtx.stroke();
  atlasCtx.fillStyle='#f3e0ab';atlasCtx.beginPath();atlasCtx.arc(x,y,18,0,Math.PI*2);atlasCtx.fill();
  atlasCtx.font='bold 153px Georgia,serif';atlasCtx.textAlign='center';atlasCtx.textBaseline='top';
  atlasCtx.lineWidth=15;atlasCtx.strokeStyle='#11231ddd';
  atlasCtx.strokeText(f.name,x,y+65);atlasCtx.fillStyle='#f6e7bf';atlasCtx.fillText(f.name,x,y+65);
 }
}
function atlasZoom(mult,clientX,clientY){
 const w=atlasView.w,h=atlasView.h;
 const x=clientX===undefined?w/2:clientX,y=clientY===undefined?h/2:clientY;
 const wx=atlasCam.x+(x-w/2)/atlasCam.zoom,wy=atlasCam.y+(y-h/2)/atlasCam.zoom;
 const minZoom=Math.min(w/W.WIDTH,h/W.HEIGHT)*.8;
 atlasCam.zoom=clamp(atlasCam.zoom*mult,minZoom,1.1);
 atlasCam.x=clamp(wx-(x-w/2)/atlasCam.zoom,0,W.WIDTH);
 atlasCam.y=clamp(wy-(y-h/2)/atlasCam.zoom,0,W.HEIGHT);
 drawAtlas();
}
function openAtlas(){
 openModal('screenAtlas');resetAtlas();
}
atlasCanvas.addEventListener('pointerdown',e=>{
 atlasCanvas.setPointerCapture(e.pointerId);
 atlasDrag={startX:e.clientX,startY:e.clientY,x:atlasCam.x,y:atlasCam.y};
});
atlasCanvas.addEventListener('pointermove',e=>{
 if(!atlasDrag)return;
 atlasCam.x=clamp(atlasDrag.x-(e.clientX-atlasDrag.startX)/atlasCam.zoom,0,W.WIDTH);
 atlasCam.y=clamp(atlasDrag.y-(e.clientY-atlasDrag.startY)/atlasCam.zoom,0,W.HEIGHT);
 drawAtlas();
});
atlasCanvas.addEventListener('pointerup',()=>atlasDrag=null);
atlasCanvas.addEventListener('pointercancel',()=>atlasDrag=null);
atlasCanvas.addEventListener('wheel',e=>{
 e.preventDefault();const r=atlasCanvas.getBoundingClientRect();
 atlasZoom(e.deltaY<0?1.18:1/1.18,e.clientX-r.left,e.clientY-r.top);
},{passive:false});
function factionDiplomacyLabel(id){
 if(!state?.diplomacy)return 'Peace · new campaigns begin here';
 const wars=state.diplomacy.wars.filter(w=>w.a===id||w.b===id).map(w=>F[w.a===id?w.b:w.a].name);
 const allies=state.diplomacy.alliances.filter(w=>w.a===id||w.b===id).map(w=>F[w.a===id?w.b:w.a].name);
 const heat=state.diplomacy.tension[id].reduce((n,value,index)=>n+(index===id?0:value),0)/Math.max(1,F.length-1);
 return wars.length?'At war with '+wars.join(', '):allies.length?'Allied with '+allies.join(', '):heat>=40?'In a rivalry':heat>=18?'Tense peace':'At peace';
}
function showFactionDetails(id){
 selectedFaction=id;const f=F[id],standing=state?.player.reputation[id]||0;
 document.querySelectorAll('[data-faction]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.faction)===id));
 const relations=F.filter(other=>other.id!==id).map(other=>({other,value:factionRelation(id,other.id),war:factionsAtWar(id,other.id),ally:factionsAllied(id,other.id),tension:factionTension(id,other.id)}))
  .sort((a,b)=>b.value-a.value);
 const current=state?factionDiplomacyLabel(id):'Peace · new campaigns begin in peace';
 const recent=state?.diplomacy.history.slice(0,4)||[];
 const relationList=relations.map(r=>'<span class="diplomacy-chip '+(r.war?'war':r.ally?'ally':r.tension>=40?'rivalry':r.tension>=18?'tense':'peace')+'"><b>'+esc(r.other.name)+'</b> '+(r.war?'⚔ War':r.ally?'◆ Ally':r.tension>=40?'Rivalry':r.tension>=18?'Tense':'Peace')+' · '+r.value+'</span>').join('');
 const news=recent.length?recent.map(e=>'<li><b>Day '+e.day+'</b> · '+esc(e.text)+'</li>').join(''):'<li>Trade ties and border incidents will emerge as your campaign advances.</li>';
 const finances=new Map((state?.nobleHouses.houses||[]).map(house=>[house.houseId,house]));
 const houses=HOUSES.filter(h=>h.faction===id).map(h=>{
  const noble=nobleByHouse(h.id),family=houseFamily(h.id);
  const economy=finances.get(h.id);
  const retinueSize=economy?.retinues.reduce((sum,retinue)=>sum+retinue.strength,0);
  const holdings=economy?.holdings.filter(id=>id!==h.seatId).map(id=>{
   const site=S[id],resource=ITEMS[site.specialty]?.name;
   return '<li>'+esc(site.name+(resource?' · '+resource:''))+'</li>';
  }).join('');
  return '<article class="house-card"><b>'+esc(h.name)+'</b><small>'+esc(houseLeader(h))+' · '+esc(S[h.seatId].name)+'</small>'+
   (noble?'<small>'+esc(nobleActivity(noble))+'</small>':'')+
   (state?'<small>'+houseFavor(h)+' / 16 favor to recruit retainers</small>':'')+
   (economy?'<small>'+economy.treasury.toLocaleString()+' denars · '+retinueSize+' in household retinues</small>':'')+
   (holdings?'<details class="house-family"><summary>Holdings · '+(economy.holdings.length-1)+'</summary><ul>'+holdings+'</ul></details>':'')+
   (family.length?'<details class="house-family"><summary>Family · '+family.length+'</summary>'+familyTreeMarkup(family,'find')+'</details>':'')+'</article>';
 }).join('');
 const troops=f.troops.map((name,tier)=>'<div><small>Tier '+(tier+1)+'</small><b>'+esc(name)+'</b><small>'+esc(loadoutDescription(kingdomLoadout(id,tier)))+'</small></div>').join('');
 const branches=ARMORY.branchSlots(id).filter(slot=>slot.tier===1);
 const paths=branches.length?'<div class="smallcaps">PROMOTION PATHS</div><div class="trooptree">'+
  branches.map(({name,tier,unitId})=>{
   const branch=ARMORY.getBranch(id,tier,unitId),veteran=ARMORY.getBranch(id,2,branch.next);
   return '<div><small>'+esc(unitId==='val-retainer'?'House recruitment':f.troops[0])+'</small><b>'+esc(name)+'</b><small>→ '+esc(veteran.name)+'</small></div>';
  }).join('')+'</div>':'';
 $('factionDetail').innerHTML='<h3><span style="color:'+f.color+'">'+esc(f.symbol)+'</span> '+esc(f.name)+'</h3>'+
  '<p>'+esc(f.culture)+'. '+esc(f.trait)+'.</p><div class="smallcaps">NOBLE HOUSES</div><div class="house-list">'+houses+'</div>'+
  '<div class="smallcaps">STANDARD TROOP LOADOUTS</div><div class="trooptree">'+troops+'</div>'+paths+
  '<div class="diplomacy-board"><b>Foreign affairs · '+esc(current)+'</b><div class="diplomacy-relations">'+relationList+
  '</div><details><summary>Recent world news</summary><ul>'+news+'</ul></details></div>'+
  '<p><b>Your standing:</b> '+standingLabel(standing)+' ('+(standing>0?'+':'')+standing+')</p>';
}
function openFactions(){
 $('factionGrid').innerHTML=F.map(f=>'<button class="faction-card" data-faction="'+f.id+'"><span class="faction-flag" style="background:'+f.color+'">'+esc(f.symbol)+'</span><span><strong>'+esc(f.name)+'</strong><small>'+esc(f.culture)+'</small><small>'+esc(f.trait)+'</small><small class="faction-peace">'+esc(factionDiplomacyLabel(f.id))+'</small></span></button>').join('');
 openModal('screenFactions');showFactionDetails(selectedFaction);
}
function findFamilyMember(id){
 const person=state?.people?.get(id);
 if(!person)return;
 const noble=nobleForPerson(id),party=noble?.party,site=S[personSite(person)];
 const position=party?.active?party:site;
 if(!position)return;
 modalStack=[];showScreen(null);
 selected=party?.active?{type:'party',id:party.id}:{type:'settlement',id:site.id};
 camera.x=position.x;camera.y=position.y;focus=false;lastMini=0;inspectorDirty=true;
 $('sidebar').classList.add('mobile-hide');$('inspector').classList.remove('mobile-hide');
 refreshInspector();refreshUI();
}
function quantityChoices(kind,id){
 if(kind==='promote')return promotionOptions(id).map(option=>({
  ...option,detail:loadoutDescription(option.loadout)||ARMORY.roles[option.role]?.label||option.role||''
 }));
 const site=S[id],terms=recruitmentTerms(site);
 const reason=!terms.access?'Recruitment denied while outlawed.':
  !terms.available?(rosterCount()>=MAXPARTY?'Your company is full.':'No volunteers are available.'):'You cannot afford a recruit.';
 return [{id:'volunteers',name:F[site.faction].troops[0],max:terms.max,unitCost:terms.unit,wageChange:terms.dailyWage,
  detail:loadoutDescription(kingdomLoadout(site.faction,0)),reason}];
}
function quantityQuote(choice,amount,action){
 const valid=Number.isInteger(amount)&&amount>=1&&amount<=choice.max;
 const total=valid?choice.unitCost*amount:0;
 const currentWages=dailyWages(),newWages=dailyWages(valid?choice.wageChange*amount:0);
 const wageDelta=newWages-currentWages;
 const detail=!choice.max?(choice.reason||'No troops are eligible.'):
  !valid?'Choose a whole number from 1 to '+choice.max+'.':
  'Wages '+(wageDelta>=0?'+':'')+wageDelta+' per day · '+newWages+' total';
 return {valid,detail,label:valid?action+' '+amount+' · '+total+' denars':action};
}
function renderQuantityAction(kind,id){
 const choices=quantityChoices(kind,id);
 if(!choices.length)return'';
 const choice=choices.find(option=>option.max>0)||choices[0];
 const count=choice.max>0?1:0,action=kind==='recruit'?'Recruit':'Promote';
 const quote=quantityQuote(choice,count,action);
 const key=kind+'-qty-'+id;
 const destSelect=choices.length>1?'<label for="'+key+'-path">Promotion destination<select id="'+key+'-path" data-quantity-choice>'+
  choices.map(option=>'<option value="'+esc(option.id)+'"'+(option.id===choice.id?' selected':'')+'>'+esc(option.name)+'</option>').join('')+'</select></label>':
  '<b class="quantity-title">'+(kind==='promote'?'Promote to ':'')+esc(choice.name)+'</b>';
 return '<div class="quantity-action" data-quantity-kind="'+kind+'" data-quantity-id="'+id+'" data-default-choice="'+esc(choice.id)+'">'+
  '<div>'+destSelect+'<small class="quantity-meta" data-quantity-details>'+esc(choice.detail)+'</small></div>'+
  '<div><label for="'+key+'">Quantity</label><div class="quantity-controls">'+
  '<button type="button" class="btn" data-quantity-step="-1" aria-label="Decrease quantity" disabled>−</button>'+
  '<input class="quantity-value" id="'+key+'" data-quantity-input type="number" inputmode="numeric" step="1" min="1" max="'+Math.max(1,choice.max)+'" value="'+count+'"'+(!choice.max?' disabled':'')+'>'+
  '<button type="button" class="btn" data-quantity-step="1" aria-label="Increase quantity"'+(choice.max<=1?' disabled':'')+'>+</button></div></div>'+
  '<output class="quantity-quote" data-quantity-quote aria-live="polite">'+esc(quote.detail)+'</output>'+
  '<button type="button" class="btn primary quantity-confirm" data-quantity-confirm'+(!quote.valid?' disabled':'')+'>'+esc(quote.label)+'</button></div>';
}
function quantityControls(panel){
 const {quantityKind:kind,quantityId,defaultChoice}=panel.dataset,id=Number(quantityId);
 const dropdown=panel.querySelector('[data-quantity-choice]');
 const choices=quantityChoices(kind,id);
 const choice=choices.find(option=>option.id===(dropdown?.value??defaultChoice))||choices[0];
 return {kind,id,choice,input:panel.querySelector('[data-quantity-input]'),action:kind==='recruit'?'Recruit':'Promote'};
}
function updateQuantityAction(panel,resetAmount=false){
 const {input,choice,action}=quantityControls(panel);
 if(!choice)return;
 const max=choice.max;
 input.max=String(Math.max(1,max));
 input.disabled=max<1;
 if(resetAmount)input.value=String(max>0?clamp(Math.floor(Number(input.value)||1),1,max):0);
 const amount=Number(input.value);
 const quote=quantityQuote(choice,amount,action);
 const confirm=panel.querySelector('[data-quantity-confirm]');
 confirm.disabled=!quote.valid;confirm.textContent=quote.label;
 panel.querySelector('[data-quantity-step="-1"]').disabled=max<1||amount<=1;
 panel.querySelector('[data-quantity-step="1"]').disabled=max<1||amount>=max;
 panel.querySelector('[data-quantity-details]').textContent=choice.detail;
 panel.querySelector('[data-quantity-quote]').textContent=quote.detail;
}
function companyStat(value,label){
 return '<div class="company-stat"><b>'+esc(value)+'</b><small>'+esc(label)+'</small></div>';
}
function trooperInspector(group,index){
 const options=group.members.map((member,slot)=>'<option value="'+slot+'">Soldier '+member.id+
  (slot>=group.count-group.wounded?' · Wounded':'')+'</option>').join('');
 return '<details data-trooper-group="'+index+'"><summary>Inspect soldiers</summary>'+
  '<label>Choose a soldier <select data-trooper-slot>'+options+'</select></label>'+
  '<div data-trooper-stats></div></details>';
}
function updateTrooperInspector(details){
 const group=state.player.roster[Number(details.dataset.trooperGroup)];
 const slot=Number(details.querySelector('[data-trooper-slot]').value);
 if(!group?.members[slot])return;
 const member=group.members[slot],build=memberBattleLoadout(group,member);
 details.querySelector('[data-trooper-stats]').innerHTML='<p>'+esc(loadoutDescription(build))+'</p>'+
  CHAR_UI.renderStats(troopCharacter(group,slot,build),{readOnly:true});
}
function specialistPanel(){
 const choices=availableSpecialists(),assigned=state.player.specialistAssignments;
 const roles=Object.entries(SPECIALISTS.ROLES).map(([id,role])=>{
  const effective=specialistFor(id),selected=assigned[id],heroSkill=state.player.profile.skills[role.skill];
  const roster=choices.slice().sort((a,b)=>a.wounded-b.wounded||
   b.profile.skills[role.skill]-a.profile.skills[role.skill]||a.id-b.id);
  const known=roster.some(member=>member.id===selected);
  const missing=typeof selected==='number'&&!known?'<option value="'+selected+'" selected disabled>Soldier '+selected+' · Unavailable</option>':'';
  const options=roster.map(member=>'<option value="'+member.id+'"'+(member.id===selected?' selected':'')+'>'+
   esc(member.name)+' · '+member.profile.skills[role.skill]+(member.wounded?' · Wounded':'')+'</option>').join('');
  const benefit=id==='scout'?(scoutRange(effective)/100).toFixed(1)+' leagues of sight':
   id==='medic'?'Treat up to '+clamp(Math.round(3+effective.effect*2),2,4)+' soldiers at an inn':
   dailyWages(0,effective.effect)+' denars and '+dailyProvisions(effective.effect)+' provisions per day';
  const backup=selected!=null&&effective.id==='hero'&&selected!=='hero'?' · '+effective.status:'';
  return '<label class="quantity-action"><span><b>'+esc(role.name)+'</b><small class="quantity-meta">'+
   esc(specialistName(effective)+' · '+benefit+backup)+'</small></span><select data-company-specialist="'+id+'">'+
   '<option value=""'+(selected==='hero'||selected===null?' selected':'')+'>'+esc(state.player.name)+' · '+heroSkill+'</option>'+
   missing+options+'</select></label>';
 }).join('');
 return '<details class="eventbox"'+(Object.values(assigned).some(Boolean)?' open':'')+
  '><summary>Company specialists</summary>'+roles+'</details>';
}
function showParty(){
 if(!state)return;
 const p=state.player,groups=p.roster.map(partyGroupStatus),recovery=fieldRestPreview();
 const healthy=groups.reduce((total,group)=>total+group.healthy,0);
 const wounded=groups.reduce((total,group)=>total+group.wounded,0);
 const readiness='<div class="company-summary">'+
  companyStat(healthy,'Battle ready')+companyStat(wounded,'Wounded')+
  companyStat(rosterCount()+' / '+MAXPARTY,'Company spaces')+companyStat(dailyWages()+' denars','Daily wages')+'</div>';
 const rest='<div class="quantity-action"><div><b class="quantity-title">Field rest</b><small class="quantity-meta">'+
  (recovery.reason?esc(recovery.reason):'Recover '+recovery.heroHeal+' hero health · '+recovery.hours+' hours · '+recovery.provisions+' provisions')+
  '</small></div><button type="button" class="btn quantity-confirm" data-field-rest'+(recovery.reason?' disabled':'')+'>Rest in the field</button></div>';
 const cards=p.roster.map((group,index)=>{
  const {healthy,wounded,ready,trainingNeeded,closestTraining}=groups[index];
  const pendingTraining=healthy>ready?' · Best progress '+closestTraining+' / '+trainingNeeded:'';
  const training=group.tier>=2?'Elite rank':ready+' ready to promote'+pendingTraining;
  const loadout=memberBattleLoadout(group,group.members[0]);
  return '<article class="eventbox company-roster-card" data-company-group="'+index+'"><header>'+
   '<b tabindex="-1" data-company-group-heading>'+group.count+' × '+esc(troopName(group))+'</b>'+
   '<small class="quantity-meta">'+healthy+' fit · '+wounded+' wounded</small></header>'+
   '<p>'+esc(loadoutDescription(loadout))+'</p><p>'+esc(training)+'</p>'+
   trooperInspector(group,index)+'</article>';
 }).join('');
 $('partyModalContent').innerHTML=readiness+specialistPanel()+rest+(cards||'<p>No troops in your company.</p>');
 $('partyPrisonerNotice').textContent='';renderPrisoners();
 openModal('screenParty');
}
function loadoutDescription(loadout){
 if(!loadout)return '';
 return [ARMORY.roles[loadout.role].label,loadout.weaponName,loadout.sidearmName?loadout.sidearmName+' sidearm':'',
  loadout.armor+' armor',loadout.shield?loadout.shield+' shield':''].filter(Boolean).join(' · ');
}
function showCharacter(){
 if(!state)return;const p=state.player,f=F[p.origin];
 const portrait=CHAR_UI?.portraitMarkup?.({...p.appearance,age:p.age},p.name+' portrait')||'<div class="hero-icon">'+esc(f.symbol)+'</div>';
 const stats=CHAR_UI.renderStats(p.profile,{points:p.statPoints})+renderSpecializations(p);
 const forged=currentForgedWeapon();
 const usesBow=(forged?forged.category==='bow':p.equipment.weapon==='bow');
 const bowStatus=usesBow?(p.equipment.quiver!=='quiver'?'Equip an arrow quiver':p.inventory.arrows>0?p.inventory.arrows+' arrows':'Out of arrows'):'';
 const slots=Object.entries(ITEM_SLOT_LABELS).map(([key,label])=>{
  const item=key==='weapon'&&forged?{name:forged.name,icon:'⚒'}:ITEMS[p.equipment[key]];
  return '<div class="gear-slot"><small>'+label+'</small><b>'+(item?.icon||'—')+' '+esc(item?.name||'Empty')+'</b>'+
   (key==='weapon'&&bowStatus?'<small>'+esc(bowStatus)+'</small>':'')+'</div>';
 }).join('');
 const inventory=Object.entries({...p.inventory,food:p.food}).filter(([,count])=>count>0).map(([id,count])=>{
  const item=ITEMS[id];if(!item)return'';
  const equippable=item.slot&&!item.lootOnly;
  const requirement=equippable?EQUIPMENT_RULES.check(p.profile,{itemId:id}):null;
  const advice=id==='bow'||forgeCategory(id)?showGearAdvice({itemId:id}):
   requirement?.requirements.length?CHAR_UI.renderGearRequirement(requirement):'';
  let detail=item.lootOnly?'Sell or salvage at a smithy':'';
  if(equippable){
   if(item.slot==='quiver')detail='Choose your ammo type';
   else if(!(item.slot==='weapon'&&forged)){
    const delta=item.rating-(ITEMS[p.equipment[item.slot]]?.rating||0);
    detail=delta>0?'Better by '+delta:delta<0?'Lower by '+Math.abs(delta):'Similar rating';
   }
  }
  return '<div class="inventory-item"><span>'+item.icon+' '+esc(item.name)+' <small>×'+count+
   (detail?' · '+esc(detail):'')+'</small>'+advice+'</span>'+
   (equippable?'<button class="btn small" type="button" data-equip="'+id+'"'+(requirement.eligible?'':' disabled')+'>Equip</button>':'')+'</div>';
 }).join('')||'<p class="subtle">Your pack is empty.</p>';
 const perkChoices=Object.entries(PERKS).map(([id,perk])=>'<article class="perk-card"><div><b>'+perk.icon+' '+esc(perk.name)+'</b><small>'+esc(perk.description)+'</small></div><button class="btn small" data-perk="'+id+'" '+(p.perkPoints<1||p.perks.includes(id)?'disabled':'')+'>'+(p.perks.includes(id)?'Learned':'Learn')+'</button></article>').join('');
 const learned=p.perks.length?p.perks.map(id=>'<span class="statuspill">'+PERKS[id].icon+' '+esc(PERKS[id].name)+'</span>').join(' '):'<p class="subtle">Choose a perk when you earn a perk point. One is granted every three levels.</p>';
 $('characterModalContent').innerHTML='<div class="hero-card">'+portrait+'<div class="hero-name">'+esc(p.name)+'</div><div class="hero-sub">Age '+p.age+' · '+esc(f.culture)+' · '+esc(p.background)+'</div><div class="statgrid"><div class="stat"><div class="stat-label">Level</div><div class="stat-value">'+p.level+'</div></div><div class="stat"><div class="stat-label">Experience</div><div class="stat-value">'+p.xp+'/'+(p.level*125)+'</div></div><div class="stat"><div class="stat-label">Renown</div><div class="stat-value">'+p.renown+'</div></div><div class="stat"><div class="stat-label">Health</div><div class="stat-value">'+p.hp+'%</div></div><div class="stat"><div class="stat-label">Company morale</div><div class="stat-value">'+Math.round(p.morale)+'/100</div></div></div></div>'+stats+'<div class="section-caption">PERKS · '+p.perkPoints+' POINTS · '+p.perks.length+' LEARNED</div><div class="perk-list">'+learned+perkChoices+'</div><div class="section-caption">EQUIPPED GEAR</div><div class="gear-slots">'+slots+'</div><div class="section-caption">INVENTORY</div><div class="inventory-list">'+inventory+'</div><p class="subtle">Gear ratings compare equipment within its slot. Bow attacks need arrows; a stone pouch enables manual rock throws.</p>';
 smithyUI?.showCharacter();
 openModal('screenCharacter');
}
function showOptions(){
 const o=state?state.options:settingsDefault;
 $('optBorders').checked=o.borders;$('optLabels').checked=o.labels;
 $('optRoads').checked=o.roads;$('optMinimap').checked=o.minimap;$('optFollow').checked=o.follow;
 openModal('screenOptions');
}
function saveOptions(){
 const changed={borders:$('optBorders').checked,labels:$('optLabels').checked,
  roads:$('optRoads').checked,minimap:$('optMinimap').checked,follow:$('optFollow').checked};
 Object.assign(settingsDefault,changed);
 try{localStorage.setItem('ua-settings-v1',JSON.stringify(settingsDefault))}catch(e){}
 if(state){state.options={...changed};saveGame(true);inspectorDirty=true}
 closeModal();refreshUI();
}
function validateSave(raw){
 return !!raw&&raw.version===VERSION&&raw.player&&typeof raw.player.name==='string'&&
  Number.isFinite(raw.player.x)&&Number.isFinite(raw.player.y)&&Number.isFinite(raw.player.gold)&&
  Number.isInteger(raw.player.origin)&&raw.player.origin>=0&&raw.player.origin<F.length&&
  Array.isArray(raw.player.roster)&&raw.player.roster.every(g=>g&&Number.isInteger(g.faction)&&g.faction>=0&&g.faction<F.length&&
   Number.isInteger(g.tier)&&g.tier>=0&&g.tier<=2&&Number.isFinite(g.count)&&g.count>=0);
}
function applySaveImport(raw,label){
 if(!validateSave(raw)){notify('That file is not a valid Untitled Armies campaign save.');return false}
 const previousState=state,previousSelection=selected,previousCamera={...camera},previousFocus=focus;
 const previousScreen=screens.find(id=>!$(id).classList.contains('hidden'))||null;
 const previousStack=modalStack;
 const wasGameHidden=$('game').classList.contains('hidden');
 const previousSettlements=S.map(site=>({prosperity:site.prosperity,garrison:site.garrison}));
 let previousSave,previousBackup;
 try{
  previousSave=localStorage.getItem(KEY);
  previousBackup=localStorage.getItem(KEY+'-backup-1');
  localStorage.setItem(KEY,JSON.stringify(raw));
 }catch(e){notify('Could not import the save. Check available device storage.');return false}
 if(!loadGame()){
  try{
   if(previousSave===null)localStorage.removeItem(KEY);
   else localStorage.setItem(KEY,previousSave);
  }catch(e){notify('Could not restore the saved file. Check available device storage.')}
  state=previousState;selected=previousSelection;camera=previousCamera;focus=previousFocus;
  modalStack=previousStack;restoreSettlementState(previousSettlements);
  $('game').classList.toggle('hidden',wasGameHidden);
  showScreen(previousScreen);resize();inspectorDirty=true;
  if(state)refreshUI();
  refreshContinue();
  return false;
 }
 if(previousSave){
  try{
   localStorage.setItem(KEY+'-backup-2',previousBackup||previousSave);
   localStorage.setItem(KEY+'-backup-1',previousSave);
  }catch(e){}
 }
 refreshContinue();notify(label+' loaded.');return true;
}
function exportSave(){
 if(state)saveGame(true);
 let raw;try{raw=localStorage.getItem(KEY)}catch(e){}
 if(!raw){notify('There is no campaign save to export yet.');return}
 const blob=new Blob([raw],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='untitled-armies-campaign.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 notify('Campaign save exported to your device.');
}
function restoreBackup(slot){
 let raw;try{raw=JSON.parse(localStorage.getItem(KEY+'-backup-'+slot)||'null')}catch(e){}
 if(!raw){notify(slot===1?'No previous save is available yet.':'No older backup is available yet.');return}
 applySaveImport(raw,'Backup');
}
function importSaveFile(){ $('importSaveFile').click() }
function readImportFile(file){
 if(!file)return;const reader=new FileReader();reader.onload=()=>{try{applySaveImport(JSON.parse(reader.result),'Campaign save')}catch(e){notify('Could not read that campaign save file.')}};
 reader.onerror=()=>notify('Could not read that file.');reader.readAsText(file);
}
function button(id,action){$(id).addEventListener('click',action)}
function lockLandscape(){try{if(screen.orientation?.lock)screen.orientation.lock('landscape').catch(()=>{})}catch(e){}}
function fullscreenActive(){return !!(document.fullscreenElement||document.webkitFullscreenElement)}
function syncFullscreen(){
 const active=fullscreenActive(),label=active?'Exit fullscreen':'Enter fullscreen';
 $('menuFullscreen').textContent=active?'↙ Exit fullscreen':'⛶ Fullscreen';
 $('mapFullscreen').textContent=active?'↙':'⛶';
 for(const id of ['menuFullscreen','mapFullscreen']){
  const control=$(id);
  control.setAttribute('aria-pressed',String(active));
  control.setAttribute('aria-label',label);
  control.title=label;
 }
}
async function toggleFullscreen(){
 try{
  if(fullscreenActive()){
   const stop=document.exitFullscreen||document.webkitExitFullscreen;
   if(!stop)throw Error('Fullscreen exit unavailable');
   await stop.call(document);
  }else{
   const root=document.documentElement;
   const start=root?.requestFullscreen||root?.webkitRequestFullscreen;
   if(!start)throw Error('Fullscreen unavailable');
   await start.call(root);
   if(fullscreenActive())lockLandscape();
  }
  syncFullscreen();
 }catch(e){notify('Fullscreen is unavailable here. Try opening the game in your browser.')}
}
function aftermathInnSite(){
 const player=state?.player;
 if(!player||(player.hp>35&&!player.roster.some(group=>group.wounded)))return null;
 const town=W.closestSettlement(player.x,player.y);
 return town&&dist(player.x,player.y,town.x,town.y)<=TOWN_ENTRY_RANGE?town:null;
}
function hasTravelOrder(){return state.followPartyId!=null||state.pathIndex<state.path.length}
function stopWaiting(){state.waiting=false;state.waitSpeed=1}
function setWaitSpeed(speed){
 if(!state||menuOpen||![1,2,4].includes(speed))return;
 state.path=[];state.pathIndex=0;state.targetSettlement=null;state.targetLandmark=null;state.followPartyId=null;state.escortPartyId=null;
 keys.clear();
 state.waiting=true;state.waitSpeed=speed;state.pausedManual=false;state.paused=false;
 refreshUI();
}
function togglePause(){
 if(!state||menuOpen)return;
 if(state.waiting)stopWaiting();
 else if(hasTravelOrder()){
  state.pausedManual=!state.pausedManual;
  state.paused=state.pausedManual;
 }else{setWaitSpeed(1);return}
 refreshUI();
}
button('encounterTalk',()=>{
 const p=state?.parties.find(x=>x.id===selected?.id);if(!p)return;
 const noble=state.nobleParties.get(p.id);
 if(noble){$('encounterDialogue').textContent=personDialogue(state.people.get(noble.personId),p);return}
 const line=p.kind==='bandit'?'The outlaw chief demands coin and threatens passing villagers.':
  p.kind==='caravan'?'The merchants seek a market in '+W.closestSettlement(p.x,p.y).name+'.':
  'The patrol captain warns of raiders and trouble at the border.';
 $('encounterDialogue').innerHTML='<b>'+esc(partyName(p))+'</b><p>'+esc(line)+'</p>';
});
button('encounterNobleRoads',()=>{
 const party=state?.parties.find(x=>x.id===selected?.id&&x.active&&x.kind==='noble');
 if(party)$('encounterDialogue').textContent=personDialogue(state.people.get(party.personId),party,true);
});
$('encounterFamilyActions').addEventListener('click',event=>{
 const action=event.target.closest('[data-encounter-person]');
 const noble=state?.nobleParties.get(selected?.id);
 const person=action&&noble?.dependents?.find(person=>person.id===action.dataset.encounterPerson);
 if(person)$('encounterDialogue').textContent=personDialogue(person,noble.party);
});
button('encounterTrade',()=>{
 const party=state?.parties.find(x=>x.id===selected?.id);if(!party||party.kind==='noble')return;
 if(CORRIDORS.mission(state.corridor,party.id)?.kind==='shipment'){startEscort(party.id);return}
 if(party.kind==='caravan'){
  if(party.cargo?.resource!=='food'||party.cargo.quantity<1){$('encounterDialogue').textContent='This caravan is not carrying provisions right now.';return}
  const price=Math.max(1,Math.round(party.cargo.unitPrice||30));
  if(state.player.gold<price){$('encounterDialogue').textContent='You need '+price+' denars.';return}
  state.player.gold-=price;state.player.food+=8;if(party.faction!==state.player.origin){setFactionRelation(state.player.origin,party.faction,factionRelation(state.player.origin,party.faction)+1);setFactionTension(state.player.origin,party.faction,factionTension(state.player.origin,party.faction)-1)}party.cargo.quantity--;
  if(party.cargo.quantity<=0){party.cargo=null;party.tradeTargetId=null;party.path=[];party.pathIndex=0}
  log('Purchased eight provisions from a traveling caravan for '+price+' denars.');
  $('encounterDialogue').textContent='Trade complete: +8 provisions, -'+price+' denars.';
  saveGame(true);refreshUI();
 }else $('encounterDialogue').textContent='The captain shares news of bandits on the road.';
});
button('encounterFight',()=>{if(selected?.id!=null)skirmish(selected.id)});
button('encounterDeploy',()=>{if(selected?.id!=null)skirmish(selected.id,true)});
function resumeInterruptedFollow(){
 const id=state.escortPartyId??state.interruptedFollowId;
 state.interruptedFollowId=null;
 if(id!=null)followParty(id,state.escortPartyId===id);
}
function leaveEncounter(){
 state.lastEncounter=state.day+state.hour/24;
 state.path=[];state.pathIndex=0;closeModal();notify('You leave the party behind.');
 resumeInterruptedFollow();
}
button('encounterLeave',leaveEncounter);
button('aftermathContinue',()=>{showScreen(null);resumeInterruptedFollow();refreshUI()});
button('aftermathInn',()=>{
 const town=aftermathInnSite();
 if(!town)return;
 state.interruptedFollowId=null;
 showScreen(null);showTown(town.id);setTownView('inn');
});
button('menuFullscreen',toggleFullscreen);
button('mapFullscreen',toggleFullscreen);
document.addEventListener('fullscreenchange',syncFullscreen);
document.addEventListener('webkitfullscreenchange',syncFullscreen);
button('menuNew',()=>{lockLandscape();selectNew()});button('menuContinue',()=>{lockLandscape();loadGame()});
button('menuFactions',openFactions);button('menuAtlas',openAtlas);button('menuOptions',showOptions);
button('createStart',()=>{lockLandscape();startCampaign()});button('createCancel',()=>showScreen('screenMenu'));
button('landmarkClose',closeModal);
$('landmarkActions').addEventListener('click',e=>{
 const action=e.target.closest('[data-act]'),place=landmarkAt(state?.currentLandmarkId);
 if(!action||action.disabled||!place||$('screenLandmark').classList.contains('hidden')||
  !withinReach(state.player,place,LANDMARK_RANGE))return;
 switch(action.dataset.act){
  case 'scoutRoads':
   if(landmarkThreats(place,scoutRange()).length){practiceDuty('scout',10);saveGame(true)}
   renderLandmark(place,true);break;
  case 'restAtLandmark':if(!landmarkThreats(place,235).length&&fieldRest())renderLandmark(place);break;
  case 'crossLandmark':crossLandmark(place);break;
  case 'searchLandmark':if(place.kind!=='hideout')searchLandmark(place);break;
  case 'attackHideout':{
   const camp=CAMPS.byLandmark(state.hideouts,place.id);
   if(!camp)break;
   const {defenders}=CAMPS.quote(state.hideouts,camp.id,{day:state.day});
   launchCampaignBattle({id:-50000-camp.id,kind:'bandit',faction:-1,active:true,x:camp.x,y:camp.y,
    strength:defenders,banditType:camp.type,campAssaultId:camp.id});
   break;
  }
  case 'trackOutlaws':{
   const party=state.parties.find(p=>p.active&&p.kind==='bandit'&&p.id===Number(action.dataset.id));
   if(party){closeModal();followParty(party.id)}
   break;
  }
 }
});
button('atlasClose',closeModal);
button('atlasZoomIn',()=>atlasZoom(1.30));
button('atlasZoomOut',()=>atlasZoom(1/1.30));
button('atlasReset',resetAtlas);
button('factionsClose',closeModal);
button('optionsClose',closeModal);
button('optionsApply',saveOptions);
button('pauseResume',()=>{state.pausedManual=false;showScreen(null)});
button('pauseSave',()=>saveGame(false));button('pauseOptions',showOptions);
button('exportSave',exportSave);button('importSave',importSaveFile);button('restoreBackup',()=>restoreBackup(1));button('restoreOlderBackup',()=>restoreBackup(2));button('menuImport',importSaveFile);
$('importSaveFile').addEventListener('change',e=>{readImportFile(e.target.files?.[0]);e.target.value=''});
button('pauseMenu',showMenu);
button('btnMenu',()=>showScreen('screenPause'));
button('btnSave',()=>saveGame(false));
button('btnParty',showParty);button('btnCharacter',showCharacter);button('btnFactions',openFactions);
function toggleMapPanel(id){
 const phone=window.matchMedia('(max-width: 770px), (orientation: landscape) and (max-width: 1024px)').matches;
 if(phone){
  const opening=!$(id).classList.toggle('mobile-hide');
  if(opening)$(id==='sidebar'?'inspector':'sidebar').classList.add('mobile-hide');
 }else $(id).classList.toggle('desktop-hide');
}
button('btnSidebar',()=>toggleMapPanel('sidebar'));
button('btnInspect',()=>toggleMapPanel('inspector'));
button('partyClose',closeModal);
button('characterClose',closeModal);
button('townLeave',closeModal);
button('siegeLeave',closeModal);
button('btnZoomIn',()=>zoomAt(1.32));
button('btnZoomOut',()=>zoomAt(1/1.32));
button('btnCenter',()=>{resetView();notify('Camera following your character.')});
button('btnOverview',()=>{focus=false;camera.x=W.WIDTH/2;camera.y=W.HEIGHT/2;camera.zoom=.115});
document.querySelectorAll('.speed-choice').forEach(b=>b.addEventListener('click',()=>setWaitSpeed(Number(b.dataset.speed))));
button('hudPause',togglePause);button('mobilePause',togglePause);
button('mapNearest',()=>{const s=W.closestSettlement(state.player.x,state.player.y);selected={type:'settlement',id:s.id};inspectorDirty=true;refreshInspector()});
button('mapDiscover',()=>{
 if(!state)return;
 const unseen=W.landmarks.filter(v=>!state.visitedLandmarks.includes(v.id));
 const pool=unseen.length?unseen:W.landmarks;
 const nearest=pool.reduce((a,b)=>dist(state.player.x,state.player.y,a.x,a.y)<dist(state.player.x,state.player.y,b.x,b.y)?a:b);
 selected={type:'landmark',id:nearest.id};inspectorDirty=true;refreshInspector();
 notify('Discovered on the map: '+nearest.name+'. Inspect the location to travel.');
});
button('mapFaction',openFactions);
button('modalParty',showParty);
button('modalCharacter',showCharacter);
$('factionGrid').addEventListener('click',e=>{const b=e.target.closest('[data-faction]');if(b)showFactionDetails(Number(b.dataset.faction))});
$('factionDetail').addEventListener('click',event=>{
 const button=event.target.closest('[data-family-find]');
 if(button)findFamilyMember(button.dataset.familyFind);
});
function handleQuantityClick(event){
 const button=event.target.closest('[data-quantity-step],[data-quantity-confirm]');
 if(!button)return false;
 const panel=button.closest('[data-quantity-kind]');
 if(!panel||button.disabled)return true;
 const {kind,id,choice,input}=quantityControls(panel);
 if(!choice||choice.max<1)return true;
 if(button.hasAttribute('data-quantity-step')){
  const next=(Math.floor(Number(input.value))||1)+Number(button.dataset.quantityStep);
  input.value=String(clamp(next,1,choice.max));
  updateQuantityAction(panel);
  return true;
 }
 const amount=Number(input.value);
 if(!Number.isInteger(amount)||amount<1||amount>choice.max){
  updateQuantityAction(panel);return true;
 }
 if(kind==='recruit')performSettlementAction('recruit',id,amount);
 else{
  const source=state.player.roster[id];
  if(upgradeRoster(id,amount,choice.id)){
   if(canManageHolding()){renderHolding();return true}
   const roster=state.player.roster;
   const remaining=roster.indexOf(source);
   const promoted=remaining>=0?remaining:roster.findIndex(group=>
    group.faction===source.faction&&group.tier===source.tier+1&&(group.unitId||'standard')===choice.id
   );
   showParty();
   $('partyModalContent').querySelector('[data-company-group="'+promoted+'"] [data-company-group-heading]')?.focus();
  }
 }
 return true;
}
$('partyModalContent').addEventListener('toggle',event=>{
 if(event.target.open&&event.target.matches('[data-trooper-group]'))updateTrooperInspector(event.target);
},true);
$('partyModalContent').addEventListener('change',event=>{
 const select=event.target;
 if(select.matches('[data-trooper-slot]'))updateTrooperInspector(select.closest('[data-trooper-group]'));
 if(select.matches('[data-company-specialist]'))replaceSpecialist(select.dataset.companySpecialist,select.value?Number(select.value):null);
});
for(const root of [$('partyModalContent'),$('screenTown')]){
 root.addEventListener('input',event=>{
  if(!event.target.matches('[data-quantity-input]'))return;
  updateQuantityAction(event.target.closest('[data-quantity-kind]'));
 });
 root.addEventListener('change',event=>{
  if(!event.target.matches('[data-quantity-choice]'))return;
  updateQuantityAction(event.target.closest('[data-quantity-kind]'),true);
 });
}
$('partyModalContent').addEventListener('click',e=>{
 if(handleQuantityClick(e))return;
 if(e.target.closest('[data-field-rest]')){if(fieldRest())showParty();return}
});
$('partyPrisoners').addEventListener('click',e=>handlePrisonerClick(e,false));
$('characterModalContent').addEventListener('click',event=>{
 const target=event.target.closest('[data-equip],[data-stat],[data-perk],[data-specialization]');
 if(!target||target.disabled)return;
 const {equip,stat,perk,specialization}=target.dataset;
 if(equip)equipItem(equip);
 else if(stat)improveStat(stat);
 else if(perk)learnPerk(perk);
 else if(specialization)chooseSpecialization(specialization);
});
function startEscort(id){
 if(CORRIDORS.mission(state.corridor,id)?.kind!=='shipment'||!state.parties.some(p=>p.id===id&&p.active))return;
 modalStack=[];showScreen(null);followParty(id,true);saveGame(true);
}
function runCorridorAction(site,button){
 const action=button.dataset.act,id=Number(button.dataset.id),{castleId,townId,villageId}=CORRIDORS.PILOT;
 if(action==='escortConvoy'&&[townId,villageId].includes(site.id)){startEscort(id);return}
 if(action==='followCorridor'&&site.id===castleId&&CORRIDORS.mission(state.corridor,id)?.kind==='patrol'){
  modalStack=[];showScreen(null);followParty(id);return;
 }
 const kind=action==='dispatchPatrol'&&site.id===castleId?'patrol':action==='dispatchConvoy'&&site.id===villageId?'shipment':null;
 if(!kind)return;
 const result=launchCorridor(kind);
 if(!result.ok){notify(result.reason);return}
 showTown(site.id);refreshUI();saveGame(true);
 notify(kind==='patrol'?'The Valecrown patrol has departed.':'Duskford’s grain convoy has departed.');
}
$('screenTown').addEventListener('click',e=>{
 if(handlePrisonerClick(e,true))return;
 if(handleWorkshopAction(e))return;
 const audience=e.target.closest('[data-town-noble-act]');
 if(audience){townNobleAction(audience.dataset.townNobleAct,audience.dataset.noblePerson);return}
 const marketView=e.target.closest('[data-market-view]');
 if(marketView){setTownMarketView(marketView.dataset.marketView);return}
 if(handleQuantityClick(e))return;
 const section=e.target.closest('button[data-town-section]');
 if(section){$(section.dataset.townSection)?.scrollIntoView({block:'start',behavior:'smooth'});return}
 const destination=e.target.closest('button[data-town-view]');
 if(destination){setTownView(destination.dataset.townView);return}
 const action=e.target.closest('[data-act]');
 if(action){
  const site=S[state?.currentTownId];
  if(action.closest('#townCorridor')&&site&&dist(state.player.x,state.player.y,site.x,site.y)<=TOWN_ENTRY_RANGE)runCorridorAction(site,action);
  else performSettlementAction(action.dataset.act,Number(action.dataset.id));
  return;
 }
 const marketBow=e.target.closest('[data-buy-market-bow]');
 if(marketBow){if(!marketBow.disabled)buyMarketBow();return}
 const item=e.target.closest('[data-buy-item]');if(item){buyItem(item.dataset.buyItem);return}
 const sold=e.target.closest('[data-sell-resource]');if(sold){sellResource(sold.dataset.sellResource);return}
 if(e.target.closest('[data-sell-food]')){sellFood();return}
 const abandoned=e.target.closest('[data-contract-cancel]');if(abandoned){abandonContract(abandoned.dataset.contractCancel);return}
 const contract=e.target.closest('[data-contract-accept]');if(contract)acceptContract(contract.dataset.contractAccept,state.currentTownId);
});
$('townWorkshop').addEventListener('change',handleWorkshopAction);
document.querySelector('.town-nav').addEventListener('keydown',e=>{
 const current=e.target.closest('[data-town-view]');if(!current)return;
 const tabs=[...document.querySelectorAll('.town-nav [data-town-view]:not([hidden])')],index=tabs.indexOf(current);let next=index;
 if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index-1+tabs.length)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;
 e.preventDefault();setTownView(tabs[next].dataset.townView,true);
});
$('inspectorContent').addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b||!state)return;
 const id=Number(b.dataset.id),act=b.dataset.act;
 if(act==='recruit'||act==='rest'){
  performSettlementAction('visit',id);
  if(state.currentTownId===id&&!$('screenTown').classList.contains('hidden'))setTownView(act==='recruit'?'garrison':'inn');
 }
 else if(['food','rumors','visit','granary'].includes(act))performSettlementAction(act,id);
 else if(act==='travelSettlement')travelTo(S[id].x,S[id].y,id);
 else if(act==='travelParty')followParty(id);
 else if(act==='escortConvoy')startEscort(id);
 else if(act==='meetParty'){const p=state.parties.find(v=>v.id===id);if(p)openEncounter(p)}
 else if(act==='travelLandmark')exploreLandmark(id);
 else if(act==='nearest'){const site=W.closestSettlement(state.player.x,state.player.y);selected={type:'settlement',id:site.id}}
 else if(act==='partyPanel')showParty();else if(act==='factions')openFactions();
 inspectorDirty=true;refreshUI();
});
function resetMapGesture(){
 mapPointers.clear();drag=null;mapPinch=null;
}
function mapPoint(event){
 const bounds=canvas.getBoundingClientRect();
 return {x:event.clientX-bounds.left,y:event.clientY-bounds.top};
}
function mapPinchBounds(){
 const [a,b]=mapPointers.values();
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,dist(a.x,a.y,b.x,b.y))};
}
function startMapDrag(point,moved,tapRadius=7){
 drag={...point,cx:camera.x,cy:camera.y,moved,tapRadius,
  hit:moved?null:mapTarget(point),world:moved?null:toWorld(point.x,point.y)};
}
canvas.addEventListener('pointerdown',event=>{
 if(!state||menuOpen||event.button!==0||mapPointers.size>=2)return;
 const point=mapPoint(event);
 canvas.setPointerCapture(event.pointerId);
 mapPointers.set(event.pointerId,point);
 if(mapPointers.size===1){startMapDrag(point,false,event.pointerType==='touch'?14:7);return}
 const bounds=mapPinchBounds();
 mapPinch={distance:bounds.distance,zoom:camera.zoom,anchor:toWorld(bounds.x,bounds.y)};
 drag=null;focus=false;
});
canvas.addEventListener('pointermove',event=>{
 if(!mapPointers.has(event.pointerId))return;
 const point=mapPoint(event);
 mapPointers.set(event.pointerId,point);
 if(mapPinch){
  const bounds=mapPinchBounds();
  camera.zoom=clamp(mapPinch.zoom*bounds.distance/mapPinch.distance,.115,1.9);
  camera.x=clamp(mapPinch.anchor.x-(bounds.x-view.w/2)/camera.zoom,0,W.WIDTH);
  camera.y=clamp(mapPinch.anchor.y-(bounds.y-view.h/2)/camera.zoom,0,W.HEIGHT);
  lastMini=0;return;
 }
 if(!drag)return;
 const dx=point.x-drag.x,dy=point.y-drag.y;
 if(Math.hypot(dx,dy)>drag.tapRadius)drag.moved=true;
 if(drag.moved){
  camera.x=clamp(drag.cx-dx/camera.zoom,0,W.WIDTH);
  camera.y=clamp(drag.cy-dy/camera.zoom,0,W.HEIGHT);
  focus=false;lastMini=0;
 }
});
function finishMapPointer(event){
 if(!mapPointers.delete(event.pointerId))return;
 if(mapPinch){
  mapPinch=null;
  startMapDrag(mapPointers.values().next().value,true);
  return;
 }
 const start=drag;
 drag=null;
 if(event.type!=='pointerup'||!start||start.moved||!state||menuOpen)return;
 const point=mapPoint(event);
 if(dist(point.x,point.y,start.x,start.y)>start.tapRadius)return;
 // Resolve the marker from the beginning of the tap, even if it moved while held.
 chooseSelection(point,start.hit,start.world);
 refreshUI();
}
canvas.addEventListener('pointerup',finishMapPointer);
canvas.addEventListener('pointercancel',finishMapPointer);
canvas.addEventListener('lostpointercapture',finishMapPointer);
canvas.addEventListener('wheel',e=>{if(!state)return;e.preventDefault();const r=canvas.getBoundingClientRect();zoomAt(e.deltaY<0?1.18:1/1.18,e.clientX-r.left,e.clientY-r.top)},{passive:false});
mini.addEventListener('click',e=>{if(!state)return;const r=mini.getBoundingClientRect();camera.x=clamp((e.clientX-r.left)/r.width*W.WIDTH,0,W.WIDTH);camera.y=clamp((e.clientY-r.top)/r.height*W.HEIGHT,0,W.HEIGHT);focus=false});
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(!$('screenMenu').classList.contains('hidden'))return;
  if(!$('screenCreate').classList.contains('hidden'))showScreen('screenMenu');
  else if(!$('screenPause').classList.contains('hidden'))showScreen(null);
  else if(!$('screenEncounter').classList.contains('hidden'))leaveEncounter();
  else if(!$('screenAftermath').classList.contains('hidden'))showScreen(null);
  else if(menuOpen)closeModal();
  else if(state)showScreen('screenPause');
  return;
 }
 if(!state||menuOpen||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
 const k=e.key.length===1?e.key.toLowerCase():e.key;
 if(k===' '&&['BUTTON','A'].includes(document.activeElement?.tagName))return;
 if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown',' ','w','a','s','d'].includes(k))e.preventDefault();
 keys.add(k);
 if(k===' '&&!e.repeat)togglePause();
 if(k==='p')showParty();if(k==='c')showCharacter();
 if(k==='f')openFactions();
 if(k==='+'||k==='=')zoomAt(1.3);if(k==='-')zoomAt(1/1.3);
});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>{keys.clear();resetMapGesture()});
window.addEventListener('beforeunload',()=>{if(state)saveGame(true)});
window.addEventListener('resize',()=>{
 resize();if(!$('screenAtlas').classList.contains('hidden'))drawAtlas();
});
if('ResizeObserver' in window)new ResizeObserver(resize).observe(canvas.parentElement);
const portraitMode=window.matchMedia?.('(orientation: portrait)');
function frame(now){
 const dt=Math.min(.075,Math.max(0,(now-last)/1000||.016));last=now;
 if(state&&!menuOpen){
  if(!state.paused&&!document.hidden&&!portraitMode?.matches){
   const beforeX=state.player.x,beforeY=state.player.y;
   stepTravel(dt);
   const moved=dist(beforeX,beforeY,state.player.x,state.player.y),normal=148*W.walkingSpeed(beforeX,beforeY)*dt;
   if(!state.paused&&state.waiting){
    const elapsed=dt*state.waitSpeed;
    advanceTime(148*elapsed);
    stepParties(elapsed);
   }else if(!state.paused&&moved>0)stepParties(dt*clamp(moved/Math.max(1,normal),0,1));
   else if(!state.paused&&state.escortPartyId!==null){advanceTime(148*dt);stepParties(dt)}
   if(focus&&(state.options.follow||state.followPartyId!=null)){const t=Math.min(1,dt*5);camera.x+=(state.player.x-camera.x)*t;camera.y+=(state.player.y-camera.y)*t}
  }
  drawWorld(now);
  if(now-lastHud>350){refreshUI();lastHud=now}
  if(now-lastMini>1300){drawMini();lastMini=now}
  if(now-lastSave>20000){saveGame(true);lastSave=now}
 }
 if(toastUntil&&now>toastUntil){$('toast').classList.add('hidden');toastUntil=0}
 requestAnimationFrame(frame);
}
function init(){
 try{
  const raw=JSON.parse(localStorage.getItem('ua-settings-v1')||'null');
  if(raw)for(const key of Object.keys(settingsDefault))
   if(typeof raw[key]==='boolean')settingsDefault[key]=raw[key];
 }catch(e){}
 const options=$('originSelect');options.innerHTML=F.map(f=>'<option value="'+f.id+'">'+esc(f.name)+'</option>').join('');
 $('menuSettlementCount').textContent=S.length;
 $('menuLandmarkCount').textContent=W.landmarks.length+'+';
 options.value='6';
 const returnFromBattle=document.documentElement.classList.contains('battle-return');
 if(returnFromBattle&&loadGame()){
  drawWorld(performance.now());
  try{window.history?.replaceState({},'',window.location.pathname)}catch(e){}
 }else{
  if(returnFromBattle)state=null;
  $('game').classList.add('hidden');showScreen('screenMenu');refreshContinue();
  resize();
 }
 document.documentElement.classList.remove('battle-return');
 requestAnimationFrame(frame);
}
init();
if(['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('debug')==='1')window.UACampaignDebug={getState:()=>state,getCamera:()=>camera,newCampaign:startCampaign,loadGame,saveGame,
 travelTo,advance:stepTravel,stepParties,world:W,showFactionDetails,refreshUI,performSettlementAction,upgradeRoster,skirmish,drawWorld,showScreen,zoomAt,market:townMarket,marketPrice,buyItem,sellResource,sellFood,buildGranary,advanceEconomy,diplomacyTick:diplomacyDay,advanceDay,showTown,factionDiplomacyLabel,chooseCaravanTrade,deliverCaravan};
})();


