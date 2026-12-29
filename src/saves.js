'use strict';
// Klassisches Skript für file://; die Node-Tests verwenden dieselbe Logik.
function createSaves({
  key,inside,NAMES,QUEST,CMDS,descriptions,sensors,story,lessonIds,rewards,exerciseIds,extraQuests,
  targetAt,routeTargets,solutionRoute,originFor,questWorld,newPlace,onMat,action,compile,planSource,unlocked,
  turnStarter,messageStarter,returnStarter,bridgeStarter,readTimber,totalXP,forestAPI,harvestAPI,pantryAPI,writingAPI,voiceAPI
}){
  // null = eine Linksdrehung, Zahl = Zählschleife mit einer Linksdrehung.
  function readTurnPlan(value){
    if(value===undefined)return {body:[],call:false};
    requireSave(record(value)&&typeof value.call==='boolean'&&Array.isArray(value.body)&&value.body.length<=64);
    requireSave(value.body.every(n=>n===null||(Number.isInteger(n)&&n>=0&&n<=64)));
    const plan={body:value.body.slice(),call:value.call};
    if(value.count!==undefined){
      requireSave(Number.isInteger(value.count)&&value.count>=1&&value.count<=4);
      plan.count=value.count;
    }
    return plan;
  }
  function allowedPlan(nodes,allowed){
    return nodes.every(n=>{
      if(n.c)return !['for','while'].includes(n.c)&&allowed.includes(n.c);
      const valid=n.sensor?n.kind==='while'&&allowed.includes('while')&&n.sensor==='weg_frei'&&!n.neg&&!n.other.length:allowed.includes('for');
      return valid&&allowedPlan(n.body,allowed);
    });
  }
  const validName=name=>/^\p{L}{3}\.\p{L}{3}$/u.test(name);
  const validClass=value=>typeof value==='string'&&value.length<=32&&value.trim().length>0&&!/[\u0000-\u001f]/.test(value);
  function readRoutes(area,place,routes={}){
    requireSave(record(routes));
    const w=originFor(area);
    for(const [id,paths] of Object.entries(routes)){
      requireSave(place.completed.includes(id)&&Object.hasOwn(routeTargets,id));
      requireSave(Array.isArray(paths)&&between(paths.length,1,2)&&new Set(paths.map(p=>JSON.stringify(p))).size===paths.length);
      for(const path of paths){
        requireSave(Array.isArray(path)&&between(path.length,2,w.w*w.h)&&new Set(path).size===path.length);
        const pos=originFor(area);
        for(const [i,cell] of path.entries()){
          requireSave(between(cell,0,w.w*w.h-1));
          const x=cell%w.w,y=Math.floor(cell/w.w);
          requireSave(Math.abs(pos.x-x)+Math.abs(pos.y-y)===(i?1:0)&&w.o[key(x,y)]!=='baum');
          pos.x=x;pos.y=y;
          requireSave(targetAt(pos,id)===(i===path.length-1));
        }
      }
    }
    return routes;
  }
  function requireSave(ok){
    if(!ok)throw Error('Ungültiger RedPanda-Spielstand.');
  }
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const between=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  function readWorld(w,quest){
    requireSave(record(w)&&between(w.w,1,64)&&between(w.h,1,64)&&between(w.x,0,w.w-1)&&between(w.y,0,w.h-1)&&between(w.d,0,3));
    requireSave(record(w.o)&&record(w.b));
    const o=Object.create(null),b={};
    for(const [pos,item] of Object.entries(w.o)){
      const [x,y]=pos.split(',').map(Number);
      requireSave(pos===key(x,y)&&inside(w,x,y)&&Number.isInteger(x)&&Number.isInteger(y));
      requireSave(typeof item==='string'&&(Object.hasOwn(NAMES,item)||(quest&&item==='yuna'&&pos===key(...QUEST.mentor))));
      o[pos]=item;
    }
    for(const id of ['bambus','frucht','zweig']){
      requireSave(between(w.b[id],0,Number.MAX_SAFE_INTEGER));b[id]=w.b[id];
    }
    requireSave(!['baum','ball','yuna'].includes(o[key(w.x,w.y)]));
    if(quest)requireSave(w.w===14&&w.h===8&&o[key(...QUEST.mentor)]==='yuna');
    return {w:w.w,h:w.h,x:w.x,y:w.y,d:w.d,o,b,...(w.asleep===true?{asleep:true}:{})};
  }
  function readPlan(list,depth=0,budget={left:2000}){
    requireSave(Array.isArray(list)&&depth<=6);
    return list.map(node=>{
      requireSave(record(node)&&--budget.left>=0);
      if(node.c==='print'){
        const text=node.text===undefined?'Hallo!':node.text;
        requireSave(typeof text==='string'&&text.length<=160&&!/[\r\n]/.test(text));
        return {c:'print',text};
      }
      if(typeof node.c==="string"&&(CMDS.includes(node.c)||Object.hasOwn(descriptions,node.c)))return {c:node.c};
      const body=readPlan(node.body,depth+1,budget);
      if(between(node.n,0,64))return {n:node.n,body};
      requireSave(['if','while'].includes(node.kind)&&typeof node.sensor==='string'&&Object.hasOwn(sensors,node.sensor));
      requireSave(node.neg===undefined||typeof node.neg==='boolean');
      return {kind:node.kind,sensor:node.sensor,neg:!!node.neg,body,other:readPlan(node.other,depth+1,budget)};
    });
  }
  function isQuestStart(world,id){
    const origin=id?originFor(id):questWorld();
    if(world.asleep)return false;
    return ['w','h','x','y','d'].every(k=>world[k]===origin[k])&&
      Object.values(world.b).every(n=>n===0)&&Object.keys(world.o).length===Object.keys(origin.o).length&&
      Object.entries(origin.o).every(([k,item])=>world.o[k]===item);
  }
  function readDraft(p){
    requireSave(record(p)&&typeof p.code==='string'&&p.code.length<=200000&&p.code.split('\n').length<=10000);
    return {code:p.code,plan:readPlan(p.plan)};
  }
  function readPlace(id,p,reviewing=false,skipped=[]){
      const quest=id==='adventure';
      const draft=readDraft(p);
      requireSave(Array.isArray(p.completed)&&p.completed.every(k=>typeof k==='string'&&Object.hasOwn(rewards[id],k)));
      const place={s:readWorld(p.s,quest),...draft,completed:[...new Set(p.completed)]};
      if(story[id]){
        const tasks=story[id];
        place.routes=readRoutes(id,place,p.routes);
        requireSave(between(p.task,0,tasks.length)&&['meet','practice','plan','done'].includes(p.stage));
        requireSave(tasks.slice(0,p.task).every(([k])=>place.completed.includes(k)||skipped.includes(id+'.'+k)));
        if(p.stage==='done')requireSave(tasks[p.task]&&place.completed.includes(tasks[p.task][0]));
        place.stage=p.stage;place.task=p.task;
        if(!reviewing)requireSave(place.completed.every(k=>tasks.findIndex(t=>t[0]===k)<=p.task));
        place.drafts={};
        requireSave(p.drafts===undefined||record(p.drafts));
        for(const [key,value] of Object.entries(p.drafts||{})){
          const index=tasks.findIndex(t=>t[0]===key);
          requireSave(index>=0&&index<p.task);
          const saved=readDraft(value);
          requireSave(allowedPlan(saved.plan,unlocked(id,index)));
          place.drafts[key]=saved;
        }
        const base=originFor(id);
        requireSave(place.s.w===base.w&&place.s.h===base.h&&(!place.s.asleep||onMat(place.s)));
        for(const [pos,item] of Object.entries(place.s.o))requireSave(base.o[pos]===item);
        for(const [pos,item] of Object.entries(base.o))requireSave(place.s.o[pos]===item||(item!=='baum'&&place.s.b[item]===1));
        for(const item of Object.keys(base.b))requireSave(place.s.b[item]===Object.values(base.o).filter(v=>v===item).length-Object.values(place.s.o).filter(v=>v===item).length);
        if(place.stage==='meet')requireSave(isQuestStart(place.s,id));
        const allowed=unlocked(id,p.task);
        requireSave(allowedPlan(place.plan,allowed));
      }else if(quest){
        requireSave(['meet','practice','plan','done'].includes(p.stage)&&typeof p.showQuestion==='boolean');
        // Ältere Dateien kennen die Erkundungsphase noch nicht.
        place.stage=p.stage==='meet'&&!isQuestStart(place.s)?'practice':p.stage;
        place.showQuestion=p.showQuestion&&place.stage==='plan';
      }else{
        requireSave(lessonIds.includes(p.lesson));place.lesson=p.lesson;place.courseOpen=p.courseOpen===true;
      }
      // Nur den eigenen Interpreter verwenden. Keine ausführbaren Schritte aus der Datei übernehmen.
      if(p.start!=null){
        place.start=readWorld(p.start,quest);
        if(quest||story[id])requireSave(['plan','done'].includes(place.stage)&&isQuestStart(place.start,story[id]?id:null));
        place.fromPlan=!!(quest||story[id])&&p.fromPlan===true;
        const steps=compile(place.fromPlan?planSource(place.plan).join('\n'):p.code,place.start,story[id]?unlocked(id,p.task):null);
        requireSave(between(p.pc,1,steps.length));
        const replay=JSON.parse(JSON.stringify(place.start));
        for(const step of steps.slice(0,p.pc))if(step.c)action(replay,step.c);
        requireSave(JSON.stringify(replay)===JSON.stringify(place.s));
        place.program=steps;place.pc=p.pc;place.active=place.fromPlan?0:steps[p.pc-1].line;
        place.output=steps.slice(0,p.pc).filter(t=>t.output!==undefined).map(t=>t.output+'\n').join('');
        place.trace=(place.fromPlan?'Plan · Schritt '+p.pc:'Zeile '+place.active)+(p.pc===steps.length?' · Programm beendet.':' · Pausiert');
      }
      if(story[id]&&place.stage==='done'&&place.program&&place.pc===place.program.length){
        const task=story[id][place.task][0];
        if(routeTargets[task]&&!place.routes[task]){
          const route=solutionRoute(id,task,place.program);
          if(route)place.routes[task]=[route];
        }
      }
      return place;
  }
  function readMastered(list=[]){
    requireSave(Array.isArray(list)&&list.every(id=>exerciseIds.includes(id))&&new Set(list).size===list.length);
    return list.slice();
  }
  // Im Entwicklermodus übersprungene Quests. Sie geben keine XP und bleiben im Lernnachweis sichtbar.
  const skippableIds=['intro',...Object.keys(extraQuests),...Object.entries(story).flatMap(([place,tasks])=>tasks.map(([id])=>place+'.'+id))];
  function readSkipped(list=[]){
    requireSave(Array.isArray(list)&&list.every(id=>skippableIds.includes(id))&&new Set(list).size===list.length);
    return list.slice();
  }
  const appVersion='0.9.3';
  class NewerSave extends Error{
    constructor(){super('Dieser Spielstand stammt aus einer neueren RedPanda-Version. Öffne die aktuelle Version.');}
  }
  function checkVersion(data){
    if(data?.format!=='RedPanda')return;
    if(Number.isInteger(data.version)&&data.version>2)throw new NewerSave();
    if(data.appVersion===undefined)return; // Format 1 und ältere Dateien aus Format 2
    requireSave(typeof data.appVersion==='string'&&/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(data.appVersion));
    const file=data.appVersion.split('.').map(Number),here=appVersion.split('.').map(Number);
    for(let i=0;i<3;i++){
      if(file[i]>here[i])throw new NewerSave();
      if(file[i]<here[i])return;
    }
  }
  function readSave(data){
    checkVersion(data);
    const turnCode=data?.turnCode??turnStarter;
    const messageCode=data?.messageCode===undefined?messageStarter:data.messageCode;
    requireSave(typeof messageCode==='string'&&messageCode.length<=4096);
    const returnCode=data?.returnCode===undefined?returnStarter:data.returnCode;
    requireSave(typeof returnCode==='string'&&returnCode.length<=4096);
    const bridgeCode=data?.bridgeCode===undefined?bridgeStarter:data.bridgeCode;
    requireSave(typeof bridgeCode==='string'&&bridgeCode.length<=4096);
    requireSave(typeof turnCode==='string'&&turnCode.length<=20000);
    requireSave(record(data)&&data.format==='RedPanda'&&[1,2].includes(data.version)&&record(data.places)&&Object.hasOwn(rewards,data.area)&&typeof data.area==='string');
    requireSave(record(data.student));
    const {name,group,first=''}=data.student;
    requireSave(typeof first==='string'&&first.length<=40);
    if(data.version===1)requireSave(['workshop','adventure'].includes(data.area));
    requireSave(typeof name==='string'&&((name===''&&group==='')||(validName(name)&&validClass(group))));
    const places={},skipped=readSkipped(data.skipped);
    for(const id of Object.keys(rewards)){
      if(id==='gate'&&!Object.hasOwn(data.places,id)&&data.area!=='gate'){places.gate=newPlace('gate');continue;}
      if(story[id]&&data.version===1){places[id]=newPlace(id);continue;}
      places[id]=readPlace(id,data.places[id],false,skipped);
      if(id==='gate'&&data.places[id].harvest!==undefined)
        places.gate.harvest=harvestAPI.read(places.gate,data.places[id].harvest,compile,action);
      if(id==='village'&&data.places[id].forest!==undefined)
        places.village.forest=forestAPI.read(places.village,data.places[id].forest,action);
    }
    let review=null;
    if(data.review!=null){
      const {area:id,state}=data.review;
      requireSave(data.version===2&&typeof id==="string"&&Object.hasOwn(story,id)&&record(state));
      const base=places[id];
      requireSave(between(state.task,0,base.task-1));
      review={area:id,state:readPlace(id,{...state,completed:base.completed,routes:base.routes,drafts:{}},true,skipped)};
    }
    if(data.area==='gate'||places.gate.completed.length||review?.area==='gate')requireSave(places.trail.task===story.trail.length&&places.village.task===story.village.length);
    if(data.area==='trail')requireSave(places.village.task===story.village.length);
    requireSave(data.destination===undefined||['village','gate'].includes(data.destination));
    // The keyboard introduction precedes the indexed programming tasks.
    const village=places.village;
    const legacy=data.exploration===undefined;
    const fresh=!totalXP(places)&&!village.task&&!village.completed.length&&!village.code&&!village.plan.length&&['meet','practice'].includes(village.stage);
    const exploration=legacy?(fresh?'open':'complete'):data.exploration;
    requireSave(['open','rested','complete'].includes(exploration));
    if(exploration!=='complete'){
      requireSave(!village.task&&!village.completed.length&&['meet','practice'].includes(village.stage));
    }
    const energy=data.energy??(exploration==='open'?45:100);
    requireSave(between(energy,0,100));
    const firstStep=exploration==='open'&&village.stage==='practice'&&
      (data.firstStep===true||village.s.x!==3||village.s.y!==4||village.s.b.bambus>0);
    const voice=voiceAPI.read(data.voice,village.completed.includes('say')||village.task>=story.village.length);
    return {voice,skipped,mastered:readMastered(data.mastered),pantry:pantryAPI.read(data.pantry),writing:writingAPI.read(data.writing),
      writingResume:writingAPI.readResume(data.writingResume),firstStep,energy,exploration,turnCode,messageCode,returnCode,bridgeCode,timber:readTimber(data.timber),turnPlan:readTurnPlan(data.turnPlan),destination:data.destination||'village',student:{name,group,first},guided:!!first&&data.guided===true,area:data.area==='adventure'?'village':data.area,places,review};
  }
  function snapshot(p){
    const {s,code,plan,start,pc,fromPlan,task,stage}=p;
    return {s,code,plan,start,pc,fromPlan,task,stage};
  }
  function saveFile({profile,lesson,courseOpen,area,review,...drafts}){
    const places={};
    for(const [id,p] of Object.entries(profile)){
      const {completed,showQuestion,routes,drafts}=p;
      places[id]={...snapshot(p),completed,showQuestion,routes,drafts};
    }

    if(profile.gate.harvest)places.gate.harvest=profile.gate.harvest;
    if(profile.village.forest)places.village.forest=profile.village.forest;
    Object.assign(places.workshop,{lesson,courseOpen});
    return {format:'RedPanda',version:2,appVersion,...drafts,area:review?.home??area,places,
      review:review?{area,state:snapshot(review.state)}:undefined};
  }
  return {readSave,readTurnPlan,requireSave,record,between,validName,validClass,isQuestStart,appVersion,NewerSave,checkVersion,saveFile};
}
if(typeof module!=='undefined')module.exports=createSaves;
