'use strict';

(() => {
const $=id=>document.getElementById(id);
const API='/api/rooms';
const TOKEN_KEY='ua-multiplayer-room-tokens-v1';
const NAME_KEY='ua-multiplayer-name-v1';
const ROOM_KEY='ua-multiplayer-last-room-v1';
const MARKET_RANGE=155;
const POLL_MS=1500;
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const codeValue=value=>String(value||'').trim().toUpperCase().replace(/[^A-Z0-9-]/g,'').slice(0,12);
const safeName=value=>String(value||'').trim().replace(/\s+/g,' ').slice(0,24);
const fmt=value=>Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))).toLocaleString():'—';
let room=null,snapshot=null,map=null,selectedSettlement=null,pollTimer=0,moveTimer=0,pollErrors=0,epoch=0,polling=false,buying=false,latestServerTime=null,marketNotice=null;
let pendingMove=null;

function readTokens(){try{const data=JSON.parse(localStorage.getItem(TOKEN_KEY)||'{}');return data&&typeof data==='object'?data:{}}catch{return {}}}
function saveRoomToken(next){
 try{
  const all=readTokens();all[next.code]={token:next.token,playerId:next.playerId,name:next.name,savedAt:Date.now()};
  localStorage.setItem(TOKEN_KEY,JSON.stringify(all));localStorage.setItem(ROOM_KEY,next.code);localStorage.setItem(NAME_KEY,next.name);
 }catch{}
 updateReconnectButton();
}
function tokenFor(code){return readTokens()[code]||null}
function removeToken(code){try{const all=readTokens();delete all[code];localStorage.setItem(TOKEN_KEY,JSON.stringify(all));if(localStorage.getItem(ROOM_KEY)===code)localStorage.removeItem(ROOM_KEY)}catch{}updateReconnectButton()}
function lastRoomCode(){try{return codeValue(localStorage.getItem(ROOM_KEY))}catch{return ''}}
function updateReconnectButton(){const code=lastRoomCode();$('reconnectRoom').hidden=!(code&&tokenFor(code));if(code&&!$('roomCode').value)$('roomCode').value=code}
function setBadge(state,text){const badge=$('connectionBadge');badge.dataset.state=state;badge.lastElementChild.textContent=text}
function message(element,text,kind='info'){element.textContent=text||'';element.dataset.kind=kind}
function lobbyMessage(text,kind='info'){message($('lobbyMessage'),text,kind)}
function roomMessage(text,kind='info'){message($('roomMessage'),text,kind)}
function apiError(message,status){const error=new Error(message||'The room service could not complete that request.');error.status=status;return error}
async function request(path,{method='GET',body,token,timeout=9000}={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const response=await fetch(API+path,{method,headers:{'Accept':'application/json',...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,signal:controller.signal,cache:'no-store'});
  let data={};try{data=await response.json()}catch{}
  if(!response.ok)throw apiError(data.error||'Room request failed ('+response.status+').',response.status);
  return data;
 }catch(error){
  if(error.name==='AbortError')throw new Error('The room service took too long to reply. Check your connection.');
  if(error instanceof TypeError)throw new Error('You are offline or the room service is unavailable.');
  throw error;
 }finally{clearTimeout(timer)}
}
function setBusy(busy){$('createRoom').disabled=busy;$('joinRoom').disabled=busy;$('reconnectRoom').disabled=busy}
function roomPath(code,suffix=''){return '/'+encodeURIComponent(code)+suffix}
function snapshotFrom(data){return data?.snapshot||data?.state||data}
function snapshotTime(data){
 const raw=data?.serverTime;
 if(raw==null||raw==='')return null;
 let time=Number(raw);
 if(!Number.isFinite(time))time=Date.parse(raw);
 if(!Number.isFinite(time))return null;
 return time>0&&time<1e12?time*1000:time;
}
function applySnapshot(data,options={}){
 if(!data||typeof data!=='object')return false;
 const time=snapshotTime(data);
 if(time!=null&&latestServerTime!=null&&time<latestServerTime)return false;
 if(time!=null)latestServerTime=time;
 drawSnapshot(data,options);return true;
}
function setMarketNotice(text,kind='info',duration=3500){
 marketNotice={text,kind,until:Date.now()+duration};
 message($('marketMessage'),text,kind);
 setTimeout(()=>{if(marketNotice&&marketNotice.until<=Date.now()){marketNotice=null;refreshMarketAccess()}},duration+30);
}
function updateInvite(code){
 const url=new URL('multiplayer.html?room='+encodeURIComponent(code),location.href);
 $('inviteLink').value=url.href;$('roomCodeLabel').textContent=code;
}
async function copyInvite(){
 const input=$('inviteLink');if(!input.value)return;
 try{
  if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(input.value);message($('copyMessage'),'Invite link copied.','success');return}
 }catch{}
 input.focus();input.select();input.setSelectionRange?.(0,input.value.length);
 let copied=false;try{copied=document.execCommand('copy')}catch{}
 message($('copyMessage'),copied?'Invite link copied.':'Link selected. Long-press it and choose Copy.',copied?'success':'info');
}
function hideLobby(){
 $('lobby').hidden=true;$('roomView').hidden=false;
}
function showLobby(text='',kind='info'){
 stopRoom();$('roomView').hidden=true;$('lobby').hidden=false;
 if(text)lobbyMessage(text,kind);updateReconnectButton();setBadge('idle','Not connected');
}
function createMap(){
 if(map){map.destroy?.();map=null}
 const canvas=$('worldMap');
 if(!window.UAMultiplayerMap?.create){$('mapFallback').hidden=false;$('mapFallback').textContent='The shared map is not available. Check that the world map files loaded.';return}
 $('mapFallback').hidden=true;
 try{
  map=window.UAMultiplayerMap.create({canvas,
   onDestination:(x,y)=>queueMove(x,y),
   onSettlement:siteId=>selectSettlement(siteId)
  });
  map.resize?.();if(snapshot)map.update(snapshot);map.focusSelf?.();
 }catch(error){map=null;$('mapFallback').hidden=false;$('mapFallback').textContent='The shared map could not start. '+(error.message||'Reload to try again.')}
}
function getSelfPosition(data){
 const selfId=data?.self?.id||room?.playerId;
 const player=(data?.players||[]).find(entry=>entry.id===selfId)||
  (data?.players||[]).find(entry=>entry.id===room?.playerId);
 return player&&Number.isFinite(Number(player.x))&&Number.isFinite(Number(player.y))?{x:Number(player.x),y:Number(player.y)}:null;
}
function marketData(data){
 const market=data?.market||{},stock=market.stock,price=market.price;
 return {siteId:Number(market.siteId??48),stock:typeof stock==='object'?stock.grain:stock,price:typeof price==='object'?price.grain:price};
}
function drawSnapshot(data,{focus=false}={}){
 snapshot=data;
 const players=Array.isArray(data?.players)?data.players:[],self=data?.self||{};
 const ownId=self.id||room?.playerId;
 const market=marketData(data),world=window.UAWorld,site=world?.getSettlement?.(market.siteId)||world?.settlements?.[market.siteId];
 $('worldDay').textContent=data?.day!=null?'Day '+data.day:'Day —';$('worldDayChip').textContent=data?.day!=null?'Day '+data.day:'Day —';
 $('goldValue').textContent=fmt(self.gold);$('grainValue').textContent=fmt(self.grain);
 $('roomPeerCount').textContent=players.length+' / 8';
 $('peerList').innerHTML=players.map(player=>'<li class="peer-row"><span class="peer-name">'+esc(player.name||'Traveler')+(player.id===ownId?' · you':'')+'</span><span class="peer-state" data-online="'+(player.online===true)+'">'+(player.online===true?'On the road':'Away')+'</span></li>').join('')||'<li class="peer-loading">Waiting for travelers…</li>';
 $('marketName').textContent=site?.name||'Valdoria';
 $('grainPrice').textContent=market.price==null?'—':fmt(market.price);$('marketStock').textContent=market.stock==null?'—':fmt(market.stock);
 if(map){map.update(data);if(focus)map.focusSelf?.()}
 refreshMarketAccess();
}
function currentMarketProximity(){
 const market=marketData(snapshot),site=window.UAWorld?.getSettlement?.(market.siteId)||window.UAWorld?.settlements?.[market.siteId];
 const selfPos=getSelfPosition(snapshot);
 return {market,site,selfPos,near:!!(site&&selfPos&&Math.hypot(site.x-selfPos.x,site.y-selfPos.y)<=MARKET_RANGE)};
}
function refreshMarketAccess(){
 const {market,site,near}=currentMarketProximity();
 const selected=Number(selectedSettlement)===market.siteId;
 const connected=!!room&&$('connectionBadge').dataset.state==='online';
 const available=!!(near&&selected&&connected&&!buying&&Number(market.stock)>0);
 $('buyGrain').disabled=!available;
 if(near&&selected){$('marketText').textContent='You are at the market. Buy grain for the road.';if(!marketNotice||marketNotice.until<=Date.now())message($('marketMessage'),market.stock>0?'Trade is open.':'The market is out of grain.',market.stock>0?'success':'info')}
 else if(near){$('marketText').textContent='You have arrived near the trading post.';if(!marketNotice||marketNotice.until<=Date.now())message($('marketMessage'),'Tap '+(site?.name||'the market')+' on the map to open trade.','info')}
 else{ $('marketText').textContent='Travel to '+(site?.name||'the market')+' to trade for grain.';if(!marketNotice||marketNotice.until<=Date.now())message($('marketMessage'),'Within '+MARKET_RANGE+' paces of the market.','info') }
 if(marketNotice&&marketNotice.until>Date.now())message($('marketMessage'),marketNotice.text,marketNotice.kind);
}
function selectSettlement(siteId){
 selectedSettlement=Number(siteId);
 const market=marketData(snapshot),site=window.UAWorld?.getSettlement?.(selectedSettlement)||window.UAWorld?.settlements?.[selectedSettlement];
 $('mapHint').textContent=site?site.name+' · destination selected':'Tap a place to travel';
 refreshMarketAccess();
}
function schedulePoll(delay=POLL_MS,expectedEpoch=epoch){
 clearTimeout(pollTimer);if(!room)return;
 pollTimer=setTimeout(()=>pollState(expectedEpoch),delay);
}
async function pollState(expectedEpoch=epoch){
 if(!room||polling||expectedEpoch!==epoch)return;
 if(document.hidden){schedulePoll(POLL_MS,expectedEpoch);return}
 polling=true;
 try{
  const data=await request(roomPath(room.code,'/state'),{token:room.token});
  if(expectedEpoch!==epoch)return;
  pollErrors=0;setBadge('online','Connected');roomMessage('');applySnapshot(snapshotFrom(data));refreshMarketAccess();
 }catch(error){
  if(expectedEpoch!==epoch)return;
  if(error.status===401||error.status===403||error.status===404){removeToken(room.code);showLobby('This room invitation has expired. Enter the code to join again.','error');return}
  pollErrors++;setBadge('offline','Reconnecting…');roomMessage(error.message,'error');refreshMarketAccess();
 }finally{if(expectedEpoch===epoch)polling=false}
 const backoff=pollErrors?Math.min(30000,POLL_MS*Math.pow(2,Math.min(pollErrors,5))):POLL_MS;
 schedulePoll(backoff,expectedEpoch);
}
function startPolling(){epoch++;pollErrors=0;polling=false;schedulePoll(250,epoch)}
function stopRoom(){
 epoch++;clearTimeout(pollTimer);clearTimeout(moveTimer);pollTimer=moveTimer=0;pendingMove=null;polling=false;buying=false;
 map?.destroy?.();map=null;room=null;snapshot=null;
}
function setRoomUrl(code){
 try{const url=new URL(location.href);if(code)url.searchParams.set('room',code);else url.searchParams.delete('room');history.replaceState(null,'',url.pathname+url.search+url.hash)}catch{}
}
function enterRoom(code,data,name,tokenOverride,playerOverride){
 const cleanCode=codeValue(code),token=tokenOverride||data?.token,playerId=playerOverride||data?.playerId;
 if(!cleanCode||!token){throw new Error('The room response did not include a room code and browser token.')}
 room={code:cleanCode,token,playerId:playerId||data?.self?.id||null,name};saveRoomToken(room);selectedSettlement=null;latestServerTime=null;marketNotice=null;setRoomUrl(cleanCode);
 $('roomCode').value=cleanCode;updateInvite(cleanCode);hideLobby();setBadge('online','Connected');roomMessage('');
 createMap();applySnapshot(snapshotFrom(data),{focus:true});
 startPolling();
}
async function createRoom(){
 if($('createRoom').disabled)return;
 const name=safeName($('playerName').value);if(!name){lobbyMessage('Choose a name before creating a room.','error');$('playerName').focus();return}
 setBusy(true);setBadge('connecting','Creating room…');lobbyMessage('Finding a quiet stretch of road…');
 try{const data=await request('',{method:'POST',body:{name}});enterRoom(data.code,data,name);lobbyMessage('Room created. Share the invite link with your friend.','success')}
 catch(error){setBadge('offline','Unavailable');lobbyMessage(error.message,'error')}
 finally{setBusy(false)}
}
async function joinRoom(){
 if($('joinRoom').disabled)return;
 const name=safeName($('playerName').value),code=codeValue($('roomCode').value);
 if(!name){lobbyMessage('Choose a name before joining.','error');$('playerName').focus();return}
 if(!code){lobbyMessage('Enter the room code from your friend.','error');$('roomCode').focus();return}
 $('roomCode').value=code;setBusy(true);setBadge('connecting','Joining room…');lobbyMessage('Joining the road…');
 try{const data=await request(roomPath(code,'/join'),{method:'POST',body:{name}});enterRoom(data.code||code,data,name);lobbyMessage('You joined the room.','success')}
 catch(error){setBadge('idle','Not connected');lobbyMessage(error.message,'error')}
 finally{setBusy(false)}
}
async function reconnectRoom(code=lastRoomCode()){
 if($('reconnectRoom').disabled)return;
 code=codeValue(code);const saved=tokenFor(code);
 if(!code||!saved?.token){lobbyMessage('There is no saved browser invitation for that room. Join with its code.','error');return}
 const name=safeName($('playerName').value||saved.name);
 if(!name){lobbyMessage('Enter your name to reconnect.','error');return}
 $('playerName').value=name;$('roomCode').value=code;setBusy(true);setBadge('connecting','Reconnecting…');lobbyMessage('Reopening your saved room…');
 try{const data=await request(roomPath(code,'/state'),{token:saved.token});enterRoom(code,snapshotFrom(data),name,saved.token,saved.playerId||data?.self?.id);}
 catch(error){
  setBadge('offline','Room unavailable');
  if(error.status===401||error.status===403||error.status===404){removeToken(code);lobbyMessage('That saved room token or invitation expired. Join again with the invite code.','error')}
  else lobbyMessage(error.message,'error');
 }finally{setBusy(false)}
}
function queueMove(x,y){
 if(!room||!Number.isFinite(Number(x))||!Number.isFinite(Number(y))){roomMessage('Reconnect before traveling.','error');return}
 pendingMove={x:Number(x),y:Number(y)};roomMessage('Travel order sent…');
 clearTimeout(moveTimer);const expected=epoch,token=room.token,code=room.code;
 moveTimer=setTimeout(async()=>{
  const target=pendingMove;pendingMove=null;if(!target||!room||expected!==epoch)return;
  try{
   const data=await request(roomPath(code,'/move'),{method:'POST',token,body:target});
   if(expected!==epoch)return;
   setBadge('online','Connected');roomMessage('On the way.');applySnapshot(snapshotFrom(data));refreshMarketAccess();
  }catch(error){if(expected!==epoch)return;if(error.status===422){setBadge('online','Connected');roomMessage(error.message||'That route is blocked. Choose another destination.','error');map?.clearDestination?.();refreshMarketAccess();return}setBadge('offline','Reconnecting…');roomMessage(error.message,'error');refreshMarketAccess()}
 },280);
}
async function buyGrain(){
 const {market,near}=currentMarketProximity();
 if(!room||!near||Number(selectedSettlement)!==market.siteId){refreshMarketAccess();return}
 buying=true;refreshMarketAccess();message($('marketMessage'),'Trading…');
 const expected=epoch;
 try{
  const data=await request(roomPath(room.code,'/buy'),{method:'POST',token:room.token,body:{item:'grain'}});
  if(expected!==epoch)return;
  applySnapshot(snapshotFrom(data));
  setMarketNotice('Grain purchased.','success');schedulePoll(250,epoch);
 }catch(error){if(expected===epoch)setMarketNotice(error.message,'error')}
 finally{if(expected===epoch){buying=false;refreshMarketAccess()}}
}
function zoom(factor){if(map?.zoomBy)map.zoomBy(factor)}
function init(){
 const back=$('backSolo');
 if(location.hostname==='untitled-armies-online.onrender.com')back.href='https://untitled-armies.onrender.com/index.html';
 try{$('playerName').value=localStorage.getItem(NAME_KEY)||''}catch{}
 const invite=codeValue(new URLSearchParams(location.search).get('room'));
 if(invite)$('roomCode').value=invite;
 updateReconnectButton();
 if(invite&&tokenFor(invite))reconnectRoom(invite);
 $('createRoom').addEventListener('click',createRoom);
 $('joinRoom').addEventListener('click',joinRoom);
 $('reconnectRoom').addEventListener('click',()=>reconnectRoom());
 $('copyInvite').addEventListener('click',copyInvite);
 $('leaveRoom').addEventListener('click',()=>{setRoomUrl('');showLobby('Disconnected from the room. Your browser token is saved so you can reconnect later.')});
 $('buyGrain').addEventListener('click',buyGrain);
 $('zoomIn').addEventListener('click',()=>zoom(1.25));$('zoomOut').addEventListener('click',()=>zoom(.8));
 $('focusSelf').addEventListener('click',()=>map?.focusSelf?.());
 $('roomCode').addEventListener('input',event=>{const cursor=event.target.selectionStart;event.target.value=codeValue(event.target.value);event.target.setSelectionRange?.(cursor,cursor)});
 $('playerName').addEventListener('change',()=>{try{localStorage.setItem(NAME_KEY,safeName($('playerName').value))}catch{}});
 $('roomCode').addEventListener('keydown',event=>{if(event.key==='Enter')joinRoom()});
 $('playerName').addEventListener('keydown',event=>{if(event.key==='Enter')invite?joinRoom():createRoom()});
 document.addEventListener('visibilitychange',()=>{if(!room)return;if(!document.hidden){clearTimeout(pollTimer);schedulePoll(100,epoch)}});
 window.addEventListener('resize',()=>map?.resize?.());
 window.addEventListener('orientationchange',()=>setTimeout(()=>map?.resize?.(),80));
}
init();
})();
