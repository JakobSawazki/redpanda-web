"use strict";
const forestAPI=typeof module!=='undefined'?require('./forest.js'):ForestBonus;
const harvestAPI=typeof module!=='undefined'?forestAPI.Harvest:Harvest;
const writingAPI=typeof module!=='undefined'?require('./writing.js'):Writing;
const pantryAPI=typeof module!=='undefined'?require('./pantry.js'):Pantry;
const pythonAPI=typeof module!=='undefined'?require('./python.js'):LernPython;
const voiceAPI=typeof module!=='undefined'?require('./voice.js'):Voice;
const CMDS=['laufe','drehe_links','drehe_rechts','nehme_bambus','nehme_frucht','lege_ab_frucht','lege_ab_bambus','lege_ab_zweig','iss_frucht','iss_bambus'];
const NAMES={bambus:'Bambus',frucht:'Früchte',zweig:'Zweige',baum:'Baum',ball:'Ball'};
const DIR=[[0,-1],[1,0],[0,1],[-1,0]];
const key=(x,y)=>x+','+y;
function initial(){
  const o=Object.create(null), put=(x,y,t)=>o[key(x,y)]=t;
  [[4,7],[8,6],[12,11],[21,10],[25,3]].forEach(p=>put(...p,'bambus'));
  [[7,10],[10,5],[23,11],[27,8]].forEach(p=>put(...p,'frucht'));
  [[2,2],[3,3],[2,11],[4,12],[13,3],[14,4],[12,4],[16,8],[17,9],[18,10],[13,13],[25,12],[27,13],[30,11],[28,4],[29,3]].forEach(p=>put(...p,'baum'));
  put(9,8,'ball');
  return {w:32,h:16,x:3,y:7,d:1,o,b:{bambus:0,frucht:0,zweig:0}};
}
const QUEST={mentor:[2,4],basket:[6,6],bamboo:[6,4]};
function questWorld(){
  const o=Object.create(null), put=(x,y,t)=>o[key(x,y)]=t;
  [[0,0],[1,1],[3,0],[4,2],[6,1],[8,2],[10,1],[11,0],[13,1],[0,6],[1,7],[5,6],[7,6],[11,6],[12,7],[13,5],[12,3],[8,3]].forEach(p=>put(...p,'baum'));
  put(...QUEST.mentor,'yuna');put(...QUEST.bamboo,'bambus');
  return {w:14,h:8,x:3,y:4,d:1,o,b:{bambus:0,frucht:0,zweig:0}};
}
const atBasket=s=>s.x===QUEST.basket[0]&&s.y===QUEST.basket[1]&&s.b.bambus>0;
const sensors={
  baum_vorne:s=>neighbor(s,0)==='baum',
  baum_links:s=>neighbor(s,3)==='baum',
  baum_rechts:s=>neighbor(s,1)==='baum',
  ball_vorne:s=>neighbor(s,0)==='ball',
  ist_bambus_hier:s=>s.o[key(s.x,s.y)]==='bambus',
  ist_frucht_hier:s=>s.o[key(s.x,s.y)]==='frucht',
  weg_frei:s=>{const t=neighbor(s,0);return !['rand','baum','yuna'].includes(t)&&(t!=='ball'||!neighbor(s,0,2));}
};
function neighbor(s,offset,dist=1){
  const [dx,dy]=DIR[(s.d+offset)%4],x=s.x+dist*dx,y=s.y+dist*dy;
  return inside(s,x,y)?s.o[key(x,y)]:'rand';
}
const story={
  village:[
    ['mat','Meine Lieblingsmatte','Schreib laufe() für jeden Schritt zur goldenen Matte. Jeder Schritt kommt in eine neue Zeile.','laufe',s=>onMat(s)],
    ['turn','Zum Bambus','Plane die Route zum Bambus. Mit drehe_links() dreht sich Piko auf der Stelle.','drehe_links',s=>s.o[key(s.x,s.y)]==='bambus'],
    ['pick','In den Rucksack','Hole den Nachschub: Laufe zum Bambus und verstaue ihn mit aufnehmen() im Rucksack.','aufnehmen',s=>s.b.bambus>0],
    ['sleep','Gute Nacht','Feierabend: Bring Piko zur Matte und beende den Tag mit schlafen(). Für eine Datei wähle Speichern.','schlafen',s=>s.asleep],
    ['say','Piko spricht','Sende eine Nachricht mit print(). Den Text setzt du in Anführungszeichen.','print',(_,steps)=>steps.some(t=>t.output?.trim())]
  ],
  trail:[['fruit','Eine süße Kaki','Ergänze den Proviant: Laufe zur Frucht und nimm sie auf.','aufnehmen',s=>s.b.frucht>0]],
  gate:[
    ['count','Vier Schritte zum Tor','Lass Piko mit einer for-Schleife vier Felder zum Waldtor laufen. Ein Beispiel steht unter „Vorhersagen und vergleichen“.','for'],
    ['until','Wie lang ist der Weg?','Lauf mit while, solange der Weg frei ist. Manchmal stehst du schon am Tor. Ein Beispiel steht unter „Vorhersagen und vergleichen“.','while']
  ]
};
const descriptions={laufe:'Gehe einen Schritt vorwärts',drehe_links:'Drehe dich nach links',aufnehmen:'Nimm den Gegenstand auf',schlafen:'Schlafe auf der Matte',print:'Ausgabe',reisen:'Reise zum nächsten Ort'};
const onMat=s=>s.x===6&&s.y===4;
function originFor(id){
  const w=questWorld();
  delete w.o['2,4'];delete w.o['6,4'];
  if(id==='gate'){
    w.x=9;
    for(const x of [6,9,11])w.o[key(x,5)]='baum';
    w.o['5,3']='baum';delete w.o['12,3'];delete w.o['13,5'];
    return w;
  }
  if(id==='trail'){
    w.x=1;w.o['4,4']='frucht';w.o['9,2']='baum';delete w.o['4,2'];w.o['2,5']='baum';
  }else w.o['6,2']='bambus';
  return w;
}
const newPlace=id=>({s:originFor(id),plan:[],code:'',completed:[],routes:{},stage:'meet',task:0});
function unlocked(id,index){
  if(id==='gate')return ['laufe','for',...(index>=1?['while']:[]),...(index>=2?['reisen']:[])];
  const all=story.village.map(t=>t[3]);
  const list=id==='trail'?all:all.slice(0,index+1);
  return index===story[id].length?[...list,'reisen']:list;
}
function planSource(list,depth=0){
  const pad='    '.repeat(depth);
  return list.flatMap(v=>{
    if(v.c==='print')return [pad+'print('+JSON.stringify(v.text??'Hallo!')+')'];
    if(v.c)return [pad+v.c+'()'];
    const header=v.sensor?v.kind+' '+(v.neg?'not ':'')+v.sensor+'()':'for i in range('+v.n+')';
    const lines=[pad+header+':',...planSource(v.body,depth+1)];
    if(v.other?.length)lines.push(pad+'else:',...planSource(v.other,depth+1));
    return lines;
  });
}
const atExit=s=>s.y===4&&s.x===s.w-1;
const inside=(s,x,y)=>x>=0&&y>=0&&x<s.w&&y<s.h;
function action(s,c){
  const k=key(s.x,s.y);
  delete s.asleep;
  if(c==='schlafen'){
    if(!onMat(s))return 'Zum Schlafen brauche ich meine Matte.';
    s.asleep=true;return 'Piko schläft.';
  }
  if(c==='reisen')return atExit(s)?'Piko macht sich auf den Weg.':'Zum Reisen muss Piko am rechten Rand auf dem Weg stehen.';
  if(c==='aufnehmen'){
    const item=s.o[k];
    if(!['bambus','frucht','zweig'].includes(item))return 'Hier liegt nichts zum Aufnehmen.';
    delete s.o[k];s.b[item]++;return (item==='frucht'?'Frucht':NAMES[item])+' im Rucksack.';
  }
  if(c==='drehe_links'){s.d=(s.d+3)%4;return 'Piko dreht sich nach links.';}
  if(c==='drehe_rechts'){s.d=(s.d+1)%4;return 'Piko dreht sich nach rechts.';}
  if(c==='laufe'){
    const [dx,dy]=DIR[s.d],x=s.x+dx,y=s.y+dy,t=s.o[key(x,y)];
    if(!inside(s,x,y))return 'Piko steht am Spielfeldrand.';
    if(t==='baum')return 'Vor Piko steht ein Baum.';
    if(t==='yuna')return 'Vor Piko steht Yuna.';
    if(t==='ball'){
      const bx=x+dx,by=y+dy;if(!inside(s,bx,by)||s.o[key(bx,by)])return 'Der Ball hat keinen Platz.';
      delete s.o[key(x,y)];s.o[key(bx,by)]='ball';
    }
    s.x=x;s.y=y;return t==='ball'?'Piko schiebt den Ball.':'Piko läuft ein Feld.';
  }
  const [op,t]=c.startsWith('lege_ab_')?['lege',c.slice(8)]:c.split('_');
  if(op==='nehme'){
    if(s.o[k]!==t)return 'Hier liegt '+(t==='frucht'?'keine Frucht.':'kein Bambus.');
    delete s.o[k];s.b[t]++;return (t==='frucht'?'Frucht':'Bambus')+' aufgenommen.';
  }
  if(op==='lege'){
    if(!s.b[t])return 'Davon ist nichts im Rucksack.';
    if(s.o[k])return 'Auf diesem Feld liegt schon etwas.';
    s.o[k]=t;s.b[t]--;return NAMES[t]+' abgelegt.';
  }
  if(op==='iss'){
    if(!s.b[t])return 'Davon ist nichts im Rucksack.';
    s.b[t]--;if(t==='bambus')s.b.zweig++;return t==='bambus'?'Piko knabbert. Ein Zweig bleibt übrig.':'Piko isst die Frucht.';
  }
  throw Error('Unbekannter Befehl');
}
// Welche Sprachmittel gelten wo? In der Lernwerkstatt (allowed=null) alle. In den Quests öffnen sie sich
// mit dem Fortschritt: zuerst nur Befehle, ab print Variablen und Entscheidungen, for und while am Waldtor.
// Die Tabelle dazu steht in docs/LAUFZEIT.md.
const noComment=/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|#.*/g;
function languageFor(allowed){
  const has=id=>!allowed||allowed.includes(id);
  const reading=has('print')||has('for');
  return {
    commands:allowed?allowed.filter(id=>!['for','while','print','im_rucksack'].includes(id)):CMDS,
    sensors:!allowed?Object.keys(sensors):has('while')?['weg_frei',...(has('im_rucksack')?['im_rucksack']:[])]:[],
    builtins:reading?['print','int','str','len','abs','range']:[],
    statements:['expr',...(reading?['set','if','pass']:[]),...(has('for')?['for','break','continue']:[]),
      ...(has('while')?['while','break','continue','def','return']:[])]
  };
}
// Hinweise zu typischen Schreibfehlern in einer Zeile. Ohne Treffer gilt die Meldung des Python-Kerns.
function lineHint(raw,{commands,sensors:known,statements}){
  const t=raw.replace(noComment,(_,literal)=>literal||'').trim();
  const word=t.match(/^([A-Za-z_]+)/)?.[1];
  if(['for','while'].includes(word)&&!statements.includes(word))return;
  if(/^(for|while|if|elif|def)\b.*\) *: *\S/.test(t)||/^else *: *\S/.test(t))
    return 'Schreibe die Anweisung nach dem Doppelpunkt in die nächste Zeile und rücke sie um vier Leerzeichen ein.';
  if(['for','while'].includes(word)&&!t.endsWith(':'))return 'Am Ende des Schleifenkopfs fehlt der Doppelpunkt.';
  if(word==='for'&&!/^for +[^\W\d]\w* +in +range *\(.*\) *:$/.test(t))return 'Prüfe den Schleifenkopf: for i in range(2): steht für zwei Durchläufe.';
  if(!commands.includes(word)&&!(word==='laufen'&&commands.includes('laufe')))return;
  if(known.includes(word))return;
  if(/^\w+\s*\(\s*\)\s*\w+/.test(t))return 'Setze jeden Aufruf in eine eigene Zeile.';
  if(/^\w+\s*\(\s*\d+\s*\)$/.test(t))return word+'() braucht keine Zahl. Ein Aufruf führt die Aktion einmal aus.';
  if(t===word)return 'Der Name allein startet nichts. Rufe die Funktion mit '+word+'() auf.';
  if(!/^\w+ *\( *\)$/.test(t)&&!/^\w+ *[-+*/%]?=/.test(t))return 'Prüfe beide Klammern und das Zeilenende: '+word+'().';
}
// Prüft das ganze Programm vor dem ersten Schritt. So bleibt Piko bei einem Tippfehler in Zeile 5 am Start stehen.
function checkLanguage(program,language,fail){
  const {commands,sensors:known,builtins,statements}=language;
  const closed='Nutze die Befehle unter „Befehle und Sensoren“.';
  const missing=what=>what+' gibt es in dieser Quest nicht. '+closed;
  const topics={set:'Variablen',def:'Eigene Funktionen',return:'Eigene Funktionen'};
  // Ein bis zwei falsche Buchstaben: lauf() statt laufe().
  const distance=(a,b)=>{
    let row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++)row=row.reduce((next,_,j)=>{
      next.push(j?Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]!==b[j-1])):i);return next;
    },[]);
    return row[b.length];
  };
  const similar=(id,list)=>list.filter(name=>name.length>4&&distance(id,name)<=2).sort((a,b)=>distance(id,a)-distance(id,b))[0];
  const children=n=>Object.values(n).flat(Infinity).filter(v=>v&&typeof v==='object'&&!(v instanceof Set));
  const own=new Set(),tests=new Map();
  (function collect(list){
    for(const n of list){
      if(['set','for','def'].includes(n.k))own.add(n.id);
      if(n.k==='def')n.params.forEach(id=>own.add(id));
      collect(children(n));
    }
  })(program);
  const names=n=>[...(n.k==='name'&&own.has(n.id)?[n.id]:[]),...children(n).flatMap(names)];
  function check(n,line){
    line=n.line??line;
    if(['set','expr','if','for','while','def','return','break','continue','pass'].includes(n.k)&&!statements.includes(n.k))fail(line,missing(topics[n.k]||n.k));
    if(n.k==='expr'&&n.a.k!=='call'){
      const hint=pythonAPI.assignmentHint(n.a,id=>!own.has(id)&&![...commands,...known,...builtins].includes(id));
      if(hint)fail(line,hint);
      if(n.a.k==='name'&&commands.includes(n.a.id)&&!own.has(n.a.id))fail(line,'Der Name allein startet nichts. Rufe die Funktion mit '+n.a.id+'() auf.');
      fail(line,statements.length>1?'Diese Zeile bewirkt nichts. Willst du den Wert mit print() ausgeben oder speichern?':closed);
    }
    if(n.k==='expr'&&known.includes(n.a.id)&&!own.has(n.a.id))fail(line,'Der Sensor beantwortet nur eine Frage. Nutze ihn mit if oder while.');
    if(['name','call'].includes(n.k)&&!own.has(n.id)){
      const all=[...commands,...known,...builtins],lower=n.id.toLowerCase();
      if(n.id!==lower&&all.includes(lower))fail(line,'Python unterscheidet Groß- und Kleinschreibung. Prüfe „'+n.id+'“.');
      if(n.id==='input'&&statements.length>1)fail(line,'input() brauchst du hier nicht. Piko erfährt alles über seine Sensoren.');
      if(!all.includes(n.id)&&!(n.id==='laufen'&&commands.includes('laufe'))){
        if(pythonAPI.outside.has(n.id))fail(line,pythonAPI.nameHint(n.id));
        const near=similar(n.id,[...all,...own]);
        if(near)fail(line,'„'+n.id+'“ gibt es nicht. Meinst du '+near+(n.k==='call'||!own.has(near)?'()':'')+'?');
        if(n.k==='call')fail(line,Object.hasOwn(sensors,n.id)||statements.length===1||CMDS.includes(n.id)||Object.hasOwn(descriptions,n.id)?missing(n.id+'()'):
          'Den Befehl '+n.id+'() gibt es hier nicht. Prüfe die Schreibweise.');
        fail(line,pythonAPI.nameHint(n.id));
      }
      if(n.k==='call'&&n.args.length&&[...commands,...known].includes(n.id))fail(line,n.id+'() braucht keinen Wert. Die Klammern bleiben leer.');
      if(n.k==='name'&&known.includes(n.id))fail(line,'Rufe den Sensor mit Klammern auf: '+n.id+'().');
    }
    if(n.test)tests.set(n.line,[...new Set(names(n.test))]);
    for(const child of children(n))check(child,line);
  }
  program.forEach(n=>check(n));
  return tests;
}
// Führt ein Programm im gemeinsamen Python-Kern aus und liefert alle Schritte für Spielfeld und Einzelschritt.
// Simuliert wird auf einer Kopie: Sensoren sehen dort alle vorherigen Schritte.
function compile(src,world=initial(),allowed=null){
  const sim=JSON.parse(JSON.stringify(world)),rows=src.split(/\r?\n/),steps=[],language=languageFor(allowed);
  const fail=(line,msg)=>{throw Error((line?'Zeile '+line+': ':'')+msg);};
  const tooLong='Mehr als 2.000 Schritte. Prüfe, ob die Schleifenbedingung irgendwann falsch wird.';
  const quoted=v=>typeof v==='string'?'"'+v+'"':pythonAPI.text(v);
  let outputSize=0;
  function emit(e,step){
    if(step.output!==undefined&&(outputSize+=step.output.length+1)>1000000)fail(e.line,'Zu viel Text in der Ausgabe.');
    if(steps.length>=2000)fail(e.line,tooLong);
    const inside=kind=>e.schleifen.some(l=>l.art===kind);
    steps.push({line:e.line,c:null,msg:undefined,kind:undefined,output:undefined,...step,
      inFor:inside('for'),repeated:e.schleifen.some(l=>l.art==='for'&&l.anzahl>1),inWhile:inside('while')});
    if(step.c)action(sim,step.c);
  }
  try{
    const program=pythonAPI.parse(src);
    const tests=checkLanguage(program,language,(line,msg)=>fail(line,lineHint(rows[line-1],language)||msg));
    const last=n=>n.k==='expr'&&['reisen','schlafen'].includes(n.a.id);
    if(allowed&&program.slice(0,-1).some(last))throw Error('Schlafen oder Reisen gehört ans Ende.');
    const live=Object.fromEntries(language.sensors.map(id=>[id,id==='im_rucksack'?
      ()=>sim.b.frucht+sim.b.bambus:()=>sensors[id](sim)]));
    for(const e of pythonAPI.run(src,{maxSteps:20000,befehle:[...language.commands,'laufen'],sensoren:live})){
      const vars={...e.global,...e.lokal};
      if(e.art==='befehl')emit(e,{c:e.id==='laufen'?'laufe':e.id});
      else if(e.art==='ausgabe')emit(e,{msg:'Ausgabe',kind:'print',output:e.text});
      else if(e.art==='bedingung'){
        const head=rows[e.line-1].replace(noComment,(_,literal)=>literal||'').trim();
        const [,word,test]=head.match(/^(if|elif|while)\b\s*(.*?)\s*:$/);
        const values=(tests.get(e.line)||[]).filter(id=>Object.hasOwn(vars,id)).map(id=>id+' = '+quoted(vars[id])).join(', ');
        emit(e,{msg:(values?values+' · ':'')+test.replace(/\s*\(\s*\)/g,'()').replace(/ +/g,' ')+' → '+(e.ja?'True':'False'),kind:word==='while'?'while':'if'});
      }else if(e.art==='zuweisung'&&e.runde){
        if(e.anzahl>64)fail(e.line,'range erlaubt hier höchstens 64 Wiederholungen.');
        emit(e,{msg:'Durchlauf '+e.runde+' von '+e.anzahl,kind:'for'});
      }else if(e.art==='zuweisung')emit(e,{msg:e.id+(Object.hasOwn(vars,e.id)?' = '+quoted(vars[e.id]):' ist jetzt eine Funktion.'),kind:'set'});
      else if(e.art==='schleifenende')emit(e,{msg:'Zählschleife beendet.',kind:'for'});
      else if(e.art==='aufruf')emit(e,{msg:'Springe in die Funktion '+e.funktion+'().',kind:'call'});
      else if(e.art==='rueckgabe')emit(e,{msg:'return liefert '+quoted(e.wert)+'.',kind:'call'});
    }
  }catch(e){
    if(e instanceof RangeError)throw Error('Das Programm ist zu stark verschachtelt. Teile es in kleinere Schritte auf.');
    if(!(e instanceof pythonAPI.Fehler))throw e;
    if(e.art==='Schrittgrenze')fail(e.line,tooLong);
    fail(e.line,e.art==='SyntaxError'&&lineHint(rows[e.line-1]||'',language)||e.message);
  }
  return steps;
}
// Die Welt im Editor bleibt bei der Prüfung der anderen Weglängen unverändert.
// Isolierte Bonusaufgabe: genau eine Definition und ein Aufruf.
const turnStarter='def drehe_rechts():\n    # Deine Anweisungen\n    \n\n# Hier aufrufen\n';
const messageStarter='def melde():\n    print("Bereit!")\n\n# Hier zweimal aufrufen\n';
const returnStarter='def zaehle_vorrat():\n    print(5 + 3)\n\nvorrat = zaehle_vorrat()\nprint(vorrat + 2)\n';
// Freie Lösungen im gemeinsamen Python-Kern.
function returnTrace(source){
  const {text,kind}=pythonAPI,quoted=v=>typeof v==='string'?"'"+v+"'":text(v),steps=[],shown=[];
  const list=vars=>Object.entries(vars).map(([id,v])=>id+' = '+quoted(v)).join(', ');
  const fail=(line,error)=>({steps,line,error});
  let result,at,printed=false,def=null;
  const none='Die Funktion hat None zurückgegeben (kein Zahlenwert). None + 2 geht nicht. Welche Anweisung gibt die Zahl zurück?';
  try{
    const program=pythonAPI.parse(source);
    def=program.find(node=>node.k==='def'&&node.id==='zaehle_vorrat');
    if(!def)return fail(program[0]?.line,'Beginne mit def zaehle_vorrat():');
    const defs=new Map(program.filter(node=>node.k==='def').map(node=>[node.line,node.id]));
    for(const e of pythonAPI.run(source,{maxSteps:1000})){
      const step={line:e.line},main=!e.funktion;
      if(e.art==='zeile'){
        if(main&&defs.has(e.line))steps.push({...step,msg:'Definition gespeichert. Noch keine Ausgabe und kein Aufruf.'});
        continue;
      }
      const top=e.tiefe===1&&e.funktion==='zaehle_vorrat';
      if(top&&(e.art==='rueckgabe'||e.art==='ende')){result=e.wert;at=e.line;}
      if(e.art==='ende')continue;
      if(e.art==='aufruf')step.msg='Aufruf: Springe in die Funktion'+(e.parameter.length?' mit '+list(e.lokal):'')+'.';
      else if(e.art==='rueckgabe')step.msg='return gibt '+quoted(e.wert)+' an die Stelle des Aufrufs zurück.';
      else if(e.art==='bedingung')step.msg='Die Bedingung ist '+(e.ja?'wahr.':'falsch.');
      else if(e.art==='schleifenende')step.msg='Zählschleife beendet.';
      else if(e.art==='zuweisung'){
        const value=(e.lokal||e.global)[e.id];
        step.msg=(main?'Im Hauptprogramm: ':'In der Funktion: ')+e.id+(value===undefined?' ist jetzt die Funktion selbst. Zum Aufrufen fehlen die Klammern ().':' = '+quoted(value)+'.');
        if(main&&e.id==='vorrat'&&value!==undefined)step.value=value;
      }else{
        step.output=e.werte.length===1&&typeof e.werte[0]==='number'?e.werte[0]:e.text;
        step.msg=main?'Jetzt wird das Ergebnis ausgegeben.':'print zeigt '+(e.text||'eine leere Zeile')+' an, gibt aber nichts an den Aufrufer zurück.';
        if(main)shown.push(...(e.text.match(/-?\d+/g)||[]));else printed=true;
      }
      const values=list(e.lokal||e.global);
      if(values)step.valueLabel=(main?'':'In der Funktion · ')+values;
      steps.push(step);
    }
    if(result===undefined)return fail(undefined,'Die Definition allein rechnet nichts aus. Rufe die Funktion auf und speichere den Wert.');
    if(result===null)return fail(def.line,printed?none:'Die Funktion gibt None zurück. Schreibe hinter return, wie viele Bündel Piko zählt.');
    if(typeof result!=='number')return fail(at,'Die Funktion liefert '+quoted(result)+' vom Typ '+kind(result)+'. Zum Weiterrechnen brauchst du eine Zahl ohne Anführungszeichen.');
    if(result!==8)return fail(at,'Mit 5 und 3 Bündeln soll die Funktion 8 zurückgeben. Prüfe deine Rechnung.');
    if(!shown.includes('10'))return fail(undefined,'Zeige jetzt den neuen Vorrat mit print(vorrat + 2).');
    // Mit einem anderen Rückgabewert muss sich auch die Ausgabe ändern.
    const other=[];
    for(const e of pythonAPI.run(source,{maxSteps:1000,ersatz:{zaehle_vorrat:20}}))
      if(e.art==='ausgabe'&&!e.funktion)other.push(...(e.text.match(/-?\d+/g)||[]));
    if(!other.includes('22'))return fail(undefined,'Die 10 stimmt, kommt aber nicht vom Rückgabewert. Rechne mit dem Ergebnis der Funktion weiter.');
    return {steps};
  }catch(e){
    const {line,error}=pythonError(e);
    return fail(line,result===null&&e.art==='TypeError'?none:error);
  }
}
const bridgeStarter='def rest(bretter):\n    return 8 - 3\n\nprint(rest(8))\nprint(rest(12))\n';
const timberOptions={left:['8','bretter','12'],sign:['-','+'],cost:['2','3','4'],first:['3','8','12','20'],second:['3','8','12','20']};
function readTimber(plan={left:'8',sign:'-',cost:'3',first:'8',second:'12'}){
  requireSave(plan&&typeof plan==='object'&&!Array.isArray(plan));
  const result={};
  for(const [key,allowed] of Object.entries(timberOptions)){
    requireSave(allowed.includes(plan[key]));
    result[key]=plan[key];
  }
  return result;
}
function timberTrace(plan){
  const {left,sign,cost,first,second}=readTimber(plan);
  const run=bridgePattern('def rest(bretter):\n    return '+[left,sign,cost].join(' ')+'\n\nprint(rest('+first+'))\nprint(rest('+second+'))');
  // Both phases share one line in Python but occupy separate blocks in the plan.
  const block=({line,output})=>line===1?'def':line===2?'body':(output===undefined?'call':'out')+(line===4?'1':'2');
  // Der Plan spricht von Rückgabe und Ausgabe, nicht von return und print.
  const planned=msg=>msg.replace(/^return /,'Die Rückgabe ').replace(/^print /,'Die Ausgabe ');
  const steps=run.steps.map(step=>({...step,msg:planned(step.msg),block:block(step)}));
  if(first===second)return {steps,block:'call2',error:'Wähle beim zweiten Aufruf eine andere Anzahl an Brettern.'};
  return {steps,block:run.error?'body':undefined,error:run.error};
}
// Freie Lösungen laufen im gemeinsamen Python-Kern. Der Brückenplan behält bridgePattern.
function bridgeTrace(source){
  const rows=source.split(/\r?\n/),steps=[],calls=[],shown=[];
  const {text,kind}=pythonAPI,quoted=v=>typeof v==='string'?"'"+v+"'":text(v);
  const list=vars=>Object.entries(vars).map(([id,v])=>id+' = '+quoted(v)).join(', ');
  let parameter='bretter',printed=false;
  const label=e=>e.lokal?'Aufruf '+calls.length+' · '+(list(e.lokal)||'keine lokalen Werte'):
    'Hauptprogramm · '+(list(e.global)||parameter+' ist hier nicht definiert.');
  const fail=(line,error)=>({steps,line,error});
  // Setzt lokale Werte in eine reine Rechnung ein, damit der Rechenweg sichtbar bleibt.
  const worked=e=>{
    const formula=rows[e.line-1].split('#')[0].match(/\breturn\s+([\wäöüÄÖÜß\s+*%/-]+)$/)?.[1].trim();
    if(!formula||typeof e.wert!=='number'||!/[-+*%/]/.test(formula))return '';
    return ' · '+formula.replace(/[A-Za-zäöüÄÖÜß_][\wäöüÄÖÜß]*/g,id=>text(e.lokal[id]??e.global[id]))+' = '+e.wert;
  };
  const say={
    aufruf:e=>e.parameter.length?'Das Argument '+quoted(e.werte[0])+' wird dem lokalen Parameter '+e.parameter[0]+' zugewiesen.':'Springe in die Funktion.',
    rueckgabe:e=>'return liefert '+quoted(e.wert)+'.',
    ende:()=>'Die Funktion endet ohne return. Der Aufruf liefert None.',
    zuweisung:e=>{
      const value=(e.lokal||e.global)[e.id];
      return e.id+(value===undefined?' ist jetzt die Funktion selbst. Zum Aufrufen fehlen die Klammern ().':' bekommt den Wert '+quoted(value)+'.');
    },
    bedingung:e=>'Die Bedingung ist '+(e.ja?'wahr.':'falsch.'),
    schleifenende:()=>'Zählschleife beendet.',
    ausgabe:e=>e.direkt&&!e.funktion?'print zeigt den Rückgabewert an. Der Aufruf ist beendet.':'print zeigt '+(e.text||'eine leere Zeile')+' an.'
  };
  try{
    const program=pythonAPI.parse(source),def=program.find(n=>n.k==='def'&&n.id==='rest');
    if(!def)return fail(program[0]?.line,'Lege die Funktion rest mit dem Parameter bretter an: def rest(bretter):');
    if(def.params.length!==1)return fail(def.line,'Zwischen die Klammern gehört genau ein Parametername: def rest(bretter):');
    parameter=def.params[0];
    const defs=new Map(program.filter(n=>n.k==='def').map(n=>[n.line,n.id]));
    for(const e of pythonAPI.run(source,{maxSteps:1000})){
      if(e.art==='zeile'){
        if(defs.has(e.line)&&!e.funktion)steps.push({line:e.line,msg:defs.get(e.line)==='rest'?
          'Die Definition merkt sich den Namen '+parameter+'. Der Wert kommt erst beim Aufruf.':
          'Die Definition von '+defs.get(e.line)+' ist gespeichert. Sie läuft erst beim Aufruf.',valueLabel:label(e)});
        continue;
      }
      if(e.art==='aufruf'&&e.funktion==='rest'&&e.tiefe===1)calls.push({n:e.werte[0],line:e.line});
      if(e.tiefe===1&&e.funktion==='rest'&&(e.art==='rueckgabe'||e.art==='ende'))Object.assign(calls.at(-1),{result:e.wert,at:e.line,ended:e.art==='ende'});
      const step={line:e.line,msg:say[e.art](e),valueLabel:label(e)+(e.art==='rueckgabe'?worked(e):'')};
      if(e.art==='ausgabe'){
        step.output=e.werte.length===1&&typeof e.werte[0]==='number'?e.werte[0]:e.text;
        if(e.funktion)printed=true;else shown.push(...(e.text.match(/-?\d+/g)||[]));
      }
      steps.push(step);
    }
    const odd=calls.find(c=>!(Number.isSafeInteger(c.n)&&c.n>=3));
    if(odd)return fail(odd.line,'Rufe rest mit einer ganzen Zahl ab 3 auf, zum Beispiel rest(8). Eine Brücke braucht drei Bretter.');
    if(new Set(calls.map(c=>c.n)).size<2)return fail(calls.at(-1)?.line,'Probiere zwei verschiedene Vorräte aus. Schreibe für jeden einen eigenen print-Aufruf.');
    const wrong=calls.find(c=>c.result!==c.n-3);
    if(wrong){
      const {n,result}=wrong,at=wrong.ended?def.line:wrong.at;
      if(result===null)return fail(at,printed?'Die Funktion zeigt etwas an, gibt aber None zurück. Welche Anweisung gibt die Zahl an den Aufruf zurück?':
        'Die Funktion gibt None zurück. Schreibe hinter return, was übrig bleibt.');
      if(typeof result!=='number')return fail(at,'Die Funktion liefert '+quoted(result)+' vom Typ '+kind(result)+'. Gebraucht wird eine ganze Zahl.');
      return fail(at,'Bei '+n+' Brettern bleiben '+(n-3)+' übrig, deine Funktion liefert '+result+'. '+
        (calls.every(c=>c.result===calls[0].result)?'Beide Ergebnisse sind gleich. Welcher Name steht für den wechselnden Vorrat?':'Ziehst du vom jeweiligen Vorrat genau drei Bretter ab?'));
    }
    const hidden=calls.find(c=>!shown.includes(String(c.result)));
    if(hidden)return fail(hidden.line,'Der Aufruf rest('+hidden.n+') liefert '+hidden.result+'. Zeige diesen Rückgabewert mit print an.');
    // Auch Vorräte, die nicht im Programm stehen, müssen passen.
    for(const n of [3,8,12,47]){
      let result;
      for(const e of pythonAPI.run(source+'\nrest('+n+')',{maxSteps:2000}))
        if(e.tiefe===1&&e.funktion==='rest'&&(e.art==='rueckgabe'||e.art==='ende'))result=e.wert;
      if(result!==n-3)return fail(def.line,'Deine Aufrufe passen. Bei '+n+' Brettern liefert die Funktion aber '+quoted(result)+' statt '+(n-3)+'. Rechne mit dem Parameter statt mit festen Fällen.');
    }
    return {steps};
  }catch(e){
    const {line,error}=pythonError(e);
    return fail(line,error);
  }
}
function bridgePattern(source){
  const rows=source.split(/\r?\n/).flatMap((raw,i)=>{
    const text=raw.split('#')[0].trimEnd();
    return text?[{line:i+1,text}]:[];
  });
  const steps=[];
  const fail=(row,error)=>({steps,line:row?.line,error});
  const [def,body,...calls]=rows;
  if(!/^def +rest *\( *bretter *\) *:$/.test(def?.text||''))
    return fail(def,'In der Definition steht der Parametername bretter zwischen den Klammern: def rest(bretter):');
  const formula=body?.text.match(/^    return +(bretter|0|[1-9]\d{0,3})(?: *([-+]) *(bretter|0|[1-9]\d{0,3}))?$/);
  if(!formula)return fail(body,'Rücke return vier Leerzeichen ein. Hier kannst du bretter und ganze Zahlen mit + oder - verbinden.');
  if(calls.length>2)return fail(calls[2],'Lass genau zwei Aufrufe stehen.');
  const inputs=calls.map(row=>Number(row.text.match(/^print *\( *rest *\( *([1-9]\d{0,3}) *\) *\)$/)?.[1]));
  const bad=inputs.findIndex(n=>!(n>=3));
  if(bad>=0)return fail(calls[bad],'Nutze print(rest(8)) mit einer ganzen Zahl von 3 bis 9999.');
  const outside='Hauptprogramm · bretter ist hier nicht definiert.';
  steps.push({line:def.line,msg:'Die Definition merkt sich den Namen bretter. Der Wert kommt erst beim Aufruf.',valueLabel:outside});
  const results=inputs.map((n,i)=>{
    const local='Aufruf '+(i+1)+' · bretter = '+n;
    const value=term=>term==='bretter'?n:Number(term);
    const left=value(formula[1]),right=value(formula[3]||0);
    const result=formula[2]==='-'?left-right:left+right;
    steps.push({line:calls[i].line,msg:'Das Argument '+n+' wird dem lokalen Parameter bretter zugewiesen.',valueLabel:local},
      {line:body.line,msg:'return liefert '+result+'.',valueLabel:local+' · '+formula[0].trim().slice(7).replaceAll('bretter',String(n))+' = '+result},
      {line:calls[i].line,msg:'print zeigt den Rückgabewert an. Der Aufruf ist beendet.',valueLabel:outside,output:result});
    return result;
  });
  if(inputs.length!==2||inputs[0]===inputs[1])return fail(calls[1],'Probiere zwei verschiedene Vorräte aus. Schreibe für jeden einen eigenen print-Aufruf.');
  const mismatch=results.findIndex((r,i)=>r!==inputs[i]-3);
  if(mismatch>=0){
    const n=inputs[mismatch];
    return fail(body,'Bei '+n+' Brettern bleiben '+(n-3)+' übrig, deine Funktion liefert '+results[mismatch]+'. '+
      (results[0]===results[1]?'Beide Ergebnisse sind gleich. Welcher Name steht für den wechselnden Vorrat?':'Ziehst du vom jeweiligen Vorrat genau drei Bretter ab?'));
  }
  return {steps};
}
const turnDirections=['Nord','Ost','Süd','West'];
// Verfolgt eine selbst geschriebene Funktion ohne Rückgabewert. Rechtsdrehung und Meldung nutzen das gemeinsam.
function functionTrace(source,name,{befehle=[],maxSteps=1000,defined}){
  const {text}=pythonAPI,quoted=v=>typeof v==='string'?"'"+v+"'":text(v);
  const list=vars=>Object.entries(vars).map(([id,v])=>id+' = '+quoted(v)).join(', ');
  const steps=[],calls=[],open=[],run={steps,calls,bare:null,outside:null,main:[]};
  let active=null;
  // Erst am Ende ist bekannt, wie viele Aufrufe es gab.
  const finish=more=>{
    for(const step of steps){
      if(step.kind==='call')step.msg='Aufruf '+step.nr+' von '+calls.length+': Springe in die Funktion.';
      if(step.kind==='return')step.msg='Zurück '+(step.to?'in '+step.to+'()':'im Hauptprogramm')+'. '+
        (step.nr<calls.length?'Weiter mit Aufruf '+(step.nr+1)+'.':!more?.error&&step===steps.at(-1)?'Ende.':'');
      step.msg=step.msg.trim();
    }
    return Object.assign(run,more);
  };
  try{
    const program=pythonAPI.parse(source);
    run.def=program.find(node=>node.k==='def'&&node.id===name);
    if(!run.def)return finish({line:program[0]?.line,error:'Beginne mit def '+name+'():'});
    const known=new Set([...befehle,...program.filter(node=>node.k==='def').map(node=>node.id)]);
    // Ein Name ohne Klammern ist gültiges Python, startet aber nichts.
    const bare=list=>{for(const node of list){
      if(node.k==='expr'&&node.a.k==='name'&&known.has(node.a.id))run.bare??={line:node.line,id:node.a.id};
      bare(node.body||[]);bare(node.other||[]);
    }};
    bare(program);
    const defs=new Set(program.filter(node=>node.k==='def').map(node=>node.line));
    for(const e of pythonAPI.run(source,{maxSteps,befehle})){
      const step={line:e.line},call=active?.call;
      const back=()=>{
        const last=open.pop(),valueLabel=open.length?'':list(e.global);
        if(active?.depth===e.tiefe){
          steps.push({line:last.line,kind:'return',nr:calls.length,to:open.at(-1)?.name,valueLabel});
          active=null;
        }else steps.push({line:last.line,msg:'Zurück aus '+last.name+'().',valueLabel});
      };
      if(e.art==='zeile'){
        if(!e.funktion&&defs.has(e.line))steps.push({...step,kind:'def',msg:'Definition gespeichert. '+defined});
        continue;
      }
      if(e.art==='ende'){back();continue;}
      const values=list(e.lokal||e.global);
      step.valueLabel=values&&(e.funktion?'In der Funktion · ':'')+values;
      if(e.art==='aufruf'){
        open.push({name:e.funktion,line:e.line});
        if(!active&&e.funktion===name){
          active={depth:e.tiefe,call:{line:e.line,lefts:0,outputs:[],result:null}};
          calls.push(active.call);
          Object.assign(step,{kind:'call',nr:calls.length});
        }else step.msg='Springe in die Funktion '+e.funktion+'().';
      }else if(e.art==='rueckgabe'){
        step.msg=e.wert===null?'return beendet die Funktion.':'return gibt '+quoted(e.wert)+' an die Stelle des Aufrufs zurück.';
        steps.push(step);
        if(active?.depth===e.tiefe)call.result=e.wert;
        back();continue;
      }else if(e.art==='befehl'){
        step.c=e.id;step.msg='Vierteldrehung nach links.';
        if(call)call.lefts++;else run.outside??=e.line;
      }else if(e.art==='bedingung')step.msg='Die Bedingung ist '+(e.ja?'wahr.':'falsch.');
      else if(e.art==='schleifenende')step.msg='Zählschleife beendet.';
      else if(e.art==='zuweisung'){
        const value=(e.lokal||e.global)[e.id];
        step.msg=(e.runde?'Durchlauf '+e.runde+': ':'')+e.id+(value===undefined?
          ' ist jetzt eine Funktion. Zum Aufrufen fehlen die Klammern ().':' = '+quoted(value)+'.');
      }else{
        step.output=e.text;step.msg='print zeigt '+(e.text.trim()?e.text:'eine leere Zeile')+' an.';
        if(call)call.outputs.push(e.text);else run.main.push({line:e.line,text:e.text,direct:e.direkt});
      }
      steps.push(step);
    }
    return finish();
  }catch(e){
    const problem=pythonError(e);
    if(problem.word===name)problem.error='Python liest von oben nach unten und kennt '+name+'() hier noch nicht. Rufe die Funktion erst unter der Definition auf.';
    return finish(problem);
  }
}
function pythonError(e){
  if(e instanceof RangeError)return {error:'Das Programm ist zu stark verschachtelt. Teile es in kleinere Schritte auf.'};
  if(!(e instanceof pythonAPI.Fehler))throw e;
  return {line:e.line,error:e.message,word:e.wort};
}
const nameOnly=bare=>({line:bare.line,error:'Der Name allein startet nichts. Rufe die Funktion mit '+bare.id+'() auf.'});
function turnTrace(source){
  // Ein Plan darf bis zu vier Aufrufe mit langen Schleifen enthalten.
  const run=functionTrace(source,'drehe_rechts',{befehle:['drehe_links'],maxSteps:8000,defined:'Piko bleibt stehen.'});
  if(run.word&&run.word!=='drehe_rechts'&&(CMDS.includes(run.word)||Object.hasOwn(sensors,run.word)||run.word==='laufen'))
    run.error=run.word+'() gehört nicht zu dieser Übung. Piko soll sich auf der Stelle drehen, dafür hast du drehe_links().';
  return run;
}
function messageTrace(source){
  const run=functionTrace(source,'melde',{defined:'Noch keine Ausgabe.'}),{calls,def,bare}=run;
  const fail=(line,error)=>Object.assign(run,{line,error});
  if(run.error)return run;
  if(calls.length!==2&&bare)return Object.assign(run,nameOnly(bare));
  if(!calls.length)return fail(undefined,'Die Definition allein gibt nichts aus. Rufe melde() unter der Definition auf.');
  const silent=calls.find(call=>!call.outputs.some(text=>text.trim()));
  if(silent)return fail(def.line,typeof silent.result==='string'&&silent.result.trim()?
    'melde() gibt den Text zurück, zeigt ihn aber nicht selbst an. Nutze in der Funktion print statt return.':
    'melde() zeigt noch keinen Text an. Gib in der Funktion mit print eine Meldung aus.');
  if(calls.length!==2)return fail(undefined,'Du hast melde() '+calls.length+'-mal aufgerufen. Für diese Aufgabe brauchst du zwei Aufrufe.');
  const none=run.main.find(out=>out.direct&&out.text==='None');
  if(none)return fail(none.line,'melde() zeigt den Text schon selbst an und gibt None zurück. Das äußere print schreibt dieses None dazu. Rufe melde() allein auf.');
  return run;
}
function turnPlanSource(plan){
  const lines=['def drehe_rechts():'];
  for(const n of plan.body){
    if(n===null)lines.push('    drehe_links()');
    else lines.push('    for i in range('+n+'):','        drehe_links()');
  }
  if(plan.call)for(let i=0;i<(plan.count??1);i++)lines.push('drehe_rechts()');
  return lines.join('\n');
}
// Stabile Aufgaben-IDs pro Ort. XP werden aus den Abschlüssen berechnet.
const lessonIds=['sequence','decision','for','while','debug'];
const rewards={adventure:{yuna:50},workshop:Object.fromEntries(lessonIds.map(id=>[id,10]))};
for(const [id,tasks] of Object.entries(story))rewards[id]=Object.fromEntries(tasks.map(([k])=>[k,10]));
const routeBonus=5;
const routeTargets={turn:'bambus',pick:'bambus',sleep:'matte',fruit:'frucht'};
const targetAt=(w,id)=>id==='sleep'?onMat(w):w.o[key(w.x,w.y)]===routeTargets[id];
// Nur der Weg bis zum ersten Zielkontakt zählt. Rückläufe löschen die Schleife.
function solutionRoute(area,id,steps){
  const w=originFor(area),path=[w.y*w.w+w.x];
  for(const {c} of steps){
    if(c!=='laufe'&&c!=='drehe_links')continue;
    action(w,c);
    const cell=w.y*w.w+w.x,back=path.indexOf(cell);
    if(back<0)path.push(cell);else path.length=back+1;
    if(targetAt(w,id))return path;
  }
  return null;
}
const bonusXP=(place,id)=>place.routes?.[id]?.length===2?routeBonus:0;
// Zwei Quests im Bambusdorf spielen in der Vorratskammer. Ihr Abschluss steht in mastered,
// nicht in completed. So behalten alte Spielstände ihre Aufgabennummern.
const pantryQuests={stock:'Wie viel bleibt?',delivery:'Reicht der Vorrat?'},pantryXP=10;
const extraQuests={...Object.fromEntries(voiceAPI.ids.map(id=>[id,voiceAPI.tasks[id].title])),...pantryQuests};
const maxQuestXP=Object.keys(story).reduce((sum,id)=>sum+Object.values(rewards[id]).reduce((a,b)=>a+b,0),0)
  +Object.keys(routeTargets).length*routeBonus+Object.keys(extraQuests).length*pantryXP
  +[...forestAPI.quests,...harvestAPI.quests].reduce((sum,q)=>sum+q.xp,0);
function totalXP(places,mastered=[]){
  return harvestAPI.points(places.gate)+forestAPI.points(places.village)+pantryXP*Object.keys(extraQuests).filter(id=>mastered.includes(id)).length+Object.keys(rewards).reduce((sum,id)=>sum+(places[id]?.completed||[]).reduce((n,k)=>n+rewards[id][k]+bonusXP(places[id],k),0),0);
}
// Freiwillige Übungen ohne XP. Gelöst zählt eine erfolgreiche Prüfung per Code oder Plan.
const exercises={
  'Entscheidungen':{route:'Darf Piko liefern?',paths:'Zwei Wege zum Ziel',crossing:'Brücke frei?',night:'Nachtlieferung'},
  'Funktionen':{turn:'Rechtsdrehung',message:'Eine Funktion gibt Text aus',return:'Mit einem Rückgabewert rechnen',bridge:'Zwei Brücken, eine Funktion'},
  'Eigene Programme':Object.fromEntries(writingAPI.ids.map(id=>[id,writingAPI.tasks[id].title]))
};
const optionalIds=Object.values(exercises).flatMap(group=>Object.keys(group));
const exerciseIds=[...Object.keys(extraQuests),...optionalIds];
const {checkQuestPlan,questHint,lessons,checkLesson,checkTurn,checkGate}=
  (typeof module!=='undefined'?require('./grading.js'):createGrading)({
    initial,key,compile,action,questWorld,atBasket,planSource,onMat,originFor,turnTrace,nameOnly,turnDirections,unlocked
  });
const {readSave,readTurnPlan,requireSave,record,between,validName,validClass,isQuestStart,appVersion,NewerSave,checkVersion,saveFile}=
  (typeof module!=='undefined'?require('./saves.js'):createSaves)({
  key,inside,NAMES,QUEST,CMDS,descriptions,sensors,story,lessonIds,rewards,exerciseIds,extraQuests,
  targetAt,routeTargets,solutionRoute,originFor,questWorld,newPlace,onMat,action,compile,planSource,unlocked,
  turnStarter,messageStarter,returnStarter,bridgeStarter,readTimber,totalXP,forestAPI,harvestAPI,pantryAPI,writingAPI,voiceAPI
});
if(typeof module!=='undefined')module.exports={checkGate,solutionRoute,originFor,story,unlocked,readSave,totalXP,validName,checkLesson,lessons,sensors,planSource,initial,action,compile,key,questWorld,atBasket,checkQuestPlan,QUEST};
if(typeof module!=='undefined')Object.assign(module.exports,{checkTurn,turnTrace,turnPlanSource,readTurnPlan,messageTrace,returnTrace,bridgeTrace,bridgePattern,timberTrace,exerciseIds});
if(typeof module!=='undefined')module.exports.maxQuestXP=maxQuestXP;
if(typeof document!=='undefined'){
const $=id=>document.getElementById(id), board=$('board'), ctx=board.getContext('2d');
const clone=s=>JSON.parse(JSON.stringify(s));
let s=initial(),mode='spielen',start=null,program=null,pc=0,timer=null,active=0,plan=[];
let hintSelection=null;
const workshopSample=$('code').value;
const profile={
  adventure:{s:questWorld(),code:'',plan:[],completed:[],stage:'meet',showQuestion:false},
  village:newPlace('village'),trail:newPlace('trail'),gate:newPlace('gate'),
  workshop:{s:initial(),code:workshopSample,plan:[],completed:[]},
};
let area='workshop', stage='meet', fromPlan=false;
let exploration='open',firstStep=false,energy=45;
let pantry=pantryAPI.fresh(),writing=writingAPI.starter(),writingResume,mastered=[],skipped=[],voice=voiceAPI.read();
const voiceUI=voiceAPI.mount($,()=>checkpoint(),id=>{
  master(id);refreshQuest();$('quest-retry').focus({preventScroll:true});
},(line,failed)=>{
  revealLine($('voice-code'),line);
  drawLines($('voice-code'),$('voice-lines'),line,failed?'line line-error':'line');
});
for(const id of ['run','step','pause','reset']){
  $('voice-'+id).prepend?.($(id).querySelector('svg').cloneNode(true));
}
$('voice-code').onscroll=()=>{$('voice-lines').scrollTop=$('voice-code').scrollTop;};
const missingVoice=()=>voiceAPI.ids.find(id=>!mastered.includes(id)&&!skipped.includes(id));
const speaking=()=>area==='village'&&!review&&!current()&&voice.active;
// Gilt nur bis zum Neuladen, damit er auf einem gemeinsam genutzten PC nicht aktiv bleibt.
let devMode=false;
function showMastered(){
  for(const [id,panel] of Object.entries({turn:'turn-task',message:'message-lab',return:'return-lab',bridge:'bridge-lab'}))
    $(panel).classList.toggle('mastered',mastered.includes(id));
  const tasks=[...Object.keys(pantryQuests),...Object.keys(exercises['Entscheidungen'])];
  const solved=tasks.filter(id=>mastered.includes(id)).length;
  $('pantry-count').hidden=!solved;
  $('pantry-count').textContent='· '+solved+' von '+tasks.length;
  const written=writingAPI.ids.filter(id=>mastered.includes(id)).length;
  $('writing-count').hidden=!written;
  $('writing-count').textContent='· '+written+' von '+writingAPI.ids.length;
}
function master(id){
  if(mastered.includes(id))return;
  mastered.push(id);skipped=skipped.filter(k=>k!==id);showMastered();checkpoint();
  if(Object.hasOwn(extraQuests,id)){
    updateStudent();refreshQuest();render();
    notifyPlayer('+'+pantryXP+' XP · '+totalXP(profile,mastered)+' XP insgesamt');
  }else notifyPlayer('Im Lernnachweis abgehakt · '+optionalIds.filter(k=>mastered.includes(k)).length+' von '+optionalIds.length+' Übungen');
}
function showForest(){
  const gate=profile.gate;
  const harvests=harvestAPI.quests.filter(q=>harvestAPI.unlocked(q,gate));
  $('harvest-open').hidden=!inQuest()||!!review||!harvests.length;
  const collected=harvests.filter(q=>gate.harvest?.[q.id]?.solution).length;
  const total=harvestAPI.quests.length;
  $('harvest-count').textContent=(collected===total?'✓ ':'')+collected+'/'+total;
  $('harvest-open').title='Sammelrunde · '+harvestAPI.points(gate)+' von '+harvestAPI.quests.reduce((n,q)=>n+q.xp,0)+' Bonus-XP';
  const village=profile.village;
  const unlocked=forestAPI.quests.filter(q=>forestAPI.unlocked(q,village));
  $('forest-open').hidden=!inQuest()||!!review||!unlocked.length;
  const n=unlocked.filter(q=>village.forest?.[q.id]?.solution).length;
  $('forest-count').textContent=n===3?'✓ 3/3':n+'/3';
  $('forest-open').title='Freiwillige Quests · '+forestAPI.points(village)+' von 30 Bonus-XP';
}
$('harvest-open').onclick=()=>{
  pause();
  openForest({gate:profile.gate,action,compile,save:()=>{updateStudent();showForest();checkpoint();}});
};
$('forest-open').onclick=()=>{
  pause();
  openForest({village:profile.village,action,compile,loops:profile.gate.completed.includes('count'),
    save:()=>{updateStudent();showForest();checkpoint();}});
};
$('pantry-open').onclick=()=>{
  if(speaking())return;
  pause();
  openPantry(pantry,()=>checkpoint(),{has:id=>mastered.includes(id),add:master,open:pantryUnlocked,write:!voice.legacy},missingPantry()||'stock');
};
// Schreiben setzt Lesen voraus: Variablen und Entscheidungen aus der Vorratskammer, Schleifen aus dem Waldtor.
function writingUnlocked(id){
  return devMode||mastered.includes(id)||!missingPantry()&&(['sum','climate'].includes(id)||passed('gate','until'));
}
$('writing-open').onclick=()=>{
  pause();
  openWriting(writing,marker=>{writingResume=marker;checkpoint();},
    {has:id=>mastered.includes(id),add:master,open:writingUnlocked},writingResume);
};
// Nach „Piko spricht“ führt die Schriftrolle in die Vorratskammer. Erst danach geht die Reise weiter.
const missingPantry=()=>Object.keys(pantryQuests).find(id=>!mastered.includes(id)&&!skipped.includes(id));
const pantryQuest=()=>area==='village'&&!review&&!current()&&!speaking()?missingPantry():undefined;
// Die Übungen 3 bis 6 bleiben freiwillig, öffnen sich aber erst nach den beiden Quests.
function pantryUnlocked(id){
  const missing=missingPantry();
  return devMode||!missing||id===missing||mastered.includes(id)||skipped.includes(id);
}
// Orte, an denen schon etwas gelöst ist, bleiben mit älteren Spielständen erreichbar.
function travelBlock(){
  if(!inQuest()||review||current()||!missingPantry())return '';
  const next=nextPlace();
  if(next==='village'||area==='gate'||profile[next].task||profile[next].completed.length)return '';
  return 'Löse zuerst „'+pantryQuests[missingPantry()]+'“ in der Vorratskammer. Danach geht die Reise weiter.';
}
// Die Hütte steht auf einem Feld, das schon immer ein Baum versperrt. Wege und alte Spielstände bleiben so gültig.
const hut=[8,3],hutVisible=()=>area==='village'&&!review&&passed('village','say')&&!speaking();
const isHut=(x,y)=>hutVisible()&&x===hut[0]&&y===hut[1];
const atHut=()=>hutVisible()&&s.x===hut[0]&&s.y===hut[1]+1;
const exploring=()=>area==='village'&&!review&&exploration!=='complete';
const practicing=()=>inQuest()&&stage==='practice';
const inQuest=()=>!!story[area];
let review=null,visibleRoute=-1;
const workspace=()=>review?.state??profile[area];
const current=()=>story[area]?.[workspace().task];
const passed=(place,id)=>profile[place].completed.includes(id)||skipped.includes(place+'.'+id);
const available=()=>inQuest()?unlocked(area,workspace().task):null;
const locations={village:'Bambusdorf',trail:'Bambuspfad',gate:'Waldtor',workshop:'Eigene Welt'};
const nextPlace=()=>area==='trail'?($('destination').value==='gate'?'gate':'village'):'trail';
function showRoutes(task){
  const paths=task&&profile[area].routes[task[0]];
  const list=$('route-list');list.replaceChildren();list.hidden=!paths?.length;
  if(!paths)return;
  paths.forEach((path,index)=>{
    const button=btn('Weg '+(index+1),()=>{
      visibleRoute=visibleRoute===index?-1:index;
      for(const [i,b] of Array.from(list.children).entries())b.setAttribute('aria-pressed',String(i===visibleRoute));
      paintWorld();
    },list);
    button.title=(path.length-1)+' Schritte';
    button.setAttribute('aria-label','Weg '+(index+1)+' · '+button.title);
    button.setAttribute('aria-pressed',String(index===visibleRoute));
  });
}
function drawRoute(view,px,x,y){
  if(visibleRoute<0||!current())return;
  const path=profile[area].routes[current()[0]]?.[visibleRoute];
  if(!path)return;
  ctx.save();
  ctx.setTransform(px,0,0,px,0,0);
  // Die Linie verläuft hinter Piko, auch wenn er mitten auf der Route steht.
  ctx.beginPath();ctx.rect(0,0,camera.width,camera.height);
  ctx.moveTo(view.left+(x+1)*view.tile,view.top+(y+.5)*view.tile);
  ctx.arc(view.left+(x+.5)*view.tile,view.top+(y+.5)*view.tile,view.tile*.5,0,Math.PI*2);
  ctx.clip('evenodd');
  ctx.lineJoin=ctx.lineCap='round';
  const width=Math.max(2,view.tile*.09);
  ctx.beginPath();
  path.forEach((cell,i)=>{
    const x=view.left+(cell%s.w+.5)*view.tile;
    const y=view.top+(Math.floor(cell/s.w)+.5)*view.tile;
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  });
  ctx.strokeStyle='#ffffffe6';ctx.lineWidth=width+3;ctx.stroke();
  ctx.strokeStyle=visibleRoute===0?'#006858':'#633894';ctx.lineWidth=width;ctx.stroke();
  ctx.restore();
}
let ringArea,ringSolved;
function updateQuestRing(task){
  const intro=area==='village'?1:0;
  const extra=intro?Object.keys(voice.legacy?pantryQuests:extraQuests):[],open=speaking()||pantryQuest();
  const quests=story[area],total=quests.length+intro+extra.length;
  const solved=(exploration==='open'||skipped.includes('intro')?0:intro)+quests.filter(([id])=>profile[area].completed.includes(id)).length+
    extra.filter(id=>mastered.includes(id)).length;
  const label=open?'Quest '+(quests.length+intro+extra.indexOf(open)+1)+'/'+total:task?'Quest '+(exploring()?1:workspace().task+1+intro)+'/'+total:solved<total?'Weiterreise':'Alle Quests gelöst';
  const progress=$('quest-progress'),arc=$('quest-arc');
  progress.setAttribute('aria-valuemax',total);
  progress.setAttribute('aria-valuenow',solved);
  progress.setAttribute('aria-valuetext',label+' · '+solved+' von '+total+' gelöst');
  $('quest-tip').textContent=label;
  if(ringArea!==area||ringSolved!==solved){
    arc.classList.toggle('filling',ringArea===area&&solved>ringSolved);
    arc.style.strokeDashoffset=String(100-100*solved/total);
    ringArea=area;ringSolved=solved;
  }
}
// Optional read–predict–explain cards. Only commands already unlocked get a card.
const commandCards={
  laufe:{
    title:'Ein Schritt nach vorn',
    meaning:'laufe ist der Name der Funktion. Mit den Klammern () rufst du sie auf. Sie sind leer, weil der Befehl keinen Wert braucht. Später kannst du eigene Funktionen schreiben.',
    example:'laufe()\nlaufe()',
    question:'Vor Piko ist der Weg frei. Wie viele Felder geht er?',
    choices:['Ein Feld','Zwei Felder','Bis zum nächsten Baum'],correct:1,
    why:'Jede Zeile ruft die Funktion einmal auf. Jeder Aufruf bewegt Piko ein Feld in Blickrichtung.',
    hints:['Die zweite Zeile wird ebenfalls ausgeführt.',null,'Ein Aufruf bedeutet nur einen Schritt, nicht den ganzen Weg.']
  },
  drehe_links:{
    title:'Drehen ist kein Schritt',
    meaning:'Piko dreht sich auf seinem Feld um eine Vierteldrehung nach links. Links gilt aus Pikos Sicht.',
    example:'drehe_links()\nlaufe()',
    question:'Piko blickt nach rechts →. Wo steht er danach, wenn der Weg frei ist?',
    choices:['Ein Feld darüber ↑','Ein Feld links ←','Auf demselben Feld'],correct:0,
    why:'Aus → wird ↑. Erst laufe() bewegt Piko auf das Feld darüber.',
    hints:[null,'Blicke selbst nach rechts und drehe dich von dort nach links.','Nach der Drehung folgt noch ein Befehl.']
  },
  aufnehmen:{
    title:'Auf welchem Feld liegt der Gegenstand?',
    meaning:'aufnehmen() prüft das Feld unter Piko. Ein vorhandener Gegenstand wandert in seinen Rucksack. Piko bleibt dabei stehen.',
    example:'aufnehmen()\nlaufe()',
    question:'Piko steht auf einem leeren Feld. Vor ihm liegt Bambus. Wo ist der Bambus danach?',
    choices:['Im Rucksack','Hinter Piko','Unter Piko'],correct:2,
    why:'Beim Aufnehmen war das Feld noch leer. Erst danach erreicht Piko den Bambus. Was ändern vertauschte Zeilen?',
    hints:['Auf welchem Feld steht Piko beim ersten Befehl?','Piko läuft nur ein Feld vor. Wo liegt der Bambus?',null]
  },
  schlafen:{
    title:'Ein Befehl braucht die passende Situation',
    meaning:'schlafen() funktioniert nur auf der Matte. Der Aufruf steht am Ende des Programms. Der Browser sichert lokal, eine Datei erhältst du über Speichern.',
    example:'schlafen()',
    question:'Piko steht direkt neben der Matte. Was passiert?',
    choices:['Er läuft zur Matte','Er bleibt wach'],correct:1,
    why:'Der Befehl prüft die Position, ändert sie aber nicht. Neben der Matte reicht nicht.',
    hints:['Welcher Befehl bewegt Piko? Er kommt im Beispiel nicht vor.',null]
  },
  print:{
    title:'Text oder Rechnung?',
    meaning:'print() gibt den Wert zwischen den Klammern aus. Anführungszeichen kennzeichnen Text.',
    example:'print("2 + 3")\nprint(2 + 3)',
    question:'Was steht in der ersten und in der zweiten Ausgabe?',
    choices:['5, dann 5','2 + 3, dann 5','5, dann 2 + 3'],correct:1,
    why:'Python gibt zuerst den Text unverändert aus. Erst in Zeile 2 rechnet es vor der Ausgabe.',
    hints:['Schau auf die Anführungszeichen in der ersten Zeile.',null,'In welcher Zeile steht der Ausdruck als Text?']
  },
  reisen:{
    title:'Den Ort wechseln',
    meaning:'Piko kann am rechten Ausgang weiterreisen. reisen() steht als letzter Befehl im Programm.',
    example:'reisen()',
    question:'Piko steht ein Feld vor dem Ausgang. Wechselt er den Ort?',
    choices:['Nein','Ja'],correct:0,
    why:'Die Reise startet erst auf dem Ausgangsfeld. Der Aufruf bewegt Piko nicht zum Ausgang.',
    hints:[null,'Prüfe, ob Piko schon auf dem Ausgangsfeld steht.']
  },
  for:{
    title:'Wie oft läuft der Block?',
    meaning:'range(2) liefert nacheinander 0 und 1. Für jeden Wert führt Python den eingerückten Block einmal aus. Der Doppelpunkt kündigt ihn an.',
    example:'for i in range(2):\n    laufe()\nlaufe()',
    question:'Der Weg ist frei. Wie viele Schritte macht Piko insgesamt?',
    choices:['Zwei','Vier','Drei'],correct:2,
    why:'Die eingerückte Zeile läuft zweimal. Die letzte Zeile steht ganz links und kommt einmal hinzu.',
    hints:['Was macht die letzte Zeile nach dem Ende der Schleife?','Welche Zeile gehört wegen ihrer Einrückung zur Schleife?',null]
  },
  while:{
    title:'Zuerst prüfen, dann handeln',
    meaning:'while prüft die Bedingung vor jedem Durchlauf. weg_frei() fragt, ob Piko einen Schritt gehen kann. Die Frage selbst bewegt ihn nicht.',
    example:'while weg_frei():\n    laufe()',
    question:'Direkt vor Piko steht ein Baum. Wie oft läuft der eingerückte Block?',
    choices:['Kein einziges Mal','Einmal','Immer weiter'],correct:0,
    why:'Die erste Prüfung liefert False. Der Block wird übersprungen. Was wäre bei einem freien Feld vor dem Baum?',
    hints:[null,'Die erste Prüfung findet vor dem ersten Schritt statt.','Die Schleife läuft nur, solange der Sensor True liefert.']
  }
};
let openCard=null;
function showCard(command){
  const card=commandCards[command];
  const help=$('walk-help');
  help.hidden=!card;
  openCard=card?command:null;
  if(!card)return;
  help.setAttribute('aria-label',card.title);
  $('command-title').textContent=card.title;
  $('command-meaning').textContent=card.meaning;
  $('command-example').textContent=card.example;
  $('command-question').textContent=card.question;
  PythonLab.show($('command-basics'),command);
  const choices=$('command-choices'),result=$('command-result');
  choices.replaceChildren();result.textContent='';
  card.choices.forEach((label,i)=>{
    const option=btn(label,()=>{
      const correct=i===card.correct;
      for(const b of choices.children)b.setAttribute('aria-pressed',String(b===option));
      option.classList.toggle('retry',!correct);
      result.textContent=correct?'Richtig! '+card.why:card.hints[i]+' Versuch es noch einmal.';
    },choices);
    option.setAttribute('aria-pressed','false');
  });
}
const loopChallenges={
  count:{
    example:'for i in range(2):\n    laufe()\n    laufe()\nlaufe()',
    prompt:'Angenommen, der Weg ist lang genug. Wie oft wird laufe() aufgerufen?',
    fields:[['Aufrufe',5,'Zähle die beiden eingerückten Aufrufe pro Durchlauf. Welche Zeile läuft erst nach der Schleife?']],
    conclusion:'Zwei Aufrufe pro Durchlauf, zwei Durchläufe und ein Aufruf danach: 2 × 2 + 1 = 5.'
  },
  until:{
    example:'while weg_frei():\n    laufe()',
    prompt:'Wie viele Aufrufe von laufe() erwartest du je nach Startposition?',
    fields:[4,7,0].map(n=>[n+' freie Felder',n,n===0?
      'Wenn der Weg schon zu Beginn gesperrt ist: Wird der Block überhaupt betreten?':
      'Nach jedem Schritt prüft while erneut. Überlege, wann das erste False kommt.']),
    conclusion:'Bei 4 oder 7 freien Feldern läuft Piko entsprechend oft. Bei 0 liefert die erste Prüfung schon False: Der Block läuft gar nicht.'
  }
};
let loopKey=null;
function showLoopChallenge(key){
  if(key===loopKey)return;
  loopKey=key;
  const task=loopChallenges[key],host=$('loop-questions'),feedback=$('loop-answer');
  host.replaceChildren();feedback.hidden=true;feedback.textContent='';
  if(!task)return;
  $('loop-example').textContent=task.example;
  $('loop-hint').textContent=task.prompt;
  const fields=task.fields.map(([label])=>{
    const row=document.createElement('label'),input=document.createElement('input');
    input.type='number';input.min=0;input.max=99;input.step=1;input.required=true;
    row.append(label,input);host.append(row);
    return input;
  });
  $('loop-prediction').onsubmit=e=>{
    e.preventDefault();
    const wrong=fields.findIndex((input,i)=>input.valueAsNumber!==task.fields[i][1]);
    feedback.hidden=false;
    feedback.textContent=wrong<0?'Richtig! '+task.conclusion+' Teste jetzt deinen eigenen Code oder Plan.':
      'Schau noch einmal auf „'+task.fields[wrong][0]+'“: '+task.fields[wrong][2];
  };
}
// Wer am Bambuspfad fertig ist und das Waldtor noch nicht kennt, soll nicht versehentlich zurück ins Dorf reisen.
const touch=!!window.matchMedia?.('(pointer:coarse)').matches;
let aimed=false;
function aimForward(task){
  const arrived=area==='trail'&&!task;
  // Ein pausierter Lauf behält sein gewähltes Ziel.
  const travelling=program&&pc<program.length;
  if(arrived&&!aimed&&!travelling&&!profile.gate.task&&!profile.gate.completed.length)$('destination').value='gate';
  aimed=arrived;
}
$('app-menu').addEventListener('beforetoggle',e=>{if(e.newState==='open')positionMenu();});
function positionMenu(){
  const rect=$('menu-button').getBoundingClientRect(),style=$('app-menu').style;
  style.setProperty('--menu-top',Math.max(8,rect.bottom+6)+'px');
  style.setProperty('--menu-right',Math.max(0,document.documentElement.clientWidth-rect.right)+'px');
}
for(const event of ['resize','scroll'])window.addEventListener(event,()=>{
  if($('app-menu').matches(':popover-open'))positionMenu();
});
$('app-menu').onclick=e=>{if(e.target.closest('button'))$('app-menu').hidePopover?.();};
// Keine Vorabverbindung und keine Spiel- oder Profildaten im Formularaufruf.
function setupFeedback(){
  const url=window.RedPandaConfig?.feedbackUrl?.trim();
  if(!url)return ()=>{};
  try{
    const target=new URL(url);
    if(target.protocol!=='https:'||target.username||target.password)return ()=>{};
  }catch{return ()=>{};}
  const menu=$('feedback-menu'),end=$('feedback-end');
  for(const host of [menu,end]){
    const button=document.createElement('button'),hint=document.createElement('small');
    hint.id=host.id+'-hint';
    hint.textContent='Freiwillig und anonym. Dafür brauchst du Internet.';
    button.type='button';
    button.textContent=host===menu?'Feedback':'Rückmeldung geben';
    if(host===menu)hint.setAttribute('role','tooltip');
    button.setAttribute('aria-describedby',hint.id);
    button.onclick=()=>{
      if(navigator.onLine!==false)window.open(url,'_blank','noopener,noreferrer');
    };
    const sync=()=>{
      button.disabled=navigator.onLine===false;
      if(host===menu)hint.textContent='Freiwillig und anonym. Dafür brauchst du Internet.'+(button.disabled?' Du bist offline.':'');
      else button.title=button.disabled?'Du bist offline.':'Formular in einem neuen Tab öffnen';
    };
    window.addEventListener('online',sync);
    window.addEventListener('offline',sync);
    sync();
    host.append(button,hint);
  }
  menu.hidden=false;
  return visible=>{end.hidden=!visible;};
}
const feedbackAtEnd=setupFeedback();
function refreshQuest(){
  $('desk').classList.toggle('exploring',exploring());
  if(area==='village'&&!review&&!current()&&!voice.active&&!voice.legacy)voice.active=missingVoice()||null;
  const voiceId=speaking();
  voiceUI.show(voiceId,voice);
  $('voice-catch').hidden=!(area==='village'&&!review&&!current()&&!voiceId&&voice.legacy&&missingVoice());
  const q=inQuest(),done=stage==='done',task=current();
  feedbackAtEnd(q&&!task&&!review&&!practicing()&&(area==='trail'||area==='gate'));
  if(!q)$('slots').hidden=true;
  for(const id of ['course','challenge','return-world','tools','advanced','loop','branch','while','bag'])$(id).hidden=q;
  for(const id of ['quest','resize','world-reset','run-plan','step-plan','backpack','location'])$(id).hidden=!q;
  const gate=area==='gate';
  showForest();
  $('pantry-open').hidden=!q||!passed('village','say')||!!voiceId;
  $('writing-open').hidden=$('pantry-open').hidden||!writingAPI.ids.some(writingUnlocked);
  const required=!!pantryQuest()||!!travelBlock();
  $('pantry-open-label').textContent=required?'Vorratskammer öffnen':'Vorratskammer';
  $('run').classList.toggle('primary',!required||practicing());
  const host=$(required?'mission-tools':'more');
  if($('pantry-open').parentElement!==host)host.append($('pantry-open'));
  $('more').hidden=['harvest','forest','writing',...(required?[]:['pantry'])].every(name=>$(name+'-open').hidden);
  $('turn-lab').hidden=!gate||!passed('gate','until');
  $('turn-panel').hidden=$('turn-lab').hidden||!$('turn-lab').open;
  $('chapter').textContent=gate?'Kapitel 2':'Kapitel 1';
  $('place').textContent=locations[area];
  aimForward(task);
  $('destination').hidden=area!=='trail'||!!task;
  $('destination').disabled=!!(stage==='plan'&&program&&pc<program.length);
  $('loop').hidden=q&&!gate;
  $('while').hidden=q&&!(gate&&workspace().task>=1);
  $('loop').textContent=gate?'+ Wiederhole':'+ for';
  $('while').textContent=gate?'+ Solange':'+ while';
  $('loop-help').hidden=!gate||!task||done;
  showLoopChallenge(gate&&task?task[0]:null);
  $('gate-tests').hidden=!gate||!task||!$('gate-tests').textContent;

  $('options').disabled=q;board.parentElement.classList.toggle('forest',q);
  $('world-reset').classList.toggle('practice',practicing());
  const solved=task&&profile[area].completed.includes(task[0]);
  $('quest-retry').hidden=!solved;
  $('quest-retry').textContent=review?'↩ Zurück zum Abenteuer':'Weiter →';
  showRoutes(task);
  $('another-route').hidden=!(done&&task&&profile[area].routes[task[0]]?.length===1);
  $('check-plan').disabled=exploring()||practicing();
  $('check-plan').textContent=q?'Plan prüfen':'Plan simulieren';
  $('plan-note').textContent=gate?'Wähle den Schleifenkopf, um Schritte einzufügen.':'Wähle einen Block zum Bearbeiten. Der Plan bleibt unabhängig vom Code.';
  $('step').disabled=$('step-plan').disabled=$('run-plan').disabled=$('run').disabled=exploring()||q&&(done||practicing());
  $('touchpad').hidden=q&&stage!=='meet'&&!practicing();
  const blocked=travelBlock();
  const commands=(available()||CMDS).filter(c=>c!=='reisen'||!blocked),selected=$('actions').value;
  $('actions').replaceChildren(...commands.filter(c=>!['for','while'].includes(c)).map(c=>new Option(q?descriptions[c]:c+'()',c)));
  if(commands.includes(selected))$('actions').value=selected;
  const commandList=$('commands');
  commandList.replaceChildren();
  if(openCard&&!commands.includes(openCard))showCard(null);
  commands.forEach((c,i)=>{
    if(i)commandList.append(' · ');
    const label=c==='for'?'for i in range(…):':c==='while'?'while weg_frei():':c==='print'?'print("Hallo!")':c+'()';
    if(Object.hasOwn(commandCards,c)){
      const button=btn(label,()=>{
        showCard(openCard===c?null:c);
        for(const b of commandList.children)b.setAttribute('aria-expanded',String(b===button&&openCard===c));
      },commandList,c==='laufe'?'walk-info':'info-'+c);
      button.setAttribute('aria-controls','walk-help');
      button.setAttribute('aria-expanded',String(openCard===c));
    }else commandList.append(label);
  });
  $('pantry-open').classList.remove('primary');
  showSkip();
  if(!q)return;
  updateQuestRing(task);
  if(voiceId){
    const solved=mastered.includes(voiceId);
    $('speech').hidden=true;$('touchpad').hidden=true;
    $('quest-title').textContent=extraQuests[voiceId];
    $('quest-text').textContent=voiceAPI.tasks[voiceId].text;
    $('task-number').textContent=solved?'✓ Geschafft':'Selbst schreiben';
    $('quest-retry').hidden=!solved;$('dev-skip').hidden=!devMode||solved;
    $('voice-leave').hidden=!voice.legacy;
    return;
  }
  if(exploring()){
    const rested=exploration==='rested';
    $('task-number').textContent=rested?'✓ Geschafft':'';
    const bamboo=s.b.bambus>0;
    $('quest-title').textContent=rested||bamboo?'Zeit für eine Pause':firstStep?'Bambus sammeln':'Erste Schritte';
    $('quest-text').textContent=nap?'Piko schläft und tankt Energie.':rested?'Jetzt kannst du Piko mit Code steuern.':
      bamboo?'Lauf zur goldenen Matte. '+(touch?'Tippe dort auf E':'Drücke dort E oder Enter')+', damit Piko schläft.':
      firstStep?'Lauf zum Bambus und sammle ihn mit '+(touch?'der Taste E unter der Karte':'E oder Enter')+' ein.':
      'Lass Piko mit '+(touch?'den Pfeilen unter der Karte':'W, A, S, D oder den Pfeiltasten')+' laufen.';
    $('quest-retry').hidden=!rested||!!nap;
    return;
  }
  $('task-number').textContent=practicing()?'Ausprobieren':done?'✓ Geschafft':review?'Wiederholung':task?'':'Weiterreise';
  $('quest-title').textContent=task?.[1]||'Reise zum '+locations[nextPlace()];
  $('quest-text').textContent=practicing()?'Klicke auf „Aufgabe zurücksetzen“. Dann kannst du die Aufgabe mit Code oder Plan lösen.':done&&gate&&task?.[0]==='until'?'Das Waldtor leuchtet. Alle drei Wege geschafft!':done?'Gut gemacht'+(student.first?', '+student.first:'')+'!':task?.[2]||'Lauf auf dem Weg bis zum rechten Rand. Dann geht es mit reisen() weiter.';
  $('writing-open').classList.remove('primary');
  if(gate&&!task&&!practicing()){
    $('task-number').textContent='Alle Quests geschafft';
    $('quest-title').textContent='Piko ist am Ziel!';
    $('quest-text').textContent='Mehr üben: Schreibwerkstatt oder eigene Funktionen. Zurück mit reisen() am rechten Rand.';

  }
  if(blocked&&!practicing()){$('quest-text').textContent=blocked;$('pantry-open').classList.add('primary');}
  showPantryQuest();
}
$('voice-catch').onclick=()=>{voice.active=missingVoice();refreshQuest();$('voice-code').focus();};
$('voice-leave').onclick=()=>{voice.active=null;refreshQuest();checkpoint();};
$('destination').onchange=refreshQuest;
function showPantryQuest(){
  const quest=pantryQuest();
  if(!quest||practicing())return;
  $('pantry-open').classList.add('primary');
  $('task-number').textContent='Quest in der Vorratskammer';
  $('quest-title').textContent=pantryQuests[quest];
  $('quest-text').textContent=quest==='stock'?'Die Eingabe bestimmt, wie viele Bündel Piko abgibt. Berechne den Rest in der Vorratskammer.':
    'Die Eingabe ist die Bestellung. Entscheide mit if und else, ob der Vorrat reicht.';
}
// Entwicklermodus: zum Ansehen und Vorführen, ohne XP.
function showSkip(){
  const task=current(),done=task&&profile[area]?.completed.includes(task[0]);
  $('dev-skip').hidden=!devMode||!inQuest()||!!review||!!done||!!nap||(exploring()&&exploration==='rested');
  $('dev-skip').textContent=exploring()||task||speaking()||pantryQuest()?'⏭ Quest überspringen':'⏭ Direkt weiterreisen';
}
$('dev-mode').onchange=()=>{
  devMode=$('dev-mode').checked;
  document.body.classList.toggle('dev',devMode);
  refreshQuest();
};
$('dev-skip').onclick=()=>{
  if($('dev-skip').hidden)return;
  const quest=pantryQuest();
  if(exploring()){skipped.push('intro');exploration='complete';energy=100;retryQuest();showEnergy(energy);}
  else if(current()){
    skipped.push(area+'.'+current()[0]);
    visibleRoute=-1;workspace().task++;retryQuest();
  }else if(speaking()){skipped.push(voice.active);voice.active=null;refreshQuest();}
  else if(quest){skipped.push(quest);refreshQuest();}
  else{
    if(area==='trail'&&nextPlace()==='gate'&&missingPantry())skipped.push(...Object.keys(pantryQuests).filter(id=>!mastered.includes(id)&&!skipped.includes(id)));
    switchArea(nextPlace());
  }
  say('');checkpoint();
};
// Die Testwege benutzen nur die bereits berechneten Schritte, nie die aktive Spielwelt.
function showGateReplay(cases,isPlan){
  const route=$('gate-route'),track=$('gate-track');
  for(const entry of cases)route.add(new Option(entry.distance+' freie Felder · '+(entry.ok?'passt':'prüfen')));
  route.selectedIndex=cases.at(-1).ok?0:cases.length-1;
  let frame=0,counts=[],checks=[];
  function draw(){
    const {steps,distance}=cases[route.selectedIndex];
    const step=steps[frame-1],calls=counts[frame],left=Math.max(0,distance-calls);
    const blocked=step?.c==='laufe'&&calls>distance;
    track.replaceChildren();
    for(let i=distance;i>=0;i--){
      const tile=document.createElement('i');
      if(i===left)tile.className=blocked?'here blocked':'here';
      track.append(tile);
    }
    $('gate-position').textContent=(left===0?'Am Tor':left===1?'Noch 1 Feld':'Noch '+left+' Felder')+' · '+calls+' × laufe()';
    const event=step?.c==='laufe'?(blocked?'laufe() → Das Tor blockiert den Schritt.':'laufe() → ein Feld vor.'):step?.msg;
    if(step){
      showQuestHint($('gate-event'),{
        where:(isPlan?'Baustein ':'Zeile ')+step.line,line:step.line,isPlan,text:event
      },frame+'/'+steps.length+' · ');
    }else $('gate-event').textContent='Start · Das Tor liegt am rechten Rand.';
    $('gate-condition').hidden=step?.c!=='laufe'||!checks[frame];
    $('gate-first').disabled=$('gate-back').disabled=frame===0;
    $('gate-forward').disabled=frame===steps.length;
  }
  function select(){
    const {steps,distance}=cases[route.selectedIndex];
    counts=[0];
    checks=[0];
    for(const step of steps){
      counts.push(counts.at(-1)+Number(step.c==='laufe'));
      checks.push(step.kind==='while'?checks.length:checks.at(-1));
    }
    // Beim ersten Schritt gegen das Tor anhalten. Ansonsten am Start beginnen.
    frame=Math.max(0,counts.findIndex(n=>n>distance));
    draw();
  }
  route.onchange=select;
  $('gate-first').onclick=()=>{frame=0;draw();};
  $('gate-back').onclick=()=>{frame--;draw();};
  $('gate-forward').onclick=()=>{frame++;draw();};
  $('gate-condition').onclick=()=>{
    frame=checks[frame];
    draw();
    $('gate-event').querySelector('.hint-jump').focus();
  };
  select();
  $('gate-replay').hidden=false;
}
function clearCases(){
  window.PikoEffects?.gate();
  $('gate-replay').hidden=true;$('gate-replay').open=false;
  $('gate-route').replaceChildren();$('gate-route').onchange=null;
  for(const id of ['gate-first','gate-back','gate-forward','gate-condition'])$(id).onclick=null;
  $('gate-event').replaceChildren();
  $('gate-tests').replaceChildren();$('gate-tests').textContent='';$('gate-tests').hidden=true;
  $('gate-observation').hidden=true;$('gate-observation').textContent='';
}
function gateResult(source,isPlan=fromPlan){
  const result=checkGate(workspace().task,source);
  const out=$('gate-tests');clearCases();
  for(const entry of result.cases){
    const badge=document.createElement('span');
    badge.textContent=(entry.ok?'✓ ':'× ')+entry.distance+' Schritte';
    if(!entry.ok)badge.className='failed';
    out.append(badge);
  }
  out.hidden=!result.cases.length;
  if(result.cases.length){
    const last=result.cases.at(-1);
    const observation=$('gate-observation');
    const counts=result.cases.map(({distance,attempts})=>distance+' freie Felder → '+attempts+' × laufe()');
    observation.textContent='Gezählte Aufrufe: '+counts.join(' · ')+'.'+
      (!last.attempts&&!result.error?' Bei 0 freien Feldern war die Bedingung sofort falsch.':'');
    observation.hidden=false;
    if(workspace().task===1)window.PikoEffects?.gate(result.cases);
    showGateReplay(result.cases,isPlan);
  }
  return result.error;
}
function switchArea(next){
  if(area===next)return;
  // Ein Moduswechsel pausiert den Timer. Beide Programme bleiben fortsetzbar.
  pause();
  captureArea();restoreArea(next);
}
function captureArea(){
  Object.assign(workspace(),{stage,s,code:$('code').value,plan,start,program,pc,active,fromPlan,
    trace:$('trace').textContent,output:$('output').textContent,scroll:$('code').scrollTop});
}
function restoreArea(next){
  stopWalk();
  hintSelection=null;
  area=next;
  visibleRoute=-1;
  clearCases();$('loop-help').open=false;showLoopChallenge(null);
  const saved=workspace();stage=saved.stage||'meet';
  ({s,plan,start=null,program=null,pc=0,active=0,fromPlan=false}=saved);
  $('code').value=saved.code;
  for(const id of ['trace','preview'])$(id).classList.remove('error');
  $('trace').textContent=saved.trace??'Bereit';
  $('output').textContent=saved.output??'';
  $('console').hidden=!saved.output;
  mode='spielen';for(const b of $('tools').children){const sel=b.id==='mode-spielen';b.classList.toggle('active',sel);b.setAttribute('aria-pressed',String(sel));}
  if(area==='gate'&&stage==='done'&&current()&&program)gateResult(fromPlan?planSource(plan).join('\n'):saved.code);
  diagram(true);refreshQuest();render();
  $('code').scrollTop=saved.scroll??0;
  numbers();
  say(program&&pc<program.length?(fromPlan?'Plan pausiert · Weiter im Struktogramm mit Einzelschritt oder „Plan starten“.':'Pausiert · Weiter mit Zeile '+program[pc].line+' über Start oder Einzelschritt.'):
    '');
  // Nur die Rückmeldung rekonstruieren, nie erneut belohnen oder reisen.
  if(inQuest()&&stage==='plan'&&program&&pc===program.length)showAttemptIssue();
}
function rememberDraft(){
  const place=profile[area];
  place.drafts??={};
  place.drafts[current()[0]]={code:$('code').value,plan:clone(plan)};
}
function revisit(id,index){
  if(review||index>=profile[id].task||!closeProfile())return;
  pause();captureArea();
  const draft=profile[id].drafts?.[story[id][index][0]];
  review={home:area,state:{...newPlace(id),task:index,...clone(draft||{})}};
  hideBubble();restoreArea(id);
  board.focus({preventScroll:true});
}
function resumeStory(){
  pause();rememberDraft();
  const home=review.home;
  review=null;hideBubble();restoreArea(home);
  board.focus({preventScroll:true});
}
function retryQuest(){
  if(!inQuest())return;
  if($('reply').textContent==='×')fadeBubble();
  clearCases();$('loop-help').open=false;showLoopChallenge(null);
  if(exploring())firstStep=false;
  stage='meet';s=originFor(area);
  disarm();refreshQuest();render();board.focus({preventScroll:true});say('Aufgabe zurückgesetzt.');
}
function reached(w,steps){
  return current()?current()[4](w,steps):atExit(w)&&steps.at(-1)?.c==='reisen';
}
function showAttemptIssue(){
  const out=$(fromPlan?'preview':'trace');
  if(area==='gate'&&current()){
    const issue=gateResult(fromPlan?planSource(plan).join('\n'):$('code').value);
    if(issue){out.classList.add('error');out.textContent=issue;out.scrollTop=0;return true;}
  }else if(!reached(s,program)){
    out.classList.add('error');out.scrollTop=0;
    const hint=questHint(current()?.[0],s,program,area,fromPlan);
    const prefix=!fromPlan&&!hint.where&&active?'Zeile '+active+' · ':'';
    showQuestHint(out,hint,prefix+'Noch nicht am Ziel. ');
    return true;
  }
  return false;
}
function finishQuest(){
  if(!inQuest()||stage!=='plan'||!start||!isQuestStart(start,area))return;
  if(showAttemptIssue())return;
  if(!current()){
    const blocked=travelBlock();
    if(blocked){$(fromPlan?'preview':'trace').textContent=blocked;return;}
    if($('reply').textContent==='×')hideBubble();
    switchArea(nextPlace());say('Willkommen '+({village:'im ',trail:'am ',gate:'am '})[area]+locations[area]+'!');return;
  }
  const id=current()[0];
  let extra=false;
  if(routeTargets[id]){
    const path=solutionRoute(area,id,program);
    const paths=profile[area].routes[id]??=[];
    if(path&&paths.length<2&&!paths.some(p=>p.join()===path.join())){
      paths.push(path);extra=paths.length===2;
    }
  }
  stage='done';
  if(extra){
    updateStudent();
    const message='Zweiter Weg gefunden! +'+routeBonus+' XP';
    $('trace').textContent+=' · '+message;notifyPlayer(message);
  }else $('trace').textContent+=' · Geschafft!'+reward(id);
  // Der Startknopf wird gleich gesperrt und verlöre den Fokus. Mit der Tastatur geht es sonst nicht direkt weiter.
  const started=['run','step','run-plan','step-plan'].includes(document.activeElement?.id);
  refreshQuest();if(area==='gate')paintWorld();
  if(started)$('quest-retry').focus({preventScroll:true});
}
const say=t=>{$('status').classList.remove('error');$('status').textContent=t;};
function showQuestHint(out,hint,prefix=''){
  out.textContent=prefix;
  if(hint.where){
    const jump=btn(hint.where,()=>{
      if(hint.isPlan){
        const row=planRows[hint.line-1];
        row.tabIndex=0;
        row.focus({preventScroll:true});
        row.scrollIntoView({block:'center',inline:'nearest'});
      }else{
        const field=$('code'),lines=field.value.split('\n');
        const offset=lines.slice(0,hint.line-1).reduce((n,line)=>n+line.length+1,0);
        field.focus({preventScroll:true});
        field.setSelectionRange(offset,offset+lines[hint.line-1].length);
        hintSelection={line:hint.line,start:field.selectionStart,end:field.selectionEnd};
        field.scrollTop=Math.max(0,(hint.line-2)*parseFloat(getComputedStyle(field).lineHeight));
        numbers();
        field.scrollIntoView({block:'center',inline:'nearest'});
      }
    },out);
    jump.className='hint-jump';
    jump.setAttribute('aria-label',hint.where+' anzeigen');
    out.append(': ');
  }
  out.append(hint.text);
}
const palette=[['spielen','Spielen'],['panda','Piko setzen'],['baum','Baum'],['bambus','Bambus'],['frucht','Frucht'],['ball','Ball'],['zweig','Zweig'],['rad','Radierer']];
function ellipse(x,y,a,b,color,angle=0){ctx.beginPath();ctx.ellipse(x,y,a,b,angle,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
const sprites={};
for(const name of ['baum','tanne','bambus','frucht','matte','weg','ende','gabel','wiese','vorratskammer','waldtor-zu','waldtor-offen']){
  const img=sprites[name]=new Image();
  img.onload=paintWorld;img.src='ressources/graphics/spiel/'+(['bambus','frucht','matte'].includes(name)?'objekte':'welt')+'/'+name+'.png';
}
// Zusammenhängende 6 × 6 Felder, danach versetzt wiederholen.
// Die Ausschnitte bleiben an Weltkoordinaten gebunden, auch beim Zoomen.
function meadowTile(x,y,step){
  const grass=sprites.wiese,odd=(x+y)%2;
  if(grass.naturalWidth){
    const size=grass.naturalWidth/6;
    const col=(x+Math.floor(y/6)*3)%6,row=(y+Math.floor(x/6)*2)%6;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(grass,col*size,row*size,size,size,0,0,28,28);
    ctx.fillStyle=odd?'#80ad9c70':'#c0d7b179';
  }else ctx.fillStyle=odd?'#aab77b':'#b0be84';
  ctx.fillRect(0,0,28,28);
  const line=28*clamp(step/48,1,2)/step;
  ctx.fillStyle='#254b323e';
  ctx.fillRect(0,0,28,line);ctx.fillRect(0,line,line,28-line);
}
function tileImage(name,angle=0){
  const img=sprites[name];
  if(!img?.naturalWidth)return false;
  ctx.save();ctx.translate(14,14);ctx.rotate(angle);ctx.drawImage(img,-14,-14,28,28);ctx.restore();return true;
}
function objectVariant(t,x,y){
  return t==='baum'&&(x*7+y*3)%5<2?'tanne':t;
}
function art(t,x,y){
  if(tileImage(objectVariant(t,x,y)))return;
  if(t==='yuna'){
    ellipse(14,24,11,3,'#35423655');ellipse(14,17,8,7,'#866ca0');ellipse(8,8,4,4,'#634473');ellipse(20,8,4,4,'#634473');ellipse(14,13,9,7,'#c2a8d2');ellipse(11,13,1.3,1.7,'#34283d');ellipse(17,13,1.3,1.7,'#34283d');ellipse(14,18,4,2,'#efe0b3');ellipse(22,4,3.8,3.8,'#fbdf8b');ellipse(22,4,1,1,'#5e422c');
  }else if(t==='baum'){
    ellipse(17,23,11,4,'#38543d88');ctx.fillStyle='#774934';ctx.fillRect(12,13,5,12);ellipse(13,11,11,9,'#285641');ellipse(9,9,7,6,'#4e8054');ellipse(18,8,7,6,'#447448');ellipse(13,5,5,2,'#83a96b');
  }else if(t==='bambus'||t==='zweig'){
    ctx.strokeStyle=t==='zweig'?'#906946':'#4c7337';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(6,23);ctx.quadraticCurveTo(13,14,21,5);ctx.stroke();if(t==='bambus')for(let i=0;i<3;i++){ellipse(10+i*4,12-i*3,5,2,'#346b45',.65);ellipse(14+i*4,15-i*3,5,2,'#639849',-.55);}
  }else if(t==='frucht'){
    ellipse(14,17,7,6,'#ab4b39');ellipse(12,15,4,4,'#e47a4f');ellipse(17,9,4,2,'#577e48',-.45);ellipse(10,14,1.3,1.2,'#ffb37a');
  }else if(t==='ball'){
    ellipse(15,23,9,3,'#38543d88');ellipse(14,14,9,9,'#c28745');ellipse(13,13,8,8,'#ecae53');ctx.strokeStyle='#fbdb9c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(14,13,6,.2,2.4);ctx.stroke();
  }
}
// Reihenfolge wie DIR: Norden, Osten, Süden, Westen.
const pikoPoses=[$('piko-back'),$('piko-side'),$('piko-sprite'),$('piko-side')];
// Nur die Darstellung bewegt sich zwischen Feldern. Die Spiellogik bleibt ganzzahlig.
const strideSheet=$('piko-walk'),reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
const scenery=document.createElement('canvas');
let walk=null,frameId=null,nap=null;
const sleepSprite=$('piko-sleep');
function showEnergy(value){
  $('energy').hidden=!inQuest();
  $('energy').title='Energie · '+value+' %';
  $('energy').setAttribute('aria-valuenow',value);
  $('energy-arc').style.strokeDashoffset=String(100-value);
}
function beginNap(manualSleep){
  stopWalk();
  const from=energy;
  energy=100;
  if(manualSleep&&exploring()&&s.b.bambus>0)exploration='rested';
  if($('reply').textContent==='×')fadeBubble();
  if(!window.requestAnimationFrame)return;
  nap={from,manualSleep,start:performance.now(),duration:2600};
  frameId=window.requestAnimationFrame(animateNap);
}
function animateNap(now){
  frameId=null;
  if(!nap)return;
  const progress=clamp((now-nap.start)/nap.duration,0,1);
  if(progress>=1){
    const manualSleep=nap.manualSleep;
    nap=null;
    if(manualSleep)say('');
    pikoEvent(exploring()&&exploration==='open'?'Jetzt bin ich fit! Holen wir den Bambus?':'Ich bin wieder voller Energie!');
    refreshQuest();render();return;
  }
  showEnergy(reducedMotion?.matches?energy:Math.round(nap.from+(energy-nap.from)*progress));
  if(!reducedMotion?.matches)redrawPiko();
  frameId=window.requestAnimationFrame(animateNap);
}
function stopWalk(){
  if(frameId!==null)window.cancelAnimationFrame(frameId);
  frameId=null;walk=null;nap=null;
}
function beginWalk(x,y,duration){
  stopWalk();
  if(inQuest()&&(x!==s.x||y!==s.y))energy=Math.max(0,energy-1);
  if((x===s.x&&y===s.y)||reducedMotion?.matches||!window.requestAnimationFrame)return;
  walk={x,y,start:performance.now(),duration};
  frameId=window.requestAnimationFrame(animateWalk);
}
function beginTurn(previous){
  stopWalk();
  if(reducedMotion?.matches||!window.requestAnimationFrame)return;
  walk={x:s.x,y:s.y,turn:true,previous,start:performance.now(),duration:230};
  frameId=window.requestAnimationFrame(animateWalk);
}
function animateWalk(){
  frameId=null;
  if(!walk)return;
  const elapsed=performance.now()-walk.start;
  const continuing=!walk.turn&&timer!==null&&program?.[pc]?.c==='laufe'&&sensors.weg_frei(s);
  if(reducedMotion?.matches||elapsed>=walk.duration&&(!continuing||elapsed>walk.duration+60)){
    walk=null;
  }else frameId=window.requestAnimationFrame(animateWalk);
  redrawPiko();
}
function redrawPiko(){
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,board.width,board.height);
  ctx.drawImage(scenery,0,0);
  drawPiko(project(),window.devicePixelRatio||1);
}
function drawPiko(view,px){
  const t=walk?clamp((performance.now()-walk.start)/walk.duration,0,1):1;
  const progress=t-Math.sin(t*2*Math.PI)*.035;
  const x=walk?walk.x+(s.x-walk.x)*progress:s.x;
  const y=walk?walk.y+(s.y-walk.y)*progress:s.y;
  drawRoute(view,px,x,y);
  const unit=view.tile*px/28;
  ctx.save();
  ctx.setTransform(unit,0,0,unit,(view.left+x*view.tile)*px,(view.top+y*view.tile)*px);
  panda(t);
  ctx.restore();
}
function panda(t){
  const pikoSprite=pikoPoses[s.d];
  if((nap||s.asleep)&&sleepSprite.naturalWidth){
    const t=nap&&!reducedMotion?.matches?(performance.now()-nap.start)/1000:0;
    const breath=.55*(1-Math.cos(t*Math.PI*2/1.3));
    ellipse(14,24,11.4,2.1,'#48251345');
    ctx.drawImage(sleepSprite,2,3.8-breath,24,22+breath);
    ctx.save();
    ctx.textAlign='center';ctx.lineJoin='round';
    for(let i=0;i<2;i++){
      const phase=t?(t/1.55+i*.5)%1:.25+i*.48;
      ctx.globalAlpha=Math.sin(phase*Math.PI);
      ctx.font='bold '+(4.5+3*phase)+'px sans-serif';
      ctx.strokeStyle='#fff';ctx.fillStyle='#15394c';ctx.lineWidth=1.3;
      const x=19+6*phase,y=10-11*phase;
      ctx.strokeText('z',x,y);ctx.fillText('z',x,y);
    }
    ctx.restore();return;
  }
  if(pikoSprite.naturalWidth){
    const lift=walk?.turn?Math.sin(Math.PI*t):walk?Math.sin(2*Math.PI*t)**2:0;
    ellipse(14,24.8,11.6-lift,2.4-.5*lift,'#29392355');
    ctx.save();
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    if(walk?.turn){
      // Drehung um die Pfoten: kurz abfedern, dann in der neuen Pose landen.
      const direction=t<.48?walk.previous:s.d;
      ctx.translate(14,25-2.1*lift);
      ctx.rotate(-.12*Math.sin(2*Math.PI*t));
      ctx.scale((direction===3?-1:1)*(1-.32*lift*lift),1+.05*lift);
      ctx.drawImage(pikoPoses[direction],-13.2,-24.4,26.4,26.4);
    }else{
      if(s.d===3){ctx.translate(28,0);ctx.scale(-1,1);}
      if(walk&&strideSheet.naturalWidth){
      // 2 Phasen je Richtung, Zeilen: Seite, Vorderansicht, Rückansicht.
      const col=t<.5?0:1,row=[2,0,1,0][s.d];
      const size=[26,28,26][row];
      const bottom=[452,462,488][row];
      ctx.drawImage(strideSheet,col*512,row*512,512,512,
        (28-size)/2,26-bottom/512*size-1.6*lift,size,size);
      }else ctx.drawImage(pikoSprite,0.8,0.6,26.4,26.4);
    }
    ctx.restore();
  }else{
    drawSimplePanda();
  }
  if(s.asleep){
    ctx.font='bold 9px sans-serif';ctx.strokeStyle='#fff';ctx.lineWidth=1.5;
    ctx.strokeText('Zz',15,8);ctx.fillStyle='#132742';ctx.fillText('Zz',15,8);
  }
}
function drawSimplePanda(){
  ellipse(14,24,12,3,'#263f3880');ellipse(5,18,4,7,'#b65534',-.65);ellipse(4,17,3.8,1.8,'#f3c397',-.65);
  ellipse(15,18,8,7,'#934532');ellipse(11,24,3,2,'#59352c');ellipse(19,24,3,2,'#59352c');
  ellipse(9,7,4.7,5,'#aa4e33');ellipse(20,7,4.7,5,'#aa4e33');ellipse(9,7,2.5,2.7,'#f6d8ad');ellipse(20,7,2.5,2.7,'#f6d8ad');ellipse(14.5,13,10,8,'#dc7949');ellipse(10.2,15,4.5,3.8,'#f7e5c4');ellipse(18.9,15,4.5,3.8,'#f7e5c4');
  const dx=DIR[s.d][0];ellipse(11+dx,13,1.3,1.5,'#302724');ellipse(18+dx,13,1.3,1.5,'#302724');ellipse(14.5+dx,16,1.9,1.2,'#473027');
}
function drawGate(){
  // Das Dach und die Lampen liegen über dem Zielfeld, damit Piko sie nicht verdeckt.
  const lit=profile.gate.completed.includes('until');
  const gate=sprites[lit?'waldtor-offen':'waldtor-zu'];
  if(gate.naturalWidth){
    ctx.drawImage(gate,0,-18,28,42);
    return;
  }
  ctx.save();
  for(const x of [1,24]){
    ctx.fillStyle='#452e1e';ctx.fillRect(x,-13,3,39);
    ctx.fillStyle='#a95d32';ctx.fillRect(x+.6,-11,1.3,36);
    ctx.fillStyle='#525656';ctx.fillRect(x-.65,22,4.3,5);
    ctx.fillStyle='#d5bc83';ctx.fillRect(x-.4,22,3.8,1);
  }
  ctx.fillStyle='#783722';ctx.fillRect(0,-15,28,4);
  ctx.fillStyle='#efac5c';ctx.fillRect(0,-14,28,1);
  ctx.fillStyle='#20453c';
  ctx.beginPath();ctx.moveTo(-2,-15);ctx.quadraticCurveTo(8,-17,13,-24);
  ctx.quadraticCurveTo(19,-17,28,-15);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#4b7764';ctx.lineWidth=1.1;
  for(let i=0;i<5;i++){
    ctx.beginPath();ctx.moveTo(9+i*2,-20);ctx.lineTo(3+i*5,-15);ctx.stroke();
  }
  ctx.fillStyle='#422719';ctx.fillRect(9,-14,10,6);
  ellipse(14,-11,2,2,lit?'#ffe280':'#c3a477');ellipse(14,-11,1,1,'#422719');
  if(lit){
    for(const x of [5,23]){
      ctx.save();ctx.shadowColor='#ffc432';ctx.shadowBlur=14;
      ellipse(x,-6,3.4,4.9,'#ff8026');ellipse(x,-6,2.1,4.3,'#ffea8b');
      ctx.restore();
      ctx.fillStyle='#833721';ctx.fillRect(x-2,-11,4,1);ctx.fillRect(x-2,-2,4,1);
      ctx.fillStyle='#ffcb53';ctx.fillRect(x-.5,-1,1,2);
    }
  }else{
    ctx.translate(14,15);ctx.rotate(-.43);
    ctx.fillStyle='#63391e';ctx.fillRect(-13,-2,26,4);ctx.fillStyle='#bd8654';ctx.fillRect(-13,-2,26,1);
  }
  ctx.restore();
}
function onPath(x,y){
  if(area==='gate')return y===4&&x>=6;
  return inQuest()&&((y===4&&x>=(area==='trail'?1:3))||(area==='village'&&x===6&&y>=2&&y<4));
}
function pathTile(x,y){
  if(area==='gate')return tileImage(x===6?'ende':'weg');
  if(y!==4)return tileImage(y===2?'ende':'weg',Math.PI/2);
  if(x===(area==='trail'?1:3))return tileImage('ende');
  return tileImage(x===6&&area==='village'?'gabel':'weg');
}
function standing(){
  if(nap||s.asleep)return 'Piko schläft auf der Matte.';
  const item=s.o[key(s.x,s.y)];
  if(item==='bambus')return 'Piko steht auf einem Feld mit Bambus.';
  if(item==='frucht')return 'Piko steht auf einem Feld mit einer Frucht.';
  if(item==='zweig')return 'Piko steht auf einem Feld mit einem Zweig.';
  if(area==='gate'&&atExit(s))return 'Piko steht am Waldtor.';
  if(inQuest()&&area!=='gate'&&onMat(s))return 'Piko steht auf der goldenen Matte.';
  return onPath(s.x,s.y)?'Piko steht auf dem Weg.':'Piko steht auf der Wiese.';
}
function render(){
  showEnergy(nap&&!reducedMotion?.matches?nap.from:energy);
  $('standing').textContent=standing();
  $('preview').textContent='';
  $('sense').replaceChildren();
  for(const [name,read] of Object.entries(sensors)){
    const chip=document.createElement('span'),yes=read(s);
    chip.className=yes?'yes':'';chip.textContent=name+'() · '+(yes?'True':'False');$('sense').append(chip);
  }
  paintWorld();
  const slots=$('slots');slots.replaceChildren();
  const items=Object.keys(s.b).filter(k=>s.b[k]);
  for(let i=0;i<5;i++){
    const slot=document.createElement('span'),item=items[i];
    slot.title=item?NAMES[item]+' × '+s.b[item]:'Leer';
    if(item){
      if(item==='zweig')slot.textContent='🌿';
      else{const img=new Image();img.src=sprites[item].src;img.alt=NAMES[item];slot.append(img);}
      const count=document.createElement('b');count.textContent=s.b[item];slot.append(count);
    }
    slots.append(slot);
  }
  for(const t of ['bambus','frucht','zweig']){
    $('count-'+t).textContent=NAMES[t]+' · '+s.b[t];
    $('drop-'+t).disabled=!s.b[t]||inQuest();if(t!=='zweig')$('eat-'+t).disabled=!s.b[t]||inQuest();
  }
}
// Die Kamera arbeitet in CSS-Pixeln. Raster und Klicks nutzen dieselbe Projektion.
const camera={zoom:1,x:0,y:0,width:0,height:0,base:0,place:''};
const pointers=new Map();
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
function fitView(){
  camera.zoom=1;camera.x=camera.y=0;
  paintWorld();
}
function project(){
  const {width,height,base,zoom}=camera;
  const tile=base*zoom;
  const rangeX=Math.max(0,(tile*s.w-width)/2),rangeY=Math.max(0,(tile*s.h-height)/2);
  camera.x=clamp(camera.x,-rangeX,rangeX);
  camera.y=clamp(camera.y,-rangeY,rangeY);
  return {tile,left:(width-tile*s.w)/2+camera.x,top:(height-tile*s.h)/2+camera.y,canMove:rangeX>0||rangeY>0};
}
function changeView(factor,fromX=camera.width/2,fromY=camera.height/2,toX=fromX,toY=fromY){
  const next=clamp(camera.zoom*factor,0.5,8),ratio=next/camera.zoom;
  camera.x=toX-camera.width/2-(fromX-camera.width/2-camera.x)*ratio;
  camera.y=toY-camera.height/2-(fromY-camera.height/2-camera.y)*ratio;
  camera.zoom=next;
  paintWorld();
}
$('fit').onclick=fitView;
function localPoint(e){
  const r=board.getBoundingClientRect();
  return {x:(e.clientX-r.left)*camera.width/r.width,y:(e.clientY-r.top)*camera.height/r.height};
}
function fieldAt(point){
  const {left,top,tile}=project();
  return {x:Math.floor((point.x-left)/tile),y:Math.floor((point.y-top)/tile)};
}
const objectHints={
  hut:'Vorratskammer · Anklicken oder davor E drücken.',
  tanne:'Tanne · Hier kommt Piko nicht durch.',
  baum:'Baum · Hier kommt Piko nicht durch.',
  bambus:'Bambus · Piko kann ihn sammeln.',
  frucht:'Frucht · Piko kann sie sammeln und essen.',
  zweig:'Zweig · Bleibt nach dem Bambusessen übrig.',
  ball:'Ball · Piko kann ihn schieben.',
  yuna:'Yuna · Sie braucht Bambus.',
  gate:'Waldtor · Hier endet der Weg.',
  matte:'Goldene Matte · Hier kann Piko schlafen.'
};
const tip=$('object-tip');
let hoverPoint=null;
function hideTip(){
  hoverPoint=null;tip.hidden=true;
}
function showTip(){
  if(!hoverPoint)return;
  const {x,y}=fieldAt(hoverPoint);
  const target=inQuest()&&area!=='gate'&&x===6&&y===4;
  const item=isHut(x,y)?'hut':area==='gate'&&x===13&&(y===3||y===4)?'gate':s.o[key(x,y)]||(target?'matte':null);
  const piko=x===s.x&&y===s.y;
  if(!item&&!piko){tip.hidden=true;return;}
  const text=piko?(item?standing():'Piko · Dein roter Panda.'):objectHints[objectVariant(item,x,y)];
  if(tip.textContent!==text)tip.textContent=text;
  tip.hidden=false;
  const {width,height}=camera;
  const {x:mx,y:my}=hoverPoint;
  tip.style.left=board.offsetLeft+clamp(mx+12,5,width-tip.offsetWidth-5)+'px';
  tip.style.top=board.offsetTop+(my>tip.offsetHeight+16?my-tip.offsetHeight-12:my+14)+'px';
}
board.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||e.buttons||pointers.size)return;
  hoverPoint=localPoint(e);showTip();
});
for(const event of ['pointerleave','pointerdown','pointercancel'])board.addEventListener(event,hideTip);
window.addEventListener('blur',hideTip);
window.addEventListener('scroll',hideTip);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip();});
board.addEventListener('wheel',e=>{
  if(!e.deltaY||e.ctrlKey&&e.deltaMode!==0)return;
  e.preventDefault();
  const p=localPoint(e);
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?camera.height:1);
  changeView(Math.exp(-clamp(delta,-200,200)*0.0025),p.x,p.y);
},{passive:false});
let dragged=false;
function gesture(){
  const [a,b]=pointers.values();
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:1};
}
board.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return;
  if(!pointers.size)dragged=false;
  else dragged=true;
  board.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,localPoint(e));
});
board.addEventListener('pointermove',e=>{
  const last=pointers.get(e.pointerId);
  if(!last)return;
  const point=localPoint(e);
  if(!dragged&&Math.hypot(point.x-last.x,point.y-last.y)<5)return;
  dragged=true;
  board.classList.add('dragging');
  const before=gesture();
  pointers.set(e.pointerId,point);
  const after=gesture();
  changeView(after.d/before.d,before.x,before.y,after.x,after.y);
});
function endGesture(e){
  const first=pointers.get(e.pointerId);
  if(!first)return;
  pointers.delete(e.pointerId);
  if(!pointers.size)board.classList.toggle('dragging',false);
  if(!dragged&&e.type==='pointerup'){
    const point=localPoint(e);
    if(Math.hypot(point.x-first.x,point.y-first.y)<5)selectField(point);
  }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(type,endGesture);
board.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const arrows={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
  if(e.key==='+'||e.key==='=')changeView(1.25);
  else if(e.key==='-')changeView(0.8);
  else if(e.key==='0')fitView();
  else if(e.shiftKey&&Object.hasOwn(arrows,e.key)){
    const [x,y]=arrows[e.key],distance=project().tile;
    changeView(1,0,0,x*distance,y*distance);
  }else return;
  e.preventDefault();e.stopPropagation();
});
function drawSimpleHut(){
  ellipse(15,25,13,3,'#38543d88');
  for(const x of [5,21]){ctx.fillStyle='#4a3020';ctx.fillRect(x,19,2.4,7);}
  ctx.fillStyle='#8a5530';ctx.fillRect(3,6,22,15);
  ctx.fillStyle='#b9793f';for(let y=6.6;y<20;y+=3.4)ctx.fillRect(3.6,y,20.8,2.2);
  ctx.fillStyle='#3a2418';ctx.fillRect(9.5,9,9,12);
  ctx.strokeStyle='#efc071';ctx.lineWidth=1;ctx.strokeRect(9.5,9,9,12);
  ctx.strokeStyle='#7fae52';ctx.lineWidth=1.7;
  for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(11.3+i*1.8,20.5);ctx.lineTo(11.6+i*1.8,13+i%2);ctx.stroke();}
  ctx.fillStyle='#5b3822';ctx.fillRect(2,20,24,1.8);
  ctx.fillStyle='#20453c';ctx.beginPath();ctx.moveTo(-1,8);ctx.quadraticCurveTo(9,5,14,-4);
  ctx.quadraticCurveTo(19,5,29,8);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#4b7764';ctx.lineWidth=1.1;
  for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(10+i*2,1);ctx.lineTo(3+i*5.5,7);ctx.stroke();}
}

function drawHut(){
  if(!tileImage('vorratskammer'))drawSimpleHut();
  // Die Laterne leuchtet, solange hier noch eine Quest wartet.
  const waiting=!!missingPantry();
  ctx.save();
  if(waiting){ctx.shadowColor='#ffc432';ctx.shadowBlur=14;}
  ellipse(22,14.5,2.3,3.2,'#593116');
  ellipse(22,14.5,1.9,2.7,waiting?'#ffc432':'#a08a68');
  if(waiting)ellipse(22,14.5,1.15,2,'#fff8bd');
  ctx.restore();
}
function paintWorld(){
  const px=window.devicePixelRatio||1,w=board.parentElement.clientWidth;
  const width=inQuest()?Math.floor(w/s.w)*s.w:w;
  const height=inQuest()?width*s.h/s.w:Math.min(Math.max(160,width*s.h/s.w),Math.floor((window.innerHeight||900)*0.53));
  const place=area+'-'+s.w+'-'+s.h;
  const base=Math.min(width/s.w,height/s.h);
  if(place!==camera.place){
    camera.zoom=1;camera.x=camera.y=0;
    hideTip();pointers.clear();board.classList.toggle('dragging',false);
  }else if(camera.base){
    camera.x*=base/camera.base;camera.y*=base/camera.base;
  }
  Object.assign(camera,{base,width,height,place});
  const view=project();
  $('zoom-level').textContent=Math.round(camera.zoom*100)+' %';
  board.classList.toggle('movable',view.canMove);
  board.style.width=width+'px';board.style.height=height+'px';
  $('resize').style.top=height/2+'px';
  const bw=Math.round(width*px),bh=Math.round(height*px);
  if(board.width!==bw||board.height!==bh){board.width=bw;board.height=bh;}
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,bw,bh);
  const step=view.tile*px;
  const x0=Math.max(0,Math.floor(-view.left/view.tile)),x1=Math.min(s.w,Math.ceil((width-view.left)/view.tile));
  const y0=Math.max(0,Math.floor(-view.top/view.tile)),y1=Math.min(s.h,Math.ceil((height-view.top)/view.tile));
  const paintEnd=area==='gate'&&y1===4?5:y1;
  for(let y=y0;y<paintEnd;y++)for(let x=x0;x<x1;x++){
    const xPos=view.left*px+x*step,yPos=view.top*px+y*step;
    const left=Math.round(xPos),top=Math.round(yPos);
    ctx.save();ctx.setTransform((Math.round(xPos+step)-left)/28,0,0,(Math.round(yPos+step)-top)/28,left,top);
    meadowTile(x,y,step);
    if(onPath(x,y)&&!pathTile(x,y)){
      ctx.fillStyle=(x+y)%2?'#c2bb82':'#cec58d';ctx.fillRect(1,1,27,27);ellipse(6,23,1.8,1,'#aa9968');ellipse(21,8,1.7,1,'#e1d7a2');
    }
    ctx.setTransform(step/28,0,0,step/28,xPos,yPos);
    if(inQuest()&&area!=='gate'&&x===6&&y===4&&!tileImage('matte')){
      ctx.fillStyle='#755b37';ctx.fillRect(3,5,23,19);ctx.fillStyle='#f8cc6f';ctx.fillRect(4,5,21,17);ctx.strokeStyle='#9f632f';ctx.strokeRect(6.5,7.5,16,12);ctx.fillStyle='#906332';ctx.fillRect(12,10,5,7);
    }
    if(area==='gate'&&x===13&&y===4)drawGate();
    if(isHut(x,y))drawHut();
    else art(s.o[key(x,y)],x,y);
    ctx.restore();
  }
  if(walk||nap){
    // Während eines Schritts nur Piko und den Weg neu zeichnen.
    if(scenery.width!==bw)scenery.width=bw;
    if(scenery.height!==bh)scenery.height=bh;
    const background=scenery.getContext('2d');
    background.clearRect(0,0,bw,bh);background.drawImage(board,0,0);
  }
  drawPiko(view,px);
  showTip();
}
function pause(){clearInterval(timer);timer=null;}
function clearOutput(){$('console').hidden=true;$('output').textContent='';}
function disarm(){for(const id of ['trace','preview'])$(id).classList.remove('error');stopWalk();$('destination').disabled=false;fromPlan=false;clearOutput();pause();program=null;pc=0;start=null;active=0;numbers();$('trace').textContent='Bereit';}
function clearHintSelection(){
  if(!hintSelection)return;
  hintSelection=null;
  numbers();
}
$('code').addEventListener('blur',clearHintSelection);
$('code').addEventListener('selectionchange',({target})=>{
  if(hintSelection&&(target.selectionStart!==hintSelection.start||target.selectionEnd!==hintSelection.end))clearHintSelection();
});
function drawLines(field,gutter,marked,style='line'){
  gutter.innerHTML=field.value.split('\n').map((_,i)=>'<span'+(marked===i+1?' class="'+style+'"':'')+'>'+(i+1)+'</span>').join('');
  gutter.scrollTop=field.scrollTop;
}
function revealLine(field,line){
  if(!line)return;
  const height=parseFloat(getComputedStyle(field).lineHeight);
  if((line-1)*height<field.scrollTop||line*height>field.scrollTop+field.clientHeight-20)
    field.scrollTop=Math.max(0,(line-2)*height);
}
function numbers(){
  highlightPlan();
  const failed=!program&&$('trace').matches?.('.error');
  drawLines($('code'),$('lines'),hintSelection?.line??active,hintSelection?'hint-line':failed?'line line-error':'line');
}
function revealCodeLine(){
  revealLine($('code'),active);
  numbers();
}
function step(usePlan=false){
  for(const id of ['trace','preview'])$(id).classList.remove('error');
  if(exploring()||practicing()||(inQuest()&&stage==='done'))return false;
  if(!program){
    clearCases();
    const entering=inQuest()&&stage==='meet';
    const world=inQuest()?originFor(area):s;
    clearOutput();
    try{
      const steps=compile(usePlan?planSource(plan).join('\n'):$('code').value,world,available());
      if(!steps.length){$(usePlan?'preview':'trace').textContent=usePlan?'Füge zuerst einen Baustein ein.':'Schreibe zuerst einen Befehl.';return false;}
      const blocked=steps.some(st=>st.c==='reisen')&&travelBlock();
      if(blocked){pause();$(usePlan?'preview':'trace').textContent=blocked;return false;}
      if(entering)stage='plan';
      fromPlan=usePlan;s=world;if(inQuest()){refreshQuest();render();}
      program=steps;start=clone(s);pc=0;
      if(area==='trail'&&!current())$('destination').disabled=true;
    }catch(e){
      pause();
      const notice=$(usePlan?'preview':'trace');
      notice.classList.add('error');notice.textContent=e.message;
      notice.scrollTop=0;
      if(!usePlan){
        active=Number(e.message.match(/^Zeile (\d+):/)?.[1]||0);
        revealCodeLine();
      }
      return false;
    }
  }
  if(pc>=program.length){pause();$('trace').textContent=program.length?'Programm beendet.':'Keine Anweisungen.';return false;}
  const st=program[pc++];active=fromPlan?0:st.line;
  const {x,y,d:previous}=s;
  const bambooBefore=s.b.bambus;
  const msg=st.c?action(s,st.c):st.msg||'Schleifenbedingung ausgewertet.';
  if(st.output!==undefined){
    if(inQuest())greet(st.output,'×',fadeBubble);
    $('console').hidden=false;
    $('output').textContent+=st.output+'\n';
    $('output').scrollTop=$('output').scrollHeight;
  }
  if(st.c){
    if(st.c==='laufe')beginWalk(x,y,230);
    else if(st.c==='drehe_links')beginTurn(previous);
    else if(st.c==='schlafen'&&s.asleep)beginNap(false);
    else stopWalk();
    say('');render();
    if(inQuest()&&s.b.bambus>bambooBefore)pikoEvent('Der Bambus ist in meinem Rucksack!');
  }
  $('trace').textContent=(fromPlan?'Plan · Schritt '+pc:'Zeile '+active)+' · '+(st.output===undefined?msg:'Ausgabe: '+(st.output.length>40?st.output.slice(0,40)+' …':st.output))+(pc===program.length?' · Programm beendet.':'');
  revealCodeLine();
  if(pc===program.length){
    $('destination').disabled=false;
    finishQuest();
    checkpoint();
    return false;
  }
  return true;
}
function manual(c){disarm();say(action(s,c));render();}
function move(d,repeat=false){
  if(speaking())return;
  if(nap)return;
  if(repeat&&walk&&performance.now()-walk.start<walk.duration-10)return;
  if(inQuest()&&stage!=='meet'&&!practicing()){say('Zum Ausprobieren zuerst ↺ drücken.');return;}
  disarm();
  const {x,y,d:previous}=s;
  s.d=d;
  const msg=action(s,'laufe');
  beginWalk(x,y,repeat?145:190);
  const moved=s.x!==x||s.y!==y;
  const firstMove=exploring()&&!firstStep&&moved;
  if(firstMove)firstStep=true;
  if(inQuest()&&((stage==='meet'&&(moved||previous!==d))||firstMove)){
    stage='practice';refreshQuest();
  }
  say(s.x===x&&s.y===y?msg:'');render();
}
function rotateLeft(){
  if(speaking())return;
  if(nap)return;
  if(inQuest()&&stage!=='meet'&&!practicing()){say('Zum Ausprobieren zuerst ↺ drücken.');return;}
  disarm();
  const previous=s.d;
  const message=action(s,'drehe_links');
  beginTurn(previous);
  if(inQuest()&&stage==='meet'){stage='practice';refreshQuest();}
  say(message);render();
}
function collect(){
  if(speaking())return;
  if(nap)return;
  if(atHut()&&!timer){$('pantry-open').click();return;}
  if(inQuest()&&area!=='gate'&&onMat(s)&&!timer&&!s.asleep){
    beginNap(true);say('');refreshQuest();render();checkpoint();return;
  }
  if(inQuest()&&!practicing()){
    if(exploring())say('Lass Piko zuerst einen Schritt laufen.');
    return;
  }
  const t=s.o[key(s.x,s.y)];
  if(t==='bambus'||t==='frucht'){
    manual('nehme_'+t);
    if(inQuest()){
      refreshQuest();
      pikoEvent(t==='bambus'?'Der Bambus ist in meinem Rucksack!':'Ich habe eine Kaki gefunden!');
    }
  }
  else say('Auf Pikos Feld liegt nichts zum Aufnehmen.');
}
function btn(txt,fn,parent,id){const b=document.createElement('button');b.type='button';b.textContent=txt;if(id)b.id=id;b.onclick=fn;parent.append(b);return b;}
palette.forEach(([id,label])=>btn(label,()=>{mode=id;for(const b of $('tools').children){b.classList.toggle('active',b.id==='mode-'+id);b.setAttribute('aria-pressed',String(b.id==='mode-'+id));}board.focus();},$('tools'),'mode-'+id));
$('mode-spielen').classList.add('active');
for(const t of ['bambus','frucht','zweig']){
  const row=document.createElement('div'), label=document.createElement('strong');label.id='count-'+t;row.append(label);
  if(t!=='zweig')btn('Essen',()=>manual('iss_'+t),row,'eat-'+t);
  btn('Ablegen',()=>manual('lege_ab_'+t),row,'drop-'+t);row.style.marginBottom='12px';$('bag').append(row);
}
function selectField(point){
  const {x,y}=fieldAt(point),k=key(x,y);
  if(!inside(s,x,y))return;board.focus();
  if(isHut(x,y)){$('pantry-open').click();return;}
  if(mode==='spielen'){if(x===s.x&&y===s.y)collect();return;}
  if(mode==='rad'){if(s.o[k]){disarm();delete s.o[k];say('Objekt entfernt.');render();}return;}
  if(s.o[k]||(s.x===x&&s.y===y)){say('Wähle ein freies Feld.');return;}
  disarm();if(mode==='panda'){s.x=x;s.y=y;}else s.o[k]=mode;render();say('Platziert.');
};
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||$('valley').open||$('settings').open||$('student-dialog').open||$('import-dialog').open||e.target.matches('input,textarea,select,[contenteditable]'))return;
  // Nach einem Klick bleibt der Fokus auf dem Knopf. Laufen muss trotzdem gehen, Enter gehört dann aber dem Knopf.
  const control=e.target.matches('button,summary,a');
  if(e.key.toLowerCase()==='r'){
    e.preventDefault();
    if(!e.repeat)rotateLeft();
    return;
  }
  const d={w:0,arrowup:0,d:1,arrowright:1,s:2,arrowdown:2,a:3,arrowleft:3}[e.key.toLowerCase()];
  if(d!==undefined){
    e.preventDefault();
    if(control)board.focus({preventScroll:true});
    move(d,e.repeat);
  }else if(!control&&!e.repeat&&['e','enter'].includes(e.key.toLowerCase())){e.preventDefault();collect();}
});
function play(usePlan,single=false){
  if(speaking())return;
  if(exploring()||practicing()||(inQuest()&&stage==='done'))return;
  pause();
  if(program&&(pc>=program.length||fromPlan!==usePlan)){
    s=clone(start);disarm();render();
  }
  if(step(usePlan)&&!single)timer=setInterval(()=>{if(!step())pause();},240);
}
$('run').onclick=()=>play(false);
$('run-plan').onclick=()=>{if(inQuest())play(true);};
$('step-plan').onclick=()=>{if(inQuest())play(true,true);};
$('world-reset').onclick=()=>speaking()?voiceUI.reset():retryQuest();
$('step').onclick=()=>play(false,true);
$('pause').onclick=pause;
$('reset').onclick=()=>{if(start){s=clone(start);disarm();render();say('Zum Start des Programms zurückgesetzt.');}};
function resetFeedback(){$('feedback').textContent='';$('next-topic').hidden=true;}
function showLesson(){
  const item=lessons[Number($('topic').value)||0];
  $('goal').textContent=item.goal;
  $('example').textContent=item.example;
  $('question').textContent=item.question;
  $('exercise').textContent=item.task;
  $('answer').replaceChildren();
  ['Bitte wählen',...item.choices].forEach((label,i)=>{
    const option=document.createElement('option');
    option.textContent=label;option.value=i?String(i-1):'';$('answer').append(option);
  });
  $('hint').textContent='';resetFeedback();
}
$('topic').onchange=showLesson;
$('answer').onchange=()=>{$('hint').textContent='';};
$('quiz').onclick=()=>{
  const item=lessons[Number($('topic').value)],value=$('answer').value;
  $('hint').textContent=value===''?'Wähle zuerst eine Antwort.':
    (Number(value)===item.correct?'Richtig! ':'Versuche es noch einmal. ')+item.hint;
};
$('verify').onclick=()=>{
  const index=Number($('topic').value),issue=checkLesson(index,$('code').value);
  $('feedback').textContent=issue||'Geschafft! '+lessons[index].goal.split('.')[0]+'.'+reward(lessonIds[index]);
  $('next-topic').hidden=!!issue||index===lessons.length-1;
};
$('next-topic').onclick=()=>{$('topic').value=String(Number($('topic').value)+1);showLesson();$('topic').focus();};
showLesson();
function codeChanged(){
  hintSelection=null;
  clearCases();$('preview').textContent='';resetFeedback();
  // Der Python-Entwurf gehört nicht zum laufenden Struktogramm.
  if(fromPlan){numbers();return;}

  const restart=inQuest()&&stage==='plan'&&program;
  const redraw=restart||walk||nap;
  if(restart)s=originFor(area);
  disarm();
  if(redraw){refreshQuest();render();}
}
$('code').oninput=codeChanged;$('code').onscroll=numbers;
$('code').onkeydown=$('voice-code').onkeydown=e=>{
  if(e.key==='Escape'){board.focus();return;}
  if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
  const field=e.target;
  if(e.key!=='Enter'&&(e.key!=='Tab'||e.shiftKey))return;
  e.preventDefault();
  const insert=e.key==='Tab'?'    ':newline(field);
  if(field.maxLength>=0&&field.value.length-(field.selectionEnd-field.selectionStart)+insert.length>field.maxLength)return;
  field.setRangeText(insert,field.selectionStart,field.selectionEnd,'end');
  field.dispatchEvent(new Event('input',{bubbles:true}));
};
function newline(field){
  const line=field.value.slice(0,field.selectionStart).split('\n').pop();
  return '\n'+line.match(/^ */)[0]+(line.split('#')[0].trimEnd().endsWith(':')?'    ':'');
}
$('options').onclick=()=>{pause();$('width').value=s.w;$('height').value=s.h;$('settings').showModal();};
$('closeOptions').onclick=()=>$('settings').close();
$('settings').querySelector('form').onsubmit=e=>{
  e.preventDefault();const w=Number($('width').value),h=Number($('height').value);
  if(s.x>=w||s.y>=h||Object.keys(s.o).some(k=>{const [x,y]=k.split(',').map(Number);return x>=w||y>=h;})){say('Die Welt passt nicht hinein: Verschiebe Piko oder radiere die betroffenen Objekte.');$('settings').close();return;}
  disarm();s.w=w;s.h=h;$('settings').close();render();say(w+' × '+h+' Felder.');
};
function addBlock(list,kind){
  if(kind==='for')list.push({n:2,body:[]});
  else if(kind==='if'||kind==='while')list.push({kind,sensor:kind==='if'?'ist_bambus_hier':'weg_frei',body:[],other:[]});
  else list.push({c:kind});
  diagram();
}
function menu(parent,items,label,change){
  const select=document.createElement('select');select.setAttribute('aria-label',label);
  for(const [value,text] of items){
    const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);
  }
  select.onchange=()=>change(select.value);parent.append(select);return select;
}
function insertMenu(parent,list,where,depth){
  if(area==='gate'){
    menu(parent,[['','+ Schritt einfügen'],['laufe',descriptions.laufe]],'Einfügen: '+where,value=>{if(value)addBlock(list,value);});
    return;
  }
  const options=[['','+ Einfügen'],...CMDS.map(c=>[c,c+'()'])];
  if(depth<6)options.push(['if','if / else'],['while','while'],['for','for']);
  menu(parent,options,'Einfügen: '+where,value=>{if(value)addBlock(list,value);});
}
function changePlan(){
  clearCases();

  if(fromPlan){if(stage!=='done')s=clone(start);disarm();render();}
  $('preview').textContent='';
}
// Match the source lines emitted by planSource, including the implicit else line.
const planRows=[];
// Beim Drücken darf das Ausblenden der Werkzeuge das Klickziel nicht verschieben.
document.addEventListener('pointerdown',()=>{
  const row=document.activeElement?.closest?.('#diagram .block,.pantry-row,.turn-row,#voice-plan>div');
  if(!row)return;
  row.classList.add('hold-tools');
  const release=()=>{
    document.removeEventListener('pointerup',release,true);
    document.removeEventListener('pointercancel',release,true);
    setTimeout(()=>row.classList.remove('hold-tools'),0);
  };
  document.addEventListener('pointerup',release,true);
  document.addEventListener('pointercancel',release,true);
},true);
let markedRow=null;
function highlightPlan(){
  const row=fromPlan&&pc?planRows[program[pc-1].line-1]:null;
  if(row===markedRow)return;
  markedRow?.classList.remove('plan-current');
  markedRow=row;
  if(!row)return;
  row.classList.add('plan-current');
  const panel=$('diagram'),box=panel.getBoundingClientRect(),block=row.getBoundingClientRect();
  const bottom=Math.min(box.bottom,window.innerHeight-6);
  if(block.top<box.top||block.bottom>bottom)panel.scrollTop+=block.top-box.top;
}
function diagram(restoring=false,selected=null){
  planRows.length=0;
  if(!restoring)changePlan();
  $('preview').textContent='';
  const panel=$('diagram');panel.replaceChildren();
  if(!plan.length){const p=document.createElement('p');p.className='note';p.textContent='Noch leer';panel.append(p);}
  function element(parent,cls,text='',tag='div'){
    const node=document.createElement(tag);node.className=cls;
    if(text)node.textContent=text;
    parent.append(node);return node;
  }
  function rows(list,out,depth=0){
    if(depth&&!list.length)element(out,'ns-empty','∅').setAttribute('aria-label','Leerer Zweig');
    list.forEach((v,i)=>{
      const fork=v.kind==='if';
      const box=element(out,fork?'fork':v.body?'ns-loop':'ns-sequence');
      const row=element(box,fork?'block decision':'block');
      row.tabIndex=0;
      planRows.push(row);
      const test=(v.neg?'not ':'')+v.sensor+'()';
      const label=v.c==='print'?'Ausgabe: '+JSON.stringify(v.text??'Hallo!'):
        v.c?(descriptions[v.c]||v.c+'()'):fork?test+'?':v.sensor?'Solange '+test:'Wiederhole '+v.n+'-mal';
      const title=element(row,'ns-title',label,'code');
      const edit=element(row,'ns-tools');
      if(v.c==='print'){
        const input=element(edit,'','','input');
        input.type='text';input.maxLength=160;input.value=v.text??'Hallo!';
        input.setAttribute('aria-label','Pikos Text');input.placeholder='Was soll Piko sagen?';
        input.oninput=()=>{v.text=input.value;title.textContent='Ausgabe: '+JSON.stringify(v.text);changePlan();};
      }
      if(v.sensor&&area!=='gate'){
        const choices=Object.keys(sensors).flatMap(name=>[[name,name+'()'],['not '+name,'not '+name+'()']]);
        const select=menu(edit,choices,'Bedingung',value=>{v.neg=value.startsWith('not ');v.sensor=value.split(' ').pop();diagram(false,v);});
        select.value=(v.neg?'not ':'')+v.sensor;
      }
      const up=btn('↑',()=>{[list[i-1],list[i]]=[list[i],list[i-1]];diagram(false,v);},edit);up.disabled=i===0;up.setAttribute('aria-label','Nach oben');
      const down=btn('↓',()=>{[list[i+1],list[i]]=[list[i],list[i+1]];diagram(false,v);},edit);down.disabled=i===list.length-1;down.setAttribute('aria-label','Nach unten');
      const del=btn('×',()=>{list.splice(i,1);diagram(false,list[i]||list[i-1]);if(!list.length)$('add').focus();},edit);
      del.setAttribute('aria-label','Baustein entfernen');
      if(fork){
        for(const [label,body] of [['Ja',v.body],['Nein',v.other]]){
          element(row,'',label,'b');
          const arm=element(box,'arm');
          if(label==='Nein'&&body.length)planRows.push(row);
          rows(body,arm,depth+1);
          element(edit,'',label+':','span');
          insertMenu(edit,body,label,depth+1);
        }
      }else if(v.body){
        if(!v.sensor){
          const count=element(edit,'','','input');
          count.type='number';count.min=0;count.max=64;count.value=v.n;count.style.width='65px';count.setAttribute('aria-label','Wiederholungen');
          count.onchange=()=>{v.n=Math.trunc(Math.max(0,Math.min(64,count.valueAsNumber||0)));count.value=v.n;title.textContent='Wiederhole '+v.n+'-mal';changePlan();};
        }
        rows(v.body,element(box,'ns-body'),depth+1);
        insertMenu(edit,v.body,'Schleife',depth+1);
      }
      if(v===selected)row.focus({preventScroll:true});
    });
  }
  rows(plan,panel);
  highlightPlan();
}
$('add').onclick=()=>{plan.push({c:$('actions').value});diagram(false,$('actions').value==='print'?plan.at(-1):null);};$('loop').onclick=()=>{plan.push({n:2,body:[]});diagram(false,plan.at(-1));};
$('branch').onclick=()=>addBlock(plan,'if');$('while').onclick=()=>addBlock(plan,'while');
$('another-route').onclick=()=>{retryQuest();say('Finde einen anderen Weg zum selben Ziel.');};
$('quest-retry').onclick=()=>{
  if(speaking()){
    if(!mastered.includes(voice.active))return;
    voice.active=missingVoice()||null;refreshQuest();render();checkpoint();
    $(voice.active?'voice-code':'pantry-open').focus({preventScroll:true});return;
  }
  if(exploring()){
    if(exploration!=='rested'||nap)return;
    exploration='complete';retryQuest();say('');return;
  }
  if(!current()||!profile[area].completed.includes(current()[0]))return;
  if(review){resumeStory();return;}
  rememberDraft();visibleRoute=-1;
  workspace().task++;retryQuest();say('');
};
$('return-world').onclick=()=>switchArea('village');
$('backpack').onclick=()=>{
  $('slots').hidden=!$('slots').hidden;
  $('backpack').setAttribute('aria-expanded',String(!$('slots').hidden));
};
[['↑',0,'Nach oben'],['←',3,'Nach links'],['↓',2,'Nach unten'],['→',1,'Nach rechts']].forEach(([sym,d,label])=>btn(sym,()=>move(d),$('touchpad')).setAttribute('aria-label',label));
btn('R',rotateLeft,$('touchpad'),'rotate-left').setAttribute('aria-label','Auf der Stelle nach links drehen');
btn('E',collect,$('touchpad')).setAttribute('aria-label','Benutzen oder sprechen');
// Der Vergleich ist nur eine Rückmeldung. XP und Spielfeld bleiben unverändert.
function comparePlan(steps,solved,verdict='Der Plan passt.'){
  const source=$('code').value;
  if(!source.trim())return verdict;
  const copy=originFor(area);
  let code;
  try{code=compile(source,copy,available());}
  catch{return verdict;}
  // Variablen und Funktionen gibt es nur im Code, im Plan haben sie keinen eigenen Schritt.
  code=code.filter(st=>!['set','call'].includes(st.kind));
  if(!code.length)return verdict;
  let index=0;
  while(index<steps.length&&index<code.length&&steps[index].kind===code[index].kind&&steps[index].c===code[index].c&&steps[index].output===code[index].output)index++;
  if(index===steps.length&&index===code.length)return verdict+' Code und Plan haben dieselben Schritte.';
  for(const st of code)if(st.c)action(copy,st.c);
  const codeSolved=area==='gate'&&current()?!checkGate(workspace().task,source).error:reached(copy,code);
  const result=solved&&codeSolved?'Beide erreichen das Ziel.':verdict;
  const where=!steps[index]?'Der Plan endet früher.':!code[index]?'Der Code endet früher.':
    'Erster Unterschied bei Schritt '+(index+1)+' (Codezeile '+code[index].line+').';
  return result+' '+where;
}
$('check-plan').onclick=()=>{
  if(practicing())return;
  if(!inQuest()){
    pause();
    const out=$('preview');
    if(!plan.length){out.textContent='Füge zuerst einen Baustein ein.';return;}
    try{
      const copy=clone(s),steps=compile(planSource(plan).join('\n'),copy);
      for(const st of steps)if(st.c)action(copy,st.c);
      out.textContent='Ab aktueller Position → Spalte '+(copy.x+1)+', Zeile '+(copy.y+1)+' · Blick nach '+['Norden','Osten','Süden','Westen'][copy.d]+' · Bambus: '+copy.b.bambus+' · Früchte: '+copy.b.frucht;
    }catch(e){out.textContent='Plan: '+e.message;}
    return;
  }
  try{
    if(!plan.length){$('preview').textContent='Füge zuerst einen Schritt ein.';return;}
    const w=originFor(area),steps=compile(planSource(plan).join('\n'),w,available());
    for(const st of steps)if(st.c)action(w,st.c);
    if(area==='gate'&&current()){
      const issue=gateResult(planSource(plan).join('\n'),true);
      $('preview').textContent=issue||comparePlan(steps,true);
      return;
    }
    const solved=reached(w,steps);
    const hint=solved?{}:questHint(current()?.[0],w,steps,area,true);
    showQuestHint($('preview'),{...hint,text:comparePlan(steps,solved,hint.text)});
  }catch(e){$('preview').textContent=e.message;}
};
let guided=false;
let speechTimer,speechAnimation,fading=false;
function hideBubble(){
  clearTimeout(speechTimer);
  speechAnimation?.cancel();
  speechAnimation=null;fading=false;
  $('speech').inert=false;
  $('speech').hidden=true;
  for(const id of ['save','menu-button'])$(id).classList.remove('highlight');
}
const narrowScreen=window.matchMedia?.('(max-width:780px)');
function positionGreeting(){
  if(!narrowScreen)return;
  const speech=$('speech');
  if(narrowScreen.matches&&speech.classList.contains('greeting')){
    const world=document.querySelector('.world');
    if(speech.nextElementSibling!==world)world.before(speech);
  }else if(speech.parentElement!==$('quest'))$('quest').prepend(speech);
}
narrowScreen?.addEventListener('change',positionGreeting);
function fadeBubble(){
  const panel=$('speech');
  if(panel.hidden||fading)return;
  if(document.activeElement===$('reply'))board.focus({preventScroll:true});
  if(reducedMotion?.matches||!panel.animate){hideBubble();return;}
  clearTimeout(speechTimer);
  speechAnimation?.cancel();
  fading=true;
  panel.inert=true;
  const style=getComputedStyle(panel);
  const height=panel.getBoundingClientRect().height+'px';
  speechAnimation=panel.animate([
    {opacity:1,height,marginBottom:style.marginBottom,paddingBlock:style.paddingBlockStart},
    {opacity:0,height,marginBottom:style.marginBottom,paddingBlock:style.paddingBlockStart,offset:.7},
    {opacity:0,height:'0px',marginBottom:'0px',paddingBlock:'0px'}
  ],{duration:850,easing:'ease-in-out',fill:'forwards'});
  speechAnimation.onfinish=event=>{if(event.target===speechAnimation)hideBubble();};
}
function pikoEvent(text){
  greet(text,'×',fadeBubble);
  speechTimer=setTimeout(fadeBubble,4500);
}
function greet(text,reply,action,focus){
  const panel=$('speech'),appear=panel.hidden||fading;
  hideBubble();
  panel.classList.toggle('greeting',true);
  positionGreeting();
  panel.hidden=false;$('words').textContent=text;
  if(appear&&!reducedMotion?.matches&&panel.animate){
    speechAnimation=panel.animate([{opacity:0},{opacity:1}],{duration:300,easing:'ease-out'});
  }
  $('reply').setAttribute('aria-label',reply==='×'?'Sprechblase schließen':reply);
  $('reply').textContent=reply;$('reply').onclick=action;
  if(focus)$(focus).classList.add('highlight');
}

function welcome(){
  if(speaking()){hideBubble();return;}
  if(!student.first)greet('Hallo, ich bin Piko!','Hallo!',()=>greet('Wie heißt du?','Mein Profil',()=>$('profile-button').click()));
  else if(!guided)greet(student.first+', speichere deine Geschichte regelmäßig mit der Diskette oben rechts.','Speichern',()=>$('save').click(),'save');
  else greet('Willkommen zurück, '+student.first+'!','Hallo!',fadeBubble);
}
let student={first:'',name:'',group:''},pendingSave=null,noticeTimer;
function notifyPlayer(message){
  clearTimeout(noticeTimer);
  $('notice').textContent=message;$('notice').hidden=false;
  noticeTimer=setTimeout(()=>{$('notice').hidden=true;},4200);
}
function updateStudent(){
  $('student-label').textContent=student.name||'Profil';
  $('xp').textContent=totalXP(profile,mastered)+' XP';
  $('profile-button').title=student.name?student.name+' · '+student.group:'Schülerprofil';
}
function reward(id){
  const done=profile[area].completed;
  if(done.includes(id))return '';
  done.push(id);skipped=skipped.filter(k=>k!==area+'.'+id);updateStudent();
  const text='+'+rewards[area][id]+' XP';
  notifyPlayer(text+' · '+totalXP(profile,mastered)+' XP insgesamt');
  return ' '+text;
}
$('open-valley').onclick=()=>{
  pause();
  $('valley').showModal();
};
$('close-valley').onclick=()=>$('valley').close();
const profileHint='Enter: Änderungen übernehmen · Esc: Eingaben verwerfen';
function resetProfileFields(){
  $('student-first').value=student.first;
  $('student-name').value=student.name;$('student-class').value=student.group;
  $('student-error').textContent='';
  $('profile-hint').textContent=profileHint;
}
function showProfile(){
  resetProfileFields();
  const fresh=!student.first,points=totalXP(profile,mastered);
  const completed=Number(exploration!=='open'&&!skipped.includes('intro'))+Object.keys(extraQuests).filter(id=>mastered.includes(id)).length+Object.keys(story).reduce((sum,id)=>sum+profile[id].completed.length,0);
  const count=1+Object.keys(extraQuests).length+Object.values(story).reduce((sum,r)=>sum+r.length,0);
  $('student-dialog').classList.toggle('creating',fresh);
  $('student-title').textContent=fresh?'Profil anlegen':'Profil';
  $('welcome-piko').hidden=!fresh;
  $('student-overview').hidden=fresh;
  $('initials').textContent=student.name.split('.').map(part=>Array.from(part)[0]).join('').toUpperCase();
  $('student-display').textContent=student.first+' · '+student.name;
  $('group-display').textContent=student.group+' · '+completed+'/'+count+' erledigt';
  $('progress').textContent=Math.round(100*completed/count)+' %';
  $('task-meter').max=count;$('task-meter').value=completed;
  const perLevel=50,level=1+Math.floor(points/perLevel),allDone=completed===count;
  $('profile-xp').textContent=points+' XP';
  $('level').textContent='Level '+level;
  const remaining=Math.max(0,maxQuestXP-points),target=Math.min(perLevel-points%perLevel,remaining);
  $('level-meter').max=Math.min(perLevel,remaining+points%perLevel)||perLevel;
  $('level-meter').value=remaining?points%perLevel:$('level-meter').max;
  $('next-level').textContent=!remaining?'Höchstes Level erreicht':(allDone?'Hauptquests geschafft · ':'')+target+' XP bis '+(target===remaining?'zum Maximum ('+maxQuestXP+' XP)':'Level '+(level+1));
  $('level-card').hidden=$('achievements').hidden=fresh&&!points;
  $('awards').replaceChildren();
  const intro=document.createElement('li');
  const mark=(earned,id)=>earned?'✓ ':skipped.includes(id)?'⏭ ':'○ ';
  const note=id=>skipped.includes(id)?' · übersprungen':'';
  intro.textContent=mark(exploration!=='open'&&!skipped.includes('intro'),'intro')+'Erste Schritte'+note('intro');
  $('awards').append(intro);
  for(const [place,tasks] of Object.entries(story)){
    for(const [index,[task,title]] of tasks.entries()){
      const li=document.createElement('li'),earned=profile[place].completed.includes(task);
      li.textContent=mark(earned,place+'.'+task)+title+' · '+rewards[place][task]+' XP'+(bonusXP(profile[place],task)?' · ★ +5 XP':'')+note(place+'.'+task);
      if(earned)li.className='earned';
      if((earned||skipped.includes(place+'.'+task))&&!review&&index<profile[place].task){
        const replay=btn('↻',()=>revisit(place,index),li,'replay-'+task);
        replay.title=title+(earned?' wiederholen':' nachholen');replay.setAttribute('aria-label',replay.title);
      }
      $('awards').append(li);
    }
    if(place==='village')for(const [id,title] of Object.entries(extraQuests)){
      const li=document.createElement('li'),earned=mastered.includes(id);
      li.textContent=mark(earned,id)+title+' · '+pantryXP+' XP'+note(id);
      if(earned)li.className='earned';
      $('awards').append(li);
    }
  }
  for(const q of harvestAPI.quests){
    if(!harvestAPI.unlocked(q,profile.gate))continue;
    const earned=!!profile.gate.harvest?.[q.id]?.solution;
    const li=document.createElement('li');
    li.textContent=(earned?'✓ ':'○ ')+'Sammelrunde · '+q.title+' · '+q.xp+' XP';
    if(earned)li.className='earned';
    $('awards').append(li);
  }
  for(const q of forestAPI.quests){
    if(!forestAPI.unlocked(q,profile.village))continue;
    const earned=!!profile.village.forest?.[q.id]?.solution;
    const li=document.createElement('li');
    li.textContent=(earned?'✓ ':'○ ')+'Waldschatz · '+q.title+' · '+q.xp+' XP';
    if(earned)li.className='earned';
    $('awards').append(li);
  }
  $('exercise-count').textContent='Übungen · '+optionalIds.filter(id=>mastered.includes(id)).length+' von '+optionalIds.length+' gelöst';
  $('exercise-list').replaceChildren(...Object.entries(exercises).map(([topic,tasks])=>{
    const item=document.createElement('li'),list=document.createElement('ul'),name=document.createElement('strong');
    name.textContent=topic;
    for(const [id,title] of Object.entries(tasks)){
      const li=document.createElement('li'),solved=mastered.includes(id);
      li.textContent=(solved?'✓ ':'○ ')+title;
      if(solved)li.className='earned';
      list.append(li);
    }
    item.append(name,list);
    return item;
  }));
  $('resume-guest').hidden=!fresh||!localCopy(student);
}
$('profile-button').onclick=()=>{
  pause();
  $('achievements').open=false;
  showProfile();
  $('student-dialog').showModal();
  $('student-first').focus();
};
function profileChanged(){
  return $('student-first').value!==student.first||$('student-name').value!==student.name||$('student-class').value!==student.group;
}
function closeProfile(keepOpen=false){
  const first=$('student-first').value.trim(),name=$('student-name').value.trim().normalize('NFC'),group=$('student-class').value.trim();
  if(!keepOpen&&!profileChanged()){$('student-dialog').close();return true;}
  if(!first||!validName(name)||!validClass(group)){
    $('student-error').textContent='Vorname, Account wie max.mus und Klasse ausfüllen.';return;
  }
  const next={first,name,group};
  if(profileKey(next)!==profileKey(student)&&offerRecovery(next))return;
  acceptProfile(next,false,keepOpen);
  return true;
}
function acceptProfile(next,force=false,keepOpen=false){
  student=next;updateStudent();
  if(keepOpen){
    showProfile();
    $('profile-hint').textContent='✓ Übernommen';
  }else $('student-dialog').close();
  checkpoint(force);
  if(!guided)welcome();
  return true;
}
$('student-form').oninput=()=>{
  $('profile-hint').textContent=profileHint;
  $('student-error').textContent='';
};
$('student-form').onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing||e.target.tagName!=='INPUT')return;
  e.preventDefault();
  const missing=['student-first','student-name','student-class'].map($).find(field=>!field.value.trim());
  if(missing&&!student.name){missing.focus();return;}
  closeProfile(true);
};
$('student-form').onsubmit=e=>{e.preventDefault();closeProfile(true);};
$('cancel-student').onclick=()=>closeProfile();
$('student-dialog').oncancel=e=>{
  if(!profileChanged()&&!$('student-error').textContent)return;
  e.preventDefault();resetProfileFields();
  $('profile-hint').textContent='Änderungen verworfen.';
};
function saveData(){
  captureArea();
  return saveFile({profile,lesson:lessonIds[Number($('topic').value)],courseOpen:$('course').open,
    area,review,voice,mastered,skipped,pantry,writing,writingResume,exploration,firstStep,energy,turnPlan,
    turnCode:$('turn-code').value,messageCode:$('message-code').value,returnCode:$('return-code').value,
    bridgeCode:$('bridge-code').value,timber:timberDraft(),destination:$('destination').value,student,guided});
}
$('turn-code').value=turnStarter;
$('turn-code').maxLength=20000;
// Alle Übungseditoren übernehmen die Einrückung wie der Haupteditor. Tab bleibt frei zum Weiterspringen.
const indentingEditors='#turn-code,#message-code,#return-code,#bridge-code,#pantry-code,#writing-code,#forest-code';
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.key!=='Enter'||e.ctrlKey||e.altKey||e.metaKey||!e.target.matches?.(indentingEditors))return;
  const field=e.target,insert=newline(field);
  if(field.value.length+insert.length>field.maxLength)return;
  e.preventDefault();field.setRangeText(insert,field.selectionStart,field.selectionEnd,'end');
  field.dispatchEvent(new Event('input',{bubbles:true}));
});
let turnPlan=readTurnPlan(),turnRun=null,turnMarks=[];
const turnGuesses=['turn-guess-def','turn-guess-first','turn-guess-second'];
for(const id of turnGuesses){
  $(id).replaceChildren(new Option('–',''),...turnDirections.map((name,i)=>new Option(name,String(i))));
  $(id).onchange=()=>{$('turn-prediction-feedback').hidden=true;};
}
$('turn-prediction').onsubmit=e=>{
  e.preventDefault();
  const start=Number($('turn-start').value);
  const wrong=turnGuesses.findIndex((id,i)=>$(id).value!==String((start+i)%4));
  const feedback=$('turn-prediction-feedback');
  feedback.textContent=wrong<0?'Richtig! Vergleiche deine Vorhersage im Einzelschritt mit dem Blick nach jedem Rücksprung.':[
    'Die Definition speichert die Anweisungen. Hat das Hauptprogramm die Funktion schon aufgerufen?',
    'Eine Rechtsdrehung ändert den Blick um eine Vierteldrehung im Uhrzeigersinn.',
    'Der zweite Aufruf startet mit dem Blick nach der ersten Drehung, nicht mit dem Startblick.'
  ][wrong];
  feedback.hidden=false;
};
function turnPose(d){
  $('turn-facing').textContent='Blick nach '+turnDirections[d];
  $('turn-piko').src=pikoPoses[d].src;
  $('turn-piko').style.transform=d===3?'scaleX(-1)':'';
}
function resetTurn(){
  turnRun=null;
  $('turn-history').hidden=true;$('turn-history').textContent='';
  $('turn-code').style.backgroundImage='';
  $('turn-result').textContent='';
  for(const el of turnMarks)el.classList.remove('turn-active');
  turnPose(Number($('turn-start').value)||0);
  $('turn-trace').textContent='Wähle Einzelschritt für Code oder Plan.';
  $('turn-plan-status').textContent='';
  $('turn-step').disabled=$('turn-plan-step').disabled=false;
}
function drawTurnPlan(){
  const body=$('turn-body');body.replaceChildren();
  turnMarks=[$('turn-def')];
  if(!turnPlan.body.length){
    const empty=document.createElement('p');empty.textContent='Füge oben einen Schritt ein.';body.append(empty);
  }
  turnPlan.body.forEach((count,i)=>{
    const row=document.createElement('div');row.className='turn-row';row.tabIndex=0;
    const label=document.createElement('div');row.append(label);body.append(row);
    if(count!==null){
      const loop=document.createElement('div');loop.textContent='Wiederhole ';
      const n=document.createElement('input');n.type='number';n.min=0;n.max=64;n.value=count;
      n.setAttribute('aria-label','Anzahl der Wiederholungen');
      n.onchange=()=>{turnPlan.body[i]=Math.max(0,Math.min(64,Math.trunc(n.valueAsNumber||0)));n.value=turnPlan.body[i];resetTurn();};
      loop.append(n,'-mal');label.append(loop);turnMarks.push(loop);
    }
    const left=document.createElement('div');left.textContent='Drehe dich nach links';
    if(count!==null)left.className='turn-inner';
    label.append(left);turnMarks.push(left);
    btn('×',()=>{turnPlan.body.splice(i,1);drawTurnPlan();},row).setAttribute('aria-label','Schritt '+(i+1)+' entfernen');
  });
  $('turn-left').disabled=$('turn-loop').disabled=turnPlan.body.length>=64;
  $('turn-call').checked=turnPlan.call;$('turn-invoke').hidden=!turnPlan.call;
  $('turn-count').value=String(turnPlan.count??1);
  $('turn-count-label').hidden=!turnPlan.call;
  $('turn-invoke').replaceChildren();
  if(turnPlan.call)for(let i=0;i<(turnPlan.count??1);i++){
    const call=document.createElement('div');
    call.textContent='drehe_rechts()';
    $('turn-invoke').append(call);
    turnMarks.push(call);
  }
  resetTurn();
}
const emptyTurnPlan='Füge zuerst einen Schritt in die Funktion ein.';
function markTurnLine(line){
  if(!line)return;
  const field=$('turn-code'),style=getComputedStyle(field),height=parseFloat(style.lineHeight);
  const top=parseFloat(style.paddingTop)+(line-1)*height;
  field.style.backgroundImage='linear-gradient(transparent '+top+'px,#326259 '+top+'px '+(top+height)+'px,transparent '+(top+height)+'px)';
  field.scrollTop=Math.max(0,(line-2)*height);
}
function stepTurn(isPlan){
  pause();
  const status=$(isPlan?'turn-plan-status':'turn-result');
  if(!turnRun||turnRun.isPlan!==isPlan){
    resetTurn();
    if(isPlan&&!turnPlan.body.length){status.textContent=emptyTurnPlan;return;}
    const run=turnTrace(isPlan?turnPlanSource(turnPlan):$('turn-code').value),trace=run.steps.slice();
    if(run.error)trace.push({kind:'error',line:run.line,msg:run.error});
    const d=Number($('turn-start').value);
    turnRun={isPlan,trace,index:0,d,history:['Start: '+turnDirections[d]],returns:0};
  }
  const run=turnRun,st=run.trace[run.index++];
  if(st.c)run.d=(run.d+3)%4;
  turnPose(run.d);
  if(st.kind==='def'||st.kind==='return'){
    const label=st.kind==='def'?'Definition':'Rücksprung '+(++run.returns);
    run.history.push(label+': '+turnDirections[run.d]);
  }
  $('turn-history').textContent=run.history.join(' → ');
  $('turn-history').hidden=run.history.length<2;
  const last=run.index===run.trace.length;
  const msg=st.kind==='def'&&run.trace.length===1?'Nur definiert. Der Aufruf fehlt.':st.msg;
  const info=(isPlan?'Plan'+(st.line?' · Block '+st.line:''):'Code'+(st.line?' · Zeile '+st.line:''))+' · '+msg;
  $('turn-trace').textContent=info;
  if(isPlan){
    turnMarks.forEach((el,i)=>el.classList.toggle('turn-active',i+1===st.line));
    status.textContent=info+' Blick: '+turnDirections[run.d];
  }else{
    markTurnLine(st.line);
    status.textContent=st.line?$('turn-code').value.split('\n')[st.line-1].trim():'';
  }
  $(isPlan?'turn-plan-step':'turn-step').disabled=last;
}
// Nur eine Funktionsaufgabe ist offen, daneben steht der passende Plan.
const functionTasks=['turn-task','message-lab','return-lab','bridge-lab'];
function showFunctionPlan(){
  const open=functionTasks.find(id=>$(id).open);
  $('turn-plan').hidden=!!open&&open!=='turn-task';
  $('timber').hidden=open!=='bridge-lab';
  $('plan-free').hidden=!['message-lab','return-lab'].includes(open);
}
for(const id of functionTasks)$(id).ontoggle=()=>{
  if($(id).open)for(const other of functionTasks)if(other!==id)$(other).open=false;
  showFunctionPlan();
};
$('turn-lab').ontoggle=()=>{
  $('turn-panel').hidden=$('turn-lab').hidden||!$('turn-lab').open;
  if(!$('turn-panel').hidden)pause();
  resetTurn();
};
$('turn-left').onclick=()=>{turnPlan.body.push(null);drawTurnPlan();};
$('turn-loop').onclick=()=>{turnPlan.body.push(2);drawTurnPlan();};
$('turn-call').onchange=()=>{turnPlan.call=$('turn-call').checked;drawTurnPlan();};
$('turn-count').onchange=()=>{turnPlan.count=Number($('turn-count').value);drawTurnPlan();};
$('turn-start').onchange=()=>{
  resetTurn();
  for(const id of turnGuesses)$(id).value='';
  $('turn-prediction-feedback').hidden=true;
};
$('turn-reset').onclick=resetTurn;
$('turn-plan-reset').onclick=resetTurn;
$('turn-step').onclick=()=>stepTurn(false);
$('turn-plan-step').onclick=()=>stepTurn(true);
$('turn-code').oninput=()=>{resetTurn();$('turn-result').textContent='Bereit zum Prüfen.';};
function testTurn(isPlan){
  resetTurn();
  const result=$(isPlan?'turn-plan-status':'turn-result');
  if(isPlan&&!turnPlan.body.length){result.textContent=emptyTurnPlan;return;}
  const {cases,line,error}=checkTurn(isPlan?turnPlanSource(turnPlan):$('turn-code').value);
  if(error){
    result.textContent=(line&&!isPlan?'Zeile '+line+' · ':'')+error;
    if(!isPlan)markTurnLine(line);
    return;
  }
  const passed=cases.every(c=>c.pass);
  result.textContent=(passed?'Geschafft! Piko dreht sich immer nach rechts.':'Vergleiche Pikos Blickrichtung mit dem Ziel.')+
    '\n'+cases.map(c=>(c.pass?'✓ ':'× ')+c.label).join('\n');
  if(passed)master('turn');
}
$('turn-test').onclick=()=>testTurn(false);
$('turn-plan-test').onclick=()=>testTurn(true);
drawTurnPlan();
function mountCalculation(id,starter,trace,initial,success,plan=null){
  const el=part=>$(id+'-'+part);
  let runState=null;
  function reset(){
    runState=null;
    el('step').disabled=false;
    if(plan)plan.highlight();
    else el('code').classList.remove('tracing');
    el('output').textContent='';
    el('value').textContent=initial;
    el('trace').textContent='Bereit zum Einzelschritt oder Prüfen.';
  }
  function showLine(line){
    if(!line)return;
    const field=el('code');
    field.classList.add('tracing');
    field.style.setProperty('--active-row',line-1);
    field.scrollTop=Math.max(0,(line-2)*parseFloat(getComputedStyle(field).lineHeight));
  }
  function showStep(step){
    if(plan)plan.highlight(step.block);
    else showLine(step.line);
    el('trace').textContent=(plan?'':'Zeile '+step.line+' · ')+step.msg;
    if(step.output!==undefined)el('output').textContent+=step.output+'\n';
    if(step.valueLabel!==undefined||Object.hasOwn(step,'value'))el('value').textContent=step.valueLabel??('vorrat = '+(step.value??'None'));
  }
  function showError(run){
    if(plan)plan.highlight(run.block);
    else showLine(run.line);
    el('trace').textContent=(!plan&&run.line?'Zeile '+run.line+' · ':'')+run.error;
  }
  const execute=()=>trace(plan?plan.read():el('code').value);
  const edited=()=>{reset();checkpoint();};
  if(plan)plan.bind(edited);
  else{
    el('code').value=starter;
    el('code').oninput=edited;
  }
  el('reset').onclick=reset;
  el('step').onclick=()=>{
    pause();
    if(!runState){
      reset();
      runState={...execute(),index:0};
    }
    const step=runState.steps[runState.index++];
    if(step)showStep(step);
    else if(runState.error)showError(runState);
    el('step').disabled=runState.index>=runState.steps.length+(runState.error?1:0);
  };
  el('check').onclick=()=>{
    pause();reset();
    const run=execute();
    // Nur den Endzustand zeichnen, sonst ruckelt es bei vielen Schritten.
    const last=run.steps.at(-1),valued=run.steps.findLast(step=>step.valueLabel!==undefined||Object.hasOwn(step,'value'));
    if(valued&&valued!==last)showStep({...valued,output:undefined});
    if(last)showStep({...last,output:undefined});
    el('output').textContent=run.steps.filter(step=>step.output!==undefined).map(step=>step.output+'\n').join('');
    if(run.error)showError(run);
    else{
      el('trace').textContent=success;
      master(id==='timber'?'bridge':id);
    }
  };
  reset();
  return reset;
}
const resetMessage=mountCalculation('message',messageStarter,messageTrace,'',
  'Geschafft! Einmal definiert, zweimal aufgerufen. Jeder Aufruf führt die Anweisungen in der Funktion erneut aus.');
const resetReturn=mountCalculation('return',returnStarter,returnTrace,'vorrat: noch nicht zugewiesen',
  'Geschafft! Die Funktion gibt 8 zurück. Mit den zwei neuen Bündeln ergibt die Ausgabe 10.');
const resetBridge=mountCalculation('bridge',bridgeStarter,bridgeTrace,'Noch kein Aufruf.',
  'Geschafft! Dieselbe Funktion rechnet mit zwei verschiedenen Werten. Was bleibt bei genau drei Brettern übrig?');
const timberKeys=Object.keys(timberOptions);
function timberDraft(){
  return Object.fromEntries(timberKeys.map(key=>[key,$('timber-'+key).value]));
}
function setTimber(plan){
  for(const key of timberKeys)$('timber-'+key).value=plan[key];
}
setTimber(readTimber());
for(const id of ['turn','message','return','bridge'])PythonLab.show($(id+'-basics'),id);
const resetTimber=mountCalculation('timber',null,timberTrace,'Noch kein Aufruf.',
  'Geschafft! Vergleiche beide Ausgaben mit deinem Python-Code. Teste danach drei Bretter.',{
    read:timberDraft,
    bind(edited){for(const key of timberKeys)$('timber-'+key).onchange=edited;},
    highlight(active){
      for(const block of ['def','body','call1','out1','call2','out2']){
        const node=$('timber-'+block);
        node.classList.toggle('current',block===active);
        node.setAttribute('aria-current',block===active?'step':'false');
      }
    }
  });
const maxFile=4*1024*1024;
function saveBlob(data){
  readSave(data);
  const file=new Blob([JSON.stringify(data)],{type:'application/json'});
  if(file.size>maxFile)throw Error();
  return file;
}
function downloadSave(file,name){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(file);
  link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function saveGame(manualSave=false){
  try{
    const data=saveData();
    const teach=manualSave&&student.first&&!guided;
    if(teach)data.guided=true;
    const name='RedPanda-'+(student.name||'Gast')+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    downloadSave(saveBlob(data),name);
    if(teach){
      guided=true;
      greet('Lade beim nächsten Mal deine neueste Datei über Menü → Laden (Ordnersymbol).','Verstanden',fadeBubble,'menu-button');
    }
    notifyPlayer('Download gestartet · '+name);
  }catch{notifyPlayer('Speichern fehlgeschlagen. Prüfe die Größe von Code und Plan.');}
};
$('save').onclick=()=>saveGame(true);
let attachment=null;
const fallback='Lade die Datei herunter und hänge sie in deiner Mail-App aus dem Downloadordner an.';
$('mail').onclick=()=>{
  pause();
  try{
    const data=saveData();
    const name='RedPanda-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    attachment=new File([saveBlob(data)],name,{type:'application/json'});
    $('share-profile').textContent=student.name
      ? 'Im Anhang: Spielstand mit Profil '+student.name+' ('+student.group+').'
      : 'Dein Spielstand wird als Anhang eingefügt.';
    let supported=false;
    try{supported=typeof navigator.share==='function'&&navigator.canShare({files:[attachment]});}catch{}
    $('share-send').hidden=!supported;
    $('share-send').disabled=false;
    $('share-options').open=false;
    $('share-status').textContent='';
    $('share-dialog').showModal();
  }catch{attachment=null;notifyPlayer('Spielstand konnte nicht erstellt werden. Prüfe Code und Plan.');}
};
$('share-close').onclick=()=>$('share-dialog').close();
$('share-dialog').onclose=()=>{attachment=null;$('share-profile').textContent='';};
$('share-draft').onclick=async()=>{
  const file=attachment;
  try{
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(file!==attachment)return;
    // 57 Bytes entsprechen einer MIME-Zeile mit 76 Base64-Zeichen.
    const boundary='redpanda-save-part';
    const lines=['X-Unsent: 1','Subject: Mein RedPanda-Spielstand','MIME-Version: 1.0',
      'Content-Type: multipart/mixed; boundary="'+boundary+'"','',
      '--'+boundary,'Content-Type: text/plain; charset=UTF-8','','Mein RedPanda-Spielstand ist im Anhang.','',
      '--'+boundary,'Content-Type: application/json; name="'+file.name+'"',
      'Content-Disposition: attachment; filename="'+file.name+'"','Content-Transfer-Encoding: base64',''];
    for(let i=0;i<bytes.length;i+=57)lines.push(btoa(String.fromCharCode(...bytes.subarray(i,i+57))));
    lines.push('--'+boundary+'--','');
    downloadSave(new Blob([lines.join('\r\n')],{type:'message/rfc822'}),file.name.replace(/\.json$/,'.eml'));
    $('share-status').textContent='Öffne den heruntergeladenen Entwurf und sende ihn an deine E-Mail-Adresse.';
  }catch{$('share-status').textContent=fallback;}
};
$('share-download').onclick=()=>{
  try{
    downloadSave(attachment,attachment.name);
    $('share-status').textContent='Download gestartet. Hänge diese Datei an deine Mail an: '+attachment.name;
  }catch{$('share-status').textContent='Download fehlgeschlagen. Prüfe die Download-Einstellungen.';}
};
$('share-send').onclick=async()=>{
  const file=attachment;
  $('share-send').disabled=true;
  try{
    await navigator.share({files:[file]});
    if(file===attachment)$('share-dialog').close();
  }catch(err){
    if(file===attachment){
      $('share-send').disabled=false;
      $('share-status').textContent=err.name==='AbortError'?'Teilen abgebrochen.':'Teilen nicht möglich. '+fallback;
    }
  }
};
$('load').onclick=async()=>{
  pause();
  if(window.showOpenFilePicker){
    try{
      const [handle]=await window.showOpenFilePicker({startIn:'downloads',multiple:false,types:[{description:'RedPanda',accept:{'application/json':['.json']}}]});
      await importFile(await handle.getFile());return;
    }catch(error){if(error.name==='AbortError')return;}
  }
  $('save-file').value='';$('save-file').click();
};
document.addEventListener('keydown',e=>{
  if(!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||document.querySelector('dialog[open]'))return;
  const target={s:'save',o:'load'}[e.key.toLowerCase()];
  if(target){e.preventDefault();if(!e.repeat)$(target).click();}
});
$('save-file').onchange=()=>importFile($('save-file').files[0]);
// Die Vorschau liest nur Positionsmerker. Werkstattprogramme laufen erst beim Öffnen.
function previewSteps(saved){
  const list=$('import-steps');
  list.replaceChildren();
  function add(label,text){
    const item=document.createElement('li'),heading=document.createElement('strong');
    heading.textContent=label;
    item.append(heading,text);
    list.append(item);
  }
  const world=saved.review?.state??saved.places[saved.area];
  if(world?.program&&world.pc<world.program.length){
    add('Spielwelt',(world.fromPlan?'Struktogramm':'Python')+' · Schritt '+world.pc+' von '+world.program.length);
  }
  const marker=saved.pantry.resume;
  if(marker){
    const mode=marker[marker.mode]!==undefined?marker.mode:marker.python!==undefined?'python':'plan';
    const title=pantryQuests[marker.task]??exercises.Entscheidungen[marker.task];
    add('Vorratskammer',title+' · '+(mode==='plan'?'Planschritt ':'Schritt ')+(marker[mode]+1));
  }
  const writing=saved.writingResume;
  if(writing)add('Schreibwerkstatt',writingAPI.tasks[writing.id].title+' · Schritt '+(writing.index+1));
  list.hidden=!list.childElementCount;
}
async function importFile(file){
  if(!file)return;
  pendingSave=null;
  try{
    requireSave(file.size<=maxFile);
    pendingSave=readSave(JSON.parse(await file.text()));
    const {student,area,places}=pendingSave;
    $('import-info').textContent=(student.name?student.name+' · '+student.group:'Gast')+' · '+totalXP(places,pendingSave.mastered)+' XP · '+(pendingSave.review?'Wiederholung · '+locations[pendingSave.review.area]:locations[area]);
    previewSteps(pendingSave);
    $('import-dialog').showModal();
  }catch(error){
    notifyPlayer(error instanceof NewerSave?error.message:'Diese Datei ist kein gültiger Spielstand der Version 1 oder 2. Dein Stand bleibt erhalten.');
  }
};
$('cancel-import').onclick=()=>$('import-dialog').close();
$('import-dialog').onclose=()=>{pendingSave=null;};
function applySave(saved){
  pause();
  voice=saved.voice;
  camera.place='';
  pantry=saved.pantry;writing=saved.writing;writingResume=saved.writingResume;
  mastered=saved.mastered;skipped=saved.skipped;showMastered();
  student=saved.student;exploration=saved.exploration;firstStep=saved.firstStep;energy=saved.energy;
  $('turn-code').value=saved.turnCode;
  $('message-code').value=saved.messageCode;
  resetMessage();
  setTimber(saved.timber);
  resetTimber();
  $('bridge-code').value=saved.bridgeCode;
  resetBridge();
  $('return-code').value=saved.returnCode;
  resetReturn();
  turnPlan=saved.turnPlan;
  drawTurnPlan();
  $('turn-code').oninput();
  $('destination').value=saved.destination;
  Object.assign(profile,saved.places);
  guided=saved.guided;
  $('topic').value=String(lessonIds.indexOf(profile.workshop.lesson));
  $('course').open=profile.workshop.courseOpen;
  showLesson();updateStudent();
  review=saved.review?{home:saved.area,state:saved.review.state}:null;
  restoreArea(saved.review?.area??saved.area);welcome();
}
$('confirm-import').onclick=()=>{
  if(!pendingSave)return;
  checkpoint();
  applySave(pendingSave);
  checkpoint();
  $('import-dialog').close();
  window.scrollTo(0,0);
  notifyPlayer('Spielstand geladen · '+totalXP(profile,mastered)+' XP');
};
updateStudent();
const fullButton=$('fullscreen');
function syncFullscreen(){
  const active=!!document.fullscreenElement;
  fullButton.hidden=!document.fullscreenEnabled&&!active;
  fullButton.title=active?'Vollbild verlassen (Esc)':'Vollbild starten';
  fullButton.setAttribute('aria-pressed',String(active));
}
document.addEventListener('fullscreenchange',syncFullscreen);
fullButton.onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{
    notifyPlayer('Vollbild konnte nicht umgeschaltet werden. Versuche es über das Browsermenü.');
  }
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.repeat&&!e.defaultPrevented&&document.fullscreenElement&&!document.querySelector('dialog[open]')){
    document.exitFullscreen().catch(syncFullscreen);
  }
});
syncFullscreen();
for(const [opener,id] of [['prefs','appearance'],['about','credits']]){
  if(id==='credits')$(id).onclose=()=>{
    for(const group of $('credits').querySelectorAll('details'))group.open=false;
    $('credits').scrollTop=0;
  };
  $(opener).onclick=()=>{pause();$(id).showModal();};
  $(id).querySelector('.dismiss').onclick=()=>$(id).close();
}
let extraHeight=0,editorDrag=null;
function resizeEditor(height){
  extraHeight=Math.max(0,height);
  for(const id of ['code','voice-code'])$(id).parentElement.style.setProperty('--extra-height',extraHeight+'px');
}
for(const editorGrip of [$('editor-resize'),$('voice-editor-resize')]){
editorGrip.onpointerdown=e=>{
  if(e.button!==0||editorDrag)return;
  editorGrip.setPointerCapture(e.pointerId);
  editorDrag={id:e.pointerId,offset:e.clientY-extraHeight};
};
editorGrip.onpointermove=e=>{
  if(editorDrag?.id===e.pointerId)resizeEditor(e.clientY-editorDrag.offset);
};
editorGrip.onlostpointercapture=()=>{editorDrag=null;};
editorGrip.ondblclick=()=>resizeEditor(0);
editorGrip.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown','Home'].includes(e.key))return;
  e.preventDefault();
  resizeEditor(e.key==='Home'?0:extraHeight+(e.key==='ArrowDown'?32:-32));
};
}
const panel=document.querySelector('.landscape'),handle=$('resize');
const desk=()=>$('lab').hidden?$('voice-lab'):$('lab');
function syncDesk(){
  const lab=desk(),plan=lab.scrollLeft>lab.clientWidth/2;
  $('show-code').setAttribute('aria-pressed',String(!plan));
  $('show-plan').setAttribute('aria-pressed',String(plan));
}
for(const id of ['lab','voice-lab'])$(id).addEventListener('scroll',syncDesk);
function selectDraft(plan){
  const lab=desk();
  lab.scrollTo({left:plan?lab.scrollWidth:0,top:0,behavior:'instant'});
  syncDesk();
}
$('show-code').onclick=()=>selectDraft(false);
$('show-plan').onclick=()=>selectDraft(true);
$('compare-drafts').onclick=()=>{
  if(speaking()){selectDraft(false);$('voice-compare').click();}
  else{selectDraft(true);$('check-plan').click();}
};
let size=1,color=0,growth=0,drag;
const colors=['#142f35','#154674','#5b317a','#84322d','#155436'];
function appearance(){
  const root=document.documentElement;
  root.style.setProperty('--scale',[.9,1,1.2][size]);
  root.style.setProperty('--text',colors[color]);
  root.style.setProperty('--growth',growth+'px');
  for(const [id,index] of [['sizes',size],['colors',color]]){
    Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  }
  try{localStorage.setItem('piko-view',JSON.stringify({color,size,growth}));}catch{}
  paintWorld();
}
for(const [id,labels] of [['sizes',['Klein','Mittel','Groß']],['colors',['Standard','Blau','Violett','Rot','Grün']]]){
  labels.forEach((label,i)=>{
    const font=id==='sizes';
    const b=btn(font?'A':'',()=>{if(font)size=i;else color=i;appearance();},$(id));
    b.title=label;b.setAttribute('aria-label',label);
    if(font)b.style.fontSize=[14,19,25][i]+'px';else b.style.background=colors[i];
  });
}
$('defaults').onclick=()=>{size=1;color=growth=0;appearance();};
try{
  const v=JSON.parse(localStorage.getItem('piko-view'));
  if(v&&between(v.size,0,2)&&between(v.color,0,4)&&between(v.growth,0,10000))({size,color,growth}=v);
}catch{}
const minWidth=()=>clamp(Math.max(innerHeight+258,innerHeight*1.75-350),910,1530);
function resize(n){
  growth=Math.round(clamp(n,0,Math.max(0,panel.parentElement.clientWidth-20-minWidth())));
  appearance();
}
handle.onpointerdown=e=>{
  if(e.button!==0||drag)return;
  handle.setPointerCapture(e.pointerId);
  drag={x:e.clientX,growth};
};
handle.onpointermove=e=>{if(drag)resize(drag.growth+2*(e.clientX-drag.x));};
handle.onlostpointercapture=()=>{drag=null;};
handle.ondblclick=()=>resize(0);
handle.onkeydown=e=>{
  if(e.key==='Home'){e.preventDefault();resize(0);return;}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();resize(growth+(e.key==='ArrowRight'?40:-40));}
};
new ResizeObserver(paintWorld).observe(board.parentElement);
appearance();
for(const pose of new Set([...pikoPoses,sleepSprite]))pose.onload=paintWorld;
window.addEventListener('resize',paintWorld);switchArea('village');numbers();diagram();render();welcome();

// One local snapshot per profile. A fresh tab never opens a named profile on its own.
function profileKey({first,name,group}){
  return JSON.stringify([first,name,group].map(value=>value.trim().normalize('NFC').toLowerCase()));
}
function localKey(person){
  return 'RedPanda:local:'+location.pathname+':'+profileKey(person);
}
// Nur die zuletzt geladene oder selbst geschriebene Revision ersetzen.
// Die Revision gehört zum Browser, nicht in die exportierte Spielstanddatei.
const revisions=new Map();
function revisionOf(copy){
  return copy?copy.revision??('alt:'+copy.time):null;
}
function localCopy(person){
  try{
    const raw=localStorage.getItem(localKey(person));
    if(!raw)return null;
    const copy=JSON.parse(raw),{data,time}=copy;
    const saved=readSave(data);
    if(profileKey(saved.student)===profileKey(person))return {saved,time,revision:revisionOf(copy)};
  }catch(error){notifyPlayer(error instanceof NewerSave?error.message:'Lokale Sicherung nicht lesbar. Bitte die Diskette verwenden.');}
  return null;
}
function offerRecovery(person){
  const copy=localCopy(person);
  if(!copy)return false;
  const dialog=$('resume-dialog');
  $('resume-info').textContent=new Date(copy.time).toLocaleString('de-DE')+' · '+totalXP(copy.saved.places,copy.saved.mastered)+' XP';
  $('resume-current').hidden=!person.name;
  $('resume-description').textContent=person.name?'Weiter lädt die Sicherung. „Hier bleiben“ ersetzt sie durch deinen aktuellen Stand.':'Weiter ersetzt dein aktuelles Spiel durch den letzten Gaststand.';
  $('resume-cancel').onclick=()=>dialog.close();
  $('resume-current').onclick=()=>{
    dialog.close();
    revisions.set(localKey(person),copy.revision);
    acceptProfile(person,true);
  };
  $('resume-yes').onclick=()=>{
    dialog.close();$('student-dialog').close();
    revisions.set(localKey(person),copy.revision);
    applySave(copy.saved);
    checkpoint();
    notifyPlayer('Lokaler Spielstand geladen.');
  };
  dialog.showModal();
  return true;
}
$('resume-guest').onclick=()=>offerRecovery(student);

let checkpoint=()=>{};
function enableTabRecovery(){
  const key='RedPanda:tab:'+location.pathname;
  let resetting=false;
  const dialog=$('restart-dialog');
  function requestRestart(){
    if(dialog.open||resetting)return;
    pause();
    const who=student.name?student.name+' · '+student.group:'Gast';
    $('restart-info').textContent='Der lokale Spielstand ('+who+') wird gelöscht. Profil, XP, Code, Struktogramme und Ansicht starten neu.';
    dialog.showModal();
  }
  $('restart-game').onclick=requestRestart;
  $('restart-cancel').onclick=()=>dialog.close();
  window.addEventListener('keydown',e=>{
    if(e.key!=='F5'||!e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
    e.preventDefault();
    e.stopPropagation();
    if(!e.repeat)requestRestart();
  },true);
  $('restart-confirm').onclick=()=>{
    if(!dialog.open||resetting)return;
    if(store&&conflict(localKey(student))){
      $('restart-info').textContent='Dieses Profil wurde in einem anderen Tab geändert. Die Sicherung wird nicht gelöscht.';
      return;
    }
    // Do not write the old game back from pagehide or visibilitychange.
    resetting=true;
    try{
      sessionStorage.removeItem(key);
      localStorage.removeItem(localKey(student));
      localStorage.removeItem('piko-view');
    }catch{
      resetting=false;
      $('restart-info').textContent='Der Browser blockiert das Löschen. Die lokale Sicherung konnte nicht vollständig entfernt werden.';
      return;
    }
    history.scrollRestoration='manual';
    location.reload();
  };
  const initial=JSON.stringify(saveData());
  let tab,store,last='',warned=false;
  function warn(){
    $('local-info').textContent='Lokale Sicherung eingeschränkt. Bitte mit der Diskette speichern.';
    $('local-info').hidden=false;
    if(!warned)notifyPlayer($('local-info').textContent);
    warned=true;
  }
  try{
    const test=key+':test';
    localStorage.setItem(test,'1');localStorage.removeItem(test);
    store=localStorage;
  }catch{warn();}
  let previous;
  try{
    previous=sessionStorage.getItem(key);
    if(previous===null){
      sessionStorage.setItem(key,'');
      sessionStorage.removeItem(key);
    }
    tab=sessionStorage;
  }catch{warn();}
  if(previous){
    try{
      const {data,dismissed,revision}=JSON.parse(previous);
      applySave(readSave(data));
      revisions.set(localKey(student),revision??null);
      if(dismissed===true)hideBubble();
      notifyPlayer('Spielstand aus diesem Tab wiederhergestellt.');
    }catch(error){
      if(error instanceof NewerSave)tab=null;
      notifyPlayer(error instanceof NewerSave?error.message:'Lokaler Spielstand ungültig. Lade deine Datei über Menü → Laden.');
    }
  }
  function conflict(id){
    const copy=JSON.parse(store.getItem(id));
    checkVersion(copy?.data);
    const changed=revisionOf(copy)!==(revisions.get(id)??null);
    $('tab-conflict').hidden=!changed;
    return changed;
  }
  $('tab-restore').onclick=()=>offerRecovery(student);
  if(store&&previous)try{conflict(localKey(student));}catch{warn();}
  window.addEventListener('storage',event=>{
    const id=localKey(student);
    if(!store||event.key!==id||!revisions.has(id))return;
    try{conflict(id);}catch{warn();}
  });
  checkpoint=force=>{
    if(resetting)return;
    try{
      const data=saveData(),json=JSON.stringify(data);
      const dismissed=$('speech').hidden||fading||$('reply').textContent==='×';
      const signature=json+String(dismissed);
      // Nur die ausdrückliche Auswahl „Hier bleiben“, nicht ein pagehide-Ereignis.
      if(force!==true&&signature===last)return;
      saveBlob(data);
      let ok=true;
      const id=localKey(student);
      // Opening and closing a blank game must not erase a guest's work.
      try{
        if(store&&json!==initial&&!conflict(id)){
          const revision=crypto.randomUUID();
          store.setItem(id,JSON.stringify({data,time:Date.now(),revision}));
          revisions.set(id,revision);
        }
      }catch{ok=false;warn();}
      // Auch bei Konflikt den eigenen Entwurf im Tab behalten.
      try{tab?.setItem(key,JSON.stringify({data,dismissed,revision:revisions.get(id)??null}));}catch{ok=false;}
      if(ok)last=signature;
      else warn();
    }catch{warn();}
  };
  // A browser shutdown can skip pagehide. Save edits before the next timer tick.
  document.addEventListener('input',e=>{
    if(e.target.closest('#lab')&&!e.isComposing)checkpoint();
  });
  document.addEventListener('click',e=>{
    if(!e.target.closest('dialog,#menu-button'))checkpoint();
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented&&!e.target.closest('dialog')&&!e.target.matches('input,textarea'))checkpoint();
  });
  window.addEventListener('pagehide',checkpoint);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)checkpoint();
  });
  setInterval(()=>{if(!document.hidden)checkpoint();},5000);
}
if(typeof location!=='undefined')enableTabRecovery();
}
