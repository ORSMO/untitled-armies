((window)=>{
'use strict';
const world=window.UAWorld,painter=window.UAMapPainter;
const peers=['#a2d9f6','#efae83','#e5b3e8','#dfcf8b','#92d9c0','#b6c4ff','#f0a3ab'];
const minZoom=.13,maxZoom=1.65;

function create({canvas,onDestination,onSettlement}){
 const context=canvas.getContext('2d');
 const camera={x:world.settlements[48].x,y:world.settlements[48].y,zoom:.44};
 const view={w:0,h:0},pointers=new Map(),parties=new Map();
 const markers=[];
 let ratio=1,selfId,following=true,dragged=false,frame=0,renderedCamera=null,target=null;
 function panBounds(){
  camera.x=world.clamp(camera.x,0,world.WIDTH);
  camera.y=world.clamp(camera.y,0,world.HEIGHT);
 }
 function screen(point,cameraView=camera){
  return {x:(point.x-cameraView.x)*cameraView.zoom+view.w/2,y:(point.y-cameraView.y)*cameraView.zoom+view.h/2};
 }
 function mapPoint(point,cameraView=camera){
  return {x:(point.x-view.w/2)/cameraView.zoom+cameraView.x,y:(point.y-view.h/2)/cameraView.zoom+cameraView.y};
 }
 function renderSoon(){
  if(!frame)frame=window.requestAnimationFrame(paint);
 }
 function resize(){
  const box=canvas.getBoundingClientRect();
  if(box.width<1||box.height<1)return;
  view.w=box.width;view.h=box.height;ratio=Math.min(window.devicePixelRatio||1,2);
  const width=Math.round(view.w*ratio),height=Math.round(view.h*ratio);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  renderSoon();
 }
 function label(text,x,y,color,size=12){
  context.font='700 '+size+'px system-ui, sans-serif';context.textAlign='center';context.textBaseline='top';
  context.lineWidth=3.5;context.strokeStyle='#12211b';context.lineJoin='round';context.strokeText(text,x,y);
  context.fillStyle=color;context.fillText(text,x,y);
 }
 function drawSettlement(site,point,radius){
  const {x,y}=point,capital=site.type==='capital',castle=site.type==='castle';
  context.beginPath();context.arc(x,y,radius,0,Math.PI*2);context.fillStyle='#182a23';context.fill();
  context.strokeStyle=site.id===48?'#eed39b':world.factions[site.faction].color;context.lineWidth=capital?2:1.5;context.stroke();
  context.fillStyle=capital?'#f8dfab':'#ebead1';
  if(capital||castle){
   context.fillRect(x-radius*.57,y-radius*.19,radius*1.14,radius*.7);
   for(let i=-1;i<=1;i++)context.fillRect(x+i*radius*.4-radius*.12,y-radius*.55,radius*.24,radius*.43);
  }else{
   context.beginPath();context.moveTo(x-radius*.6,y);context.lineTo(x,y-radius*.57);context.lineTo(x+radius*.6,y);context.fill();
   context.fillRect(x-radius*.41,y-.5,radius*.82,radius*.47);
  }
 }
 function drawSettlements(){
  markers.length=0;
  const settlements=world.settlements.filter(site=>site.type==='capital'||site.id===48||
   (site.type==='village'?camera.zoom>.31:camera.zoom>.20));
  const boxes=[],priority=site=>site.id===48?0:site.type==='capital'?1:2;
  for(const site of settlements.sort((a,b)=>priority(a)-priority(b)||a.id-b.id)){
   const point=screen(site);
   if(point.x<-30||point.x>view.w+30||point.y<-30||point.y>view.h+30)continue;
   const radius=site.id===48?13:site.type==='capital'?11:site.type==='village'?6:8;
   drawSettlement(site,point,radius);
   const hit={site,point,radius:Math.max(14,radius+4)};
   if(site.type!=='village'||camera.zoom>.46){
    context.font='700 11px system-ui, sans-serif';
    const half=context.measureText(site.name).width/2+3;
    const bounds={left:point.x-half,right:point.x+half,top:point.y+radius+2,bottom:point.y+radius+16};
    if(!boxes.some(box=>box.left<bounds.right&&box.right>bounds.left&&box.top<bounds.bottom&&box.bottom>bounds.top)){
     label(site.name,point.x,bounds.top,site.id===48?'#f9d99b':'#f0e9ce',11);
     boxes.push(bounds);hit.bounds=bounds;
    }
   }
   markers.push(hit);
  }
 }
 function drawParty(party,labels){
  const point=screen(party),self=party.id===selfId,radius=self?8:7;
  if(point.x<-50||point.x>view.w+50||point.y<-30||point.y>view.h+30)return;
  const color=self?'#f5d894':party.color;
  context.save();context.globalAlpha=party.online?1:.52;
  context.beginPath();context.arc(point.x,point.y,radius,0,Math.PI*2);context.fillStyle=color;context.fill();
  context.lineWidth=2;context.strokeStyle='#182923';context.stroke();
  context.fillStyle='#182923';context.beginPath();context.arc(point.x,point.y,2.4,0,Math.PI*2);context.fill();
  const name=self?party.name+' · You':party.name;
  context.font='700 12px system-ui, sans-serif';
  const half=context.measureText(name).width/2+3,x=world.clamp(point.x,half,Math.max(half,view.w-half));
  const preferred=point.y-radius-17;
  const offsets=[0,-16,28,-32,45,62,-48,79];
  for(const offset of offsets){
   const y=preferred+offset,left=x-half,right=x+half;
   if(y<1||y>view.h-15||labels.some(box=>box.left<right&&box.right>left&&Math.abs(box.y-y)<15))continue;
   label(name,x,y,color,12);labels.push({left,right,y});break;
  }
  context.restore();
 }
 function advanceParties(time){
  let running=false;
  for(const party of parties.values()){
   if(party.arrival<=time){party.x=party.destinationX;party.y=party.destinationY;continue}
   const progress=world.clamp((time-party.departure)/(party.arrival-party.departure),0,1);
   party.x=party.fromX+(party.destinationX-party.fromX)*progress;
   party.y=party.fromY+(party.destinationY-party.fromY)*progress;
   running=true;
  }
  return running;
 }
 function paint(time){
  frame=0;
  if(!view.w||!view.h)return;
  const moving=advanceParties(time),self=parties.get(selfId);
  if(following&&self){camera.x=self.x;camera.y=self.y;panBounds()}
  renderedCamera={...camera};
  context.setTransform(ratio,0,0,ratio,0,0);
  context.fillStyle='#182f30';context.fillRect(0,0,view.w,view.h);
  context.save();context.translate(view.w/2,view.h/2);context.scale(camera.zoom,camera.zoom);context.translate(-camera.x,-camera.y);
  painter.draw(context,world,camera,view,{borders:true,roads:true});context.restore();
  drawSettlements();
  if(target){
   const p=screen(target);
   context.strokeStyle='#f9df9c';context.lineWidth=1.5;
   context.beginPath();context.arc(p.x,p.y,5,0,Math.PI*2);context.stroke();
   if(self&&Math.hypot(self.x-target.x,self.y-target.y)<10)target=null;
  }
  const partyLabels=[];
  if(self)drawParty(self,partyLabels);
  for(const party of parties.values())if(party!==self)drawParty(party,partyLabels);
  // Ease between server positions while keeping the travel simulation on the server.
  if(moving)renderSoon();
 }
 function update(snapshot){
  if(!snapshot)return;
  const sameRoom=selfId===(snapshot.self?.id||null);
  if(!sameRoom){parties.clear();target=null;following=true}
  selfId=snapshot.self?.id||null;
  const now=performance.now();
  advanceParties(now);
  const ids=new Set();
  snapshot.players.forEach((row,index)=>{
   if(!Number.isFinite(row.x)||!Number.isFinite(row.y))return;
   ids.add(row.id);
   let party=parties.get(row.id);
   if(!party){
    party={...row,color:peers[index%peers.length],destinationX:row.x,destinationY:row.y,arrival:now};parties.set(row.id,party);
   }else{
    party.name=row.name;party.online=row.online;
    if(party.destinationX===row.x&&party.destinationY===row.y)return;
    const duration=Math.hypot(party.x-row.x,party.y-row.y)>850?0:680;
    Object.assign(party,{fromX:party.x,fromY:party.y,destinationX:row.x,destinationY:row.y,departure:now,arrival:now+duration});
   }
  });
  for(const id of parties.keys())if(!ids.has(id))parties.delete(id);
  if(!parties.has(selfId)&&snapshot.start&&Number.isFinite(snapshot.start.x)&&Number.isFinite(snapshot.start.y)){
   camera.x=snapshot.start.x;camera.y=snapshot.start.y;
  }
  renderSoon();
 }
 function pointFromEvent(event){
  const rect=canvas.getBoundingClientRect();
  return {x:event.clientX-rect.left,y:event.clientY-rect.top};
 }
 function zoomAt(factor,point){
  const before=mapPoint(point);
  camera.zoom=world.clamp(camera.zoom*factor,minZoom,maxZoom);
  const after=mapPoint(point);
  camera.x+=before.x-after.x;camera.y+=before.y-after.y;
 }
 function zoomBy(factor){
  zoomAt(factor,{x:view.w/2,y:view.h/2});panBounds();renderSoon();
 }
 function focusSelf(){following=true;renderSoon()}
 function clearDestination(){target=null;renderSoon()}
 function startPointer(event){
  if(event.button!==0&&event.pointerType==='mouse')return;
  const point=pointFromEvent(event);
  if(!pointers.size)dragged=false;
  pointers.set(event.pointerId,{...point,start:point});
  if(pointers.size>1)dragged=true;
  canvas.setPointerCapture(event.pointerId);
 }
 function movePointer(event){
  const old=pointers.get(event.pointerId);
  if(!old)return;
  const point=pointFromEvent(event),other=[...pointers.entries()].find(([id])=>id!==event.pointerId)?.[1];
  if(!dragged&&Math.hypot(point.x-old.start.x,point.y-old.start.y)<7)return;
  dragged=true;following=false;
  if(other){
   const gap=Math.hypot(old.x-other.x,old.y-other.y);
   if(gap>3)zoomAt(Math.hypot(point.x-other.x,point.y-other.y)/gap,{x:(old.x+other.x)/2,y:(old.y+other.y)/2});
   camera.x+=(old.x-point.x)/(camera.zoom*2);camera.y+=(old.y-point.y)/(camera.zoom*2);
  }else{
   camera.x+=(old.x-point.x)/camera.zoom;camera.y+=(old.y-point.y)/camera.zoom;
  }
  pointers.set(event.pointerId,{...point,start:old.start});panBounds();renderSoon();
 }
 function finishPointer(event){
  if(!pointers.delete(event.pointerId)||dragged||pointers.size||event.type!=='pointerup'||!parties.has(selfId))return;
  const point=pointFromEvent(event);
  let destination=mapPoint(point,renderedCamera||camera),closest=null,nearest=Infinity;
  for(const marker of markers){
   const distance=Math.hypot(point.x-marker.point.x,point.y-marker.point.y),box=marker.bounds;
   const inside=box&&point.x>=box.left&&point.x<=box.right&&point.y>=box.top&&point.y<=box.bottom;
   if((distance<=marker.radius||inside)&&distance<nearest){closest=marker.site;nearest=distance}
  }
  if(closest){destination=closest;onSettlement?.(closest.id)}
  const x=world.clamp(destination.x,0,world.WIDTH-1),y=world.clamp(destination.y,0,world.HEIGHT-1);
  target={x,y};renderSoon();
  Promise.resolve(onDestination?.(x,y)).then(result=>{
   if(result===false&&target?.x===x&&target?.y===y){target=null;renderSoon()}
  }).catch(()=>{if(target?.x===x&&target?.y===y){target=null;renderSoon()}});
 }
 function wheel(event){event.preventDefault();following=false;zoomAt(Math.exp(-event.deltaY*.0015),pointFromEvent(event));panBounds();renderSoon()}
 const listeners={pointerdown:startPointer,pointermove:movePointer,pointerup:finishPointer,pointercancel:finishPointer,
  lostpointercapture:finishPointer,wheel};
 for(const [name,listener] of Object.entries(listeners))canvas.addEventListener(name,listener,{passive:name!=='wheel'});
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 resize();
 return {update,resize,focusSelf,zoomBy,clearDestination,destroy(){
  observer.disconnect();window.cancelAnimationFrame(frame);
  for(const [name,listener] of Object.entries(listeners))canvas.removeEventListener(name,listener);
 }};
}
window.UAMultiplayerMap={create};
})(window);
