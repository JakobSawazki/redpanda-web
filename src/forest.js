'use strict';
// Jede Schatzsuche hat eine kleine eigene Karte. Python und Plan benutzen dieselben Spielaktionen.
const ForestBonus=(()=>{
  const quests=[
    {id:'laterne',after:'mat',unlock:'Meine Lieblingsmatte',xp:5,title:'Ein Licht im Wald',
     goal:'Lass Piko bis zur Laterne laufen. Bleib genau auf ihrem Feld stehen.',
     hint:'Zähle die Felder ab dem ersten Feld vor Piko. Sein Startfeld zählt nicht mit.',
     map:['..T..T.','T..T..T','.P...*.','..T.T..']},
    {id:'feder',after:'turn',unlock:'Zum Bambus',xp:10,title:'Die blaue Feder',
     goal:'Laufe zur Feder. Wo muss sich Piko nach links drehen?',
     hint:'Eine Drehung ändert nur den Blick. Schau im Einzelschritt, wann Piko unter der Feder steht.',
     map:['.T..T..','..T..*.','T..T..T','.P.....']},
    {id:'glocke',after:'pick',unlock:'In den Rucksack',xp:15,title:'Die Waldglocke',
     goal:'Sammle beide Bambusbündel ein und bring sie zur Glocke.',
     hint:'Halte auf jedem Bündel an und nimm es auf. Wohin blickt Piko nach der zweiten Linksdrehung?',
     map:['...T..T','T.*.B..','..T..T.','.P..B..']}
  ];
  const verbs={laufe:'Gehe ein Feld vor',drehe_links:'Drehe dich nach links',aufnehmen:'Nimm ein Bündel auf'};
  const commands=q=>({mat:['laufe'],turn:['laufe','drehe_links'],pick:['laufe','drehe_links','aufnehmen']})[q.after];
  const unlocked=(q,village)=>village.completed.includes(q.after);
  const points=village=>quests.reduce((n,q)=>n+(village?.forest?.[q.id]?.solution&&unlocked(q,village)?q.xp:0),0);
  const maxSteps=128;
  function create(q){
    const w={w:q.map[0].length,h:q.map.length,d:1,o:{},b:{bambus:0,frucht:0,zweig:0}};
    q.map.forEach((row,y)=>[...row].forEach((ch,x)=>{
      if(ch==='P')Object.assign(w,{x,y});
      if(ch==='*')w.target=[x,y];
      if(ch==='F')w.o[x+','+y]='frucht';
      if(ch==='B'||ch==='T')w.o[x+','+y]=ch==='T'?'baum':'bambus';
    }));
    w.packed=[];
    return w;
  }
  function result(w){
    if(w.o[w.x+','+w.y]==='bambus')return 'Du stehst auf Bambus. Wie kommt er in den Rucksack?';
    const dx=w.target[0]-w.x,dy=w.target[1]-w.y;
    if(dx||dy){
      const offset=(n,dir)=>Math.abs(n)+' '+(Math.abs(n)===1?'Feld':'Felder')+' '+dir;
      const distance=[dx&&offset(dx,dx<0?'links':'rechts'),dy&&offset(dy,dy<0?'oben':'unten')].filter(Boolean);
      return 'Das Ziel liegt '+distance.join(' und ')+' von Piko. Prüfe deinen Weg.';
    }
    if(Object.values(w.o).includes('bambus'))return 'Bei der Glocke fehlt noch Bambus. Hast du beide Bündel aufgenommen?';
    return '';
  }
  function move(w,cmd,action,q){
    const item=q?.choice?w.o[w.x+','+w.y]:q?.item||'bambus';
    if(q?.choice&&cmd==='aufnehmen'&&!['bambus','frucht'].includes(item))return 'Hier liegt kein Vorrat. Auf welchem Feld steht Piko?';
    const {x,y}=w,n=w.b[item];
    action(w,cmd);
    if(cmd==='laufe'&&x===w.x&&y===w.y)return 'Der Weg ist versperrt. Prüfe Pikos Blickrichtung.';
    if(q?.choice&&cmd==='aufnehmen')w.packed.push(item);
    if(cmd==='aufnehmen'&&n===w.b[item])return item==='frucht'?'Hier liegt keine Kaki. Gehe zuerst auf ein Feld mit einer Frucht.': 'Hier liegt kein Bambus. Stell dich zuerst auf ein Bündel.';
    return '';
  }
  // Ein früherer Erfolg bleibt beim Weiterprobieren erhalten. Keine XP-Zahlen aus Dateien übernehmen.
  function read(village,data,action){
    const check=ok=>{if(!ok)throw Error('Ungültiger Waldschatz.');};
    check(data&&typeof data==='object'&&!Array.isArray(data));
    const saved={};
    for(const [id,d] of Object.entries(data)){
      const q=quests.find(q=>q.id===id);
      check(q&&unlocked(q,village)&&d&&typeof d==='object');
      const valid=list=>Array.isArray(list)&&list.length<=maxSteps&&list.every(cmd=>commands(q).includes(cmd));
      check(typeof d.code==='string'&&d.code.length<=4096&&valid(d.plan)&&['plan','python'].includes(d.mode));
      saved[id]={code:d.code,plan:d.plan.slice(),mode:d.mode};
      if(d.solution!==undefined){
        check(valid(d.solution));
        const w=create(q);
        for(const cmd of d.solution)check(!move(w,cmd,action));
        check(!result(w));
        saved[id].solution=d.solution.slice();
      }
    }
    return saved;
  }
  return {quests,verbs,commands,unlocked,points,maxSteps,create,move,result,read};
})();
// Die Sammelrunde teilt Karte und Bedienelemente mit den Waldschätzen.
// Für den Nachweis zählt der ausgeführte Schleifenkörper auf jeder Weglänge.
const Harvest=(()=>{
  const quests=[
    {id:'kaki',item:'frucht',loop:'for',after:'count',xp:10,unlock:'Vier Schritte zum Tor',
      title:'Drei Kakis für Piko',goal:'Sammle mit for alle drei Kakis ein. Gehe in jeder Runde ein Feld vor und packe die Frucht ein.',
      hint:'Du kennst die Anzahl vorher. range(2) wiederholt den eingerückten Block zweimal. Wie viele Runden brauchst du hier?'},
    {id:'ernte',item:'bambus',loop:'while',after:'until',xp:10,unlock:'Wie lang ist der Weg?',
      title:'Bambus bis zum Baum',goal:'Sammle mit while auf jedem freien Feld ein Bündel ein. Dein Programm soll für jeden Weg passen.',
      hint:'weg_frei() schaut ein Feld voraus. Prüfe vor jedem Schritt neu. Was passiert, wenn der Baum direkt vor Piko steht?'},
    {id:'picknick',choice:true,item:'rucksack',after:'until',xp:15,
      title:'Waldpicknick',goal:'Packe die ersten vier Vorräte ein und bleib auf dem vierten Feld stehen. Lass den Rest für die Waldtiere. Nutze eine Schleife für beide Wege.',
      hint:'Woran erkennst du, dass Piko fertig ist? Vergleiche die beiden Wege. Was bleibt gleich?'}
  ];
  const lengths=[0,1,2,3,4,5];
  const unlocked=(q,gate)=>!!gate?.completed.includes(q.after)&&(!q.choice||gate.completed.includes('count'));
  const points=gate=>quests.reduce((n,q)=>n+(unlocked(q,gate)&&gate.harvest?.[q.id]?.solution?q.xp:0),0);
  const commands=['laufe','aufnehmen'];
  const count=q=>q.loop==='for';
  const paths=q=>q.choice?[4,5]:count(q)?[3]:lengths;
  const empty=q=>({code:'',plan:[],mode:'python',length:q.choice?4:count(q)?3:2,head:'',...(q.choice?{kind:''}:{})});
  const kind=(q,d)=>q.choice?d.kind:q.loop;
  function validHead(q,d){
    const type=kind(q,d);
    if(q.choice&&!['','for','while'].includes(type))return false;
    if(d.head==='')return true;
    if(!type||typeof d.head!=='string')return false;
    if(type==='for')return /^[1-5]$/.test(d.head);
    return ['free','blocked'].includes(d.head)||!!q.choice&&/^under[1-5]$/.test(d.head);
  }
  function source(q,d){
    if(d.mode==='python')return d.code;
    const type=kind(q,d);
    if(!type)throw Error('Wähle eine Schleife für deinen Plan.');
    if(!d.head)throw Error(type==='for'?'Wähle die Anzahl der Runden.':'Wähle die Bedingung für die Schleife.');
    if(!d.plan.length)throw Error('Füge die Schritte für eine Runde ein.');
    const condition=d.head.startsWith('under')?'im_rucksack() < '+d.head.at(-1):(d.head==='blocked'?'not ':'')+'weg_frei()';
    const header=type==='for'?'for i in range('+d.head+'):':'while '+condition+':';
    return [header,...d.plan.map(c=>'    '+c+'()')].join('\n');
  }
  function map(q,n){
    if(q.choice)return ['T..T..T','.T..T..',n===4?'PFBFBT.':'PBFBFFT','..T..T.'];
    const row='P'+(count(q)?'F':'B').repeat(n)+'T';
    return ['.T..T..','...T..T',row.padEnd(7,'.'),'.T...T.'];
  }
  function trace(q,code,n,compile){
    const w=ForestBonus.create({map:map(q,n)});
    if(q.choice&&/^\s*(?:for i in range\(\.\.\.\)|while \.\.\.)\s*:/m.test(code))
      throw Error('Ersetze die drei Punkte im Schleifenkopf. Was bestimmt das Ende deiner Schleife?');
    const steps=compile(code,w,[...commands,'for',...(!count(q)?['while']:[]),...(q.choice?['im_rucksack']:[])]);
    if(steps.length>ForestBonus.maxSteps)throw Error('Zu viele Schritte. Prüfe, wann die Schleife endet.');
    return steps;
  }
  function issue(q,steps,n,action){
    const world=ForestBonus.create({map:map(q,n)});
    const counted=count(q);
    const loopStep=s=>q.choice?['for','while'].includes(s.kind):s.kind===q.loop;
    if(!steps.some(loopStep)){
      if(q.choice)return 'Finde die Schritte, die sich wiederholen. Fasse sie in einer Schleife zusammen.';
      return counted?'Wiederhole das Sammeln mit for.':'Prüfe mit while vor jeder Runde, ob der Weg frei ist.';
    }
    let round=0;
    const gathered=new Set();
    for(const s of steps){
      if(loopStep(s))round++;
      if(!s.c)continue;
      if(q.choice){
        if(!s.repeated&&!s.inWhile)return 'Laufen und Aufnehmen gehören in deine Schleife.';
      }else if(counted?!s.repeated:!s.inWhile)return 'Rücke Laufen und Aufnehmen in die '+q.loop+'-Schleife ein.';
      const problem=ForestBonus.move(world,s.c,action,q);
      if(problem)return problem;
      if(s.c==='aufnehmen')gathered.add(round);
    }
    if(q.choice){
      if(world.packed.length>4)return 'Der fünfte Vorrat gehört den Waldtieren. Wann soll Piko aufhören?';
      if(world.packed.length<4)return 'Im Rucksack sind '+world.packed.length+' von 4 Vorräten. Prüfe deinen Ablauf.';
      if(world.x!==4)return 'Vier Vorräte sind eingepackt. Bleib beim vierten stehen.';
    }
    const missing=q.choice?0:n-world.b[q.item];
    if(missing)return (counted?'Kakis':'Bündel')+' im Rucksack: '+world.b[q.item]+' von '+n+'. '+(counted?'Prüfe die Anzahl der Runden.':'Wann endet deine Schleife?');
    if(n>1&&gathered.size<2)return 'Wiederhole das Sammeln in mehreren Runden. Welche Schritte gehören in eine Runde?';
    return '';
  }
  // Sichtbarer Fall zuerst. Erfolgreich ist nur ein und dasselbe Programm für alle Wege.
  function verify(q,code,length,compile,action,visible){
    for(const n of new Set([length,...paths(q)])){
      let error;
      try{error=issue(q,n===length&&visible?visible:trace(q,code,n,compile),n,action);}
      catch(e){error=e.message;}
      if(error)return {error,length:n};
    }
    return null;
  }
  function read(gate,data,compile,action){
    const check=ok=>{if(!ok)throw Error('Ungültige Sammelrunde.');};
    check(data&&typeof data==='object'&&!Array.isArray(data));
    const saved={};
    for(const [id,d] of Object.entries(data)){
      const q=quests.find(q=>q.id===id);
      check(q&&unlocked(q,gate)&&d&&typeof d.code==='string'&&d.code.length<=4096);
      check(['python','plan'].includes(d.mode)&&Array.isArray(d.plan)&&d.plan.length<=24&&d.plan.every(c=>commands.includes(c)));
      check(validHead(q,d)&&paths(q).includes(d.length));
      saved[id]={code:d.code,mode:d.mode,head:d.head,length:d.length,plan:d.plan.slice()};
      if(q.choice)saved[id].kind=d.kind;
      if(d.solution!==undefined){
        check(typeof d.solution==='string'&&d.solution.length<=4096&&!verify(q,d.solution,d.length,compile,action));
        saved[id].solution=d.solution;
      }
    }
    return saved;
  }
  return {quests,lengths,paths,kind,commands,unlocked,points,source,empty,map,trace,verify,read};
})();
if(typeof module!=='undefined')module.exports={...ForestBonus,Harvest};

// Separate Entwürfe und Vorschau. Die Hauptwelt wird beim Öffnen nur pausiert.
function openForest({village,gate,action,compile,loops,save}){
  const harvest=!!gate,place=gate||village;
  const {quests,unlocked,points}=harvest?Harvest:ForestBonus;
  const {maxSteps,create,move,result}=ForestBonus;
  const verbs={...ForestBonus.verbs};
  const commands=q=>harvest?Harvest.commands.slice():ForestBonus.commands(q);
  const h=id=>document.getElementById('harvest-'+id);
  const el=id=>document.getElementById('forest-'+id);
  const dialog=document.getElementById('forest'),map=el('map'),editor=el('code'),rows=el('rows');
  const data=place[harvest?'harvest':'forest']??={};
  const available=quests.filter(q=>unlocked(q,place));
  const title=harvest?'Sammelrunde':'Waldschätze';
  dialog.classList.toggle('harvest',harvest);
  el('title').textContent=title;
  dialog.querySelector('.forest-head img').src='ressources/graphics/spiel/objekte/'+(harvest?'rucksack':'kompass')+'.png';
  el('close').setAttribute('aria-label',title+' schließen');
  el('picks').setAttribute('aria-label',harvest?'Sammelquest auswählen':'Schatz auswählen');
  editor.setAttribute('aria-label',harvest?'Python für die Sammelrunde':'Python für den Waldschatz');
  h('bag').hidden=!harvest;
  const images='ressources/graphics/spiel/';
  const titles={laterne:'Laterne',feder:'Feder',glocke:'Glocke'};
  const dirs=['oben','rechts','unten','links'];
  const button=(label,click)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;return b;
  };
  function picture(path,alt){
    const img=new Image();img.alt=alt;
    img.onerror=()=>{img.hidden=true;if(alt)img.after(document.createTextNode(alt));};
    img.src=images+path+'.png';return img;
  }
  let quest,draft,world,piko,steps,pc,timer;
  function message(text,kind=''){
    h('example').hidden=true;
    const note=el('note');note.textContent=text;note.className=kind;
    if(text&&dialog.open&&note.getBoundingClientRect().bottom>dialog.getBoundingClientRect().bottom)
      dialog.scrollTop=dialog.scrollHeight;
  }
  function tabs(){
    el('total').textContent=points(place)+' / '+quests.reduce((n,q)=>n+q.xp,0)+' XP';
    el('picks').replaceChildren();
    for(const q of quests){
      const locked=!available.includes(q),solved=!!data[q.id]?.solution;
      const b=button('',()=>choose(q));
      b.id='pick-'+q.id;
      const caption=document.createElement('span');
      caption.textContent=locked?(q.choice?'Nach beiden Torquests':'Nach „'+q.unlock+'“'):(solved?'✓ ':'+')+q.xp+' XP';
      b.append(picture('objekte/'+(q.item||q.id),''));
      if(harvest){
        const badge=document.createElement('strong');badge.textContent=q.choice?'Picknick':q.loop;b.append(badge);
      }
      b.append(caption);
      b.disabled=locked;b.classList.toggle('earned',solved);
      b.setAttribute('aria-pressed',String(quest===q));
      b.setAttribute('aria-label',(q.choice?q.title:q.loop?q.title+' · '+q.loop:titles[q.id])+' · '+(solved?'Gefunden · ':'')+caption.textContent);
      el('picks').append(b);
    }
  }
  // Kurzer Transfer ohne Punkte. Beide Schleifen müssen bereits bekannt sein.
  function compare(){
    const quiz=h('quiz');
    quiz.open=false;
    quiz.hidden=!harvest||available.length<2;
    if(quiz.hidden)return;
    const questions=[
      ['Piko füllt genau vier Körbe. Welche Schleife passt zur festen Anzahl?', 'for',
        'Die vier Runden stehen vor dem Start fest.','Was weißt du schon vor dem ersten Korb?'],
      ['Piko pflückt Kakis, solange noch welche am Baum hängen. Die Anzahl ist unbekannt.', 'while',
        'Vor jeder Runde prüft Piko, ob noch eine Kaki am Baum hängt.','Welche Frage muss Piko vor jeder Runde stellen?'],
      ['Piko wartet, solange es regnet. Vielleicht scheint schon die Sonne.', 'while',
        'Bei Sonnenschein ist die Bedingung sofort falsch. Piko wartet kein einziges Mal.','Kann Piko vorher wissen, wie lange es regnet?'],
      ['Für jedes von fünf Kindern legt Piko eine Kaki auf den Tisch.', 'for',
        'Fünf Kinder bedeuten hier fünf Durchläufe.','Wie viele Kakis braucht Piko insgesamt?']
    ];
    let i=0;
    const ask=()=>{
      h('question').textContent=(i+1)+'/'+questions.length+' · '+questions[i][0];
      h('reply').textContent='';h('next').hidden=true;
      h('next').textContent=i===questions.length-1?'Nochmal':'Weiter →';
    };
    for(const choice of ['for','while'])h(choice).onclick=()=>{
      const [,answer,why,hint]=questions[i],right=choice===answer;
      h('reply').textContent=right?'✓ '+why:hint;
      h('reply').className=right?'right':'again';
      h('next').hidden=!right;
      h('reply').scrollIntoView({block:'nearest'});
    };
    h('next').onclick=()=>{i=(i+1)%questions.length;ask();h('for').focus();};
    quiz.ontoggle=()=>{if(quiz.open&&dialog.open){pause();quiz.scrollIntoView({block:'nearest'});}};
    ask();
  }
  compare();
  function inventory(){
    const n=quest.choice?world.packed.length:world.b[quest.item];
    const slots=h('slots');
    for(let i=0;i<5;i++){
      const slot=slots.children[i];
      if(i<n&&!slot.firstChild)slot.append(picture('objekte/'+(quest.choice?world.packed[i]:quest.item),'✓'));
      if(i>=n)slot.replaceChildren();
    }
    if(quest.choice){
      h('amount').textContent=n+' / 4';
      h('amount').setAttribute('aria-label','Rucksack mit '+world.b.frucht+' Kakis und '+world.b.bambus+' Bambusbündeln');
      el('state').textContent='Kakis · '+world.b.frucht+'　Bambus · '+world.b.bambus;
      return;
    }
    h('amount').removeAttribute('aria-label');
    const label=quest.item==='frucht'?(n===1?'Kaki':'Kakis'):'Bündel';
    h('amount').textContent=n+' '+label;
    if(quest.loop==='for'&&pc>0)return;
    el('state').textContent=quest.loop==='for'?'Ziel · 3 Kakis':
      'Weg frei? '+(world.o[(world.x+1)+','+world.y]==='baum'?'Nein':'Ja');
  }
  function position(){
    const {x,y,d}=world;
    piko.style.left=x*100/world.w+'%';piko.style.top=y*100/world.h+'%';
    piko.src=images+'piko/'+['piko-ruecken','piko-seite','piko-spielfigur','piko-seite'][d]+'.png';
    piko.classList.toggle('left',d===3);
    const status='Piko schaut nach '+dirs[d]+'.'+(quest.id==='glocke'?' · Bambus '+world.b.bambus+'/2':'');
    if(!harvest)el('state').textContent='Blick nach '+dirs[d]+(quest.id==='glocke'?' · Bambus '+world.b.bambus+'/2':'');
    if(harvest)inventory();
    const desc=['Piko in Spalte '+(x+1)+', Zeile '+(y+1)+'. '+status];
    for(const cell of map.querySelectorAll('.forest-cell')){
      const {col,row}=cell.dataset;
      const here=x===Number(col)&&y===Number(row);
      cell.classList.toggle('here',here);
      if(here)cell.classList.add('visited');
      if(cell.classList.contains('bundle')&&!world.o[col+','+row]){
        cell.replaceChildren();cell.classList.remove('bundle');cell.title='';
      }
      if(cell.title)desc.push(cell.title+' in Spalte '+(+col+1)+', Zeile '+(+row+1));
    }
    map.setAttribute('aria-label',desc.join('. '));
  }
  function board(){
    const layout=harvest?Harvest.map(quest,draft.length):quest.map;
    world=create({map:layout});map.replaceChildren();
    if(harvest)h('slots').replaceChildren(...Harvest.lengths.slice(1).map(()=>document.createElement('span')));
    layout.forEach((row,y)=>[...row].forEach((ch,x)=>{
      const cell=document.createElement('div');
      cell.className='forest-cell';cell.dataset.col=x;cell.dataset.row=y;
      if(ch==='T'){
        const fir=(x+y)%2;
        cell.title=fir?'Tanne':'Baum';cell.append(picture('welt/'+(fir?'tanne':'baum'),'🌳'));
      }else if(ch==='F'){
        cell.title='Kaki';cell.classList.add('bundle');cell.append(picture('objekte/frucht','●'));
      }else if(ch==='B'){
        cell.title='Bambus';cell.classList.add('bundle');cell.append(picture('objekte/bambus','🎋'));
      }else if(ch==='*'){
        cell.title=titles[quest.id];cell.classList.add('target');
        cell.append(picture('objekte/'+quest.id,'★'));
      }
      map.append(cell);
    }));
    piko=picture('piko/piko-seite','🐾');piko.id='forest-piko';map.append(piko);position();
  }
  function pause(){
    clearInterval(timer);timer=null;el('play').textContent='▶ Start';
  }
  function reset(){
    pause();steps=null;pc=0;map.classList.remove('won');
    rows.querySelector('.active')?.classList.remove('active');
    h('header').classList.remove('active');
    editor.classList.remove('tracing');board();
    message(draft.solution?(harvest?'✓ Geschafft. Probiere eine andere Lösung!':'✓ Schatz gefunden. Probiere einen anderen Weg!'):'');
  }
  function change(){
    if(steps)reset();else message('');
    save();
  }
  function configureLoop(){
    const type=Harvest.kind(quest,draft),counted=type==='for';
    const picker=h('kind');
    picker.hidden=!quest.choice;
    picker.value=quest.choice?type:'';
    picker.onchange=()=>{draft.kind=picker.value;draft.head='';change();configureLoop();drawRows();};
    const [start,end]=h('header').querySelectorAll('span');
    start.textContent=quest.choice?'':counted?'Wiederhole':'Solange';
    end.textContent=counted?'mal':'';
    const choices=counted?Harvest.lengths.slice(1).map(n=>new Option(String(n),String(n))):
      [new Option('der Weg frei ist','free'),new Option('der Weg versperrt ist','blocked')];
    if(quest.choice&&type==='while'){
      for(const n of Harvest.lengths.slice(1))choices.push(new Option('im Rucksack weniger als '+n+' sind','under'+n));
    }
    const choice=h('select');
    choice.hidden=!type;
    choice.replaceChildren(new Option(counted?'Wie oft?':'Wann?',''),...choices);
    choice.value=draft.head;
    choice.onchange=()=>{draft.head=choice.value;change();};
    h('length').setAttribute('aria-label',quest.choice?'Weg zum Picknick':'Länge des Bambuswegs');
    h('length').replaceChildren(...Harvest.paths(quest).map(n=>new Option(quest.choice?(n===4?'A':'B'):n+(n===1?' Feld':' Felder'),String(n))));
    h('length').value=String(draft.length);
    h('length').onchange=()=>{draft.length=Number(h('length').value);reset();save();};
  }
  function drawRows(){
    rows.replaceChildren();
    if(!draft.plan.length)rows.textContent=quest.choice&&!draft.kind?'Welche Schleife passt zu deinem Plan?':'Wähle oben den ersten Schritt.';
    draft.plan.forEach((cmd,i)=>{
      const row=document.createElement('div');
      const remove=button('×',()=>{
        draft.plan.splice(i,1);change();drawRows();
        (rows.children[Math.min(i,draft.plan.length-1)]?.lastChild||el('actions').firstChild).focus();
      });
      remove.setAttribute('aria-label','Schritt '+(i+1)+' entfernen');
      row.append(verbs[cmd],remove);rows.append(row);
    });
  }
  function add(cmd){
    if(draft.mode==='plan'){
      const limit=harvest?24:maxSteps;
      if(draft.plan.length>=limit)return message('Dein Plan hat schon '+limit+' Schritte.');
      draft.plan.push(cmd);change();drawRows();rows.scrollTop=rows.scrollHeight;
    }else{
      const header=cmd==='for'||cmd==='while';
      const sample=quest.choice?'...':cmd==='for'?'2':'weg_frei()';
      const text=header?(cmd==='for'?'for i in range('+sample+'):':'while '+sample+':'):cmd+'()';
      const indent=harvest&&!header&&editor.value.trim()&&!/\n +$/.test(editor.value)?'    ':'';
      const addition=(editor.value&&!/\n *$/.test(editor.value)?'\n':'')+indent+text+'\n';
      if(editor.value.length+addition.length>editor.maxLength)return message('Der Editor ist voll.');
      editor.value+=addition;editor.oninput();editor.scrollTop=editor.scrollHeight;
      if(header){const at=editor.value.lastIndexOf(sample);editor.focus();editor.setSelectionRange(at,at+sample.length);}
    }
  }
  function mode(name){
    draft.mode=name;reset();
    const python=name==='python';
    editor.hidden=!python;rows.hidden=python;
    for(const id of ['python','plan'])el(id).setAttribute('aria-pressed',String(id===name));
    h('header').hidden=!harvest||python;
    const labels={laufe:'Vorwärts',drehe_links:'Linksdrehung',aufnehmen:'Aufnehmen'};
    el('actions').replaceChildren(...commands(quest).map(cmd=>button(python?cmd+'()':labels[cmd],()=>add(cmd))));
    if(quest.choice&&python){
      const insert=document.createElement('select');
      insert.id='harvest-insert';insert.setAttribute('aria-label','Schleife einfügen');
      insert.append(new Option('Schleife …',''),new Option('for …','for'),new Option('while …','while'));
      insert.onchange=()=>{if(insert.value)add(insert.value);insert.value='';};
      el('actions').prepend(insert);
    }else if(harvest&&python)el('actions').prepend(button(quest.loop+' …',()=>add(quest.loop)));
    drawRows();
  }
  function choose(q){
    const focus=el('picks').contains(document.activeElement);
    quest=q;
    h('quiz').open=false;
    draft=data[q.id]??=harvest?Harvest.empty(q):{code:'',plan:[],mode:'python'};
    h('path').hidden=!q.choice&&q.loop!=='while';
    h('quiz').hidden=!harvest||available.length<2||!!q.choice;
    if(harvest){
      verbs.aufnehmen=q.choice?'Nimm den Vorrat auf':q.item==='frucht'?'Nimm eine Kaki auf':'Nimm ein Bündel auf';
      configureLoop();
    }
    tabs();el('name').textContent=q.title;el('task').textContent=q.goal;
    el('tip').open=false;el('tip').querySelector('p').textContent=q.hint+(q.choice?' im_rucksack() zählt alle Vorräte. weg_frei() prüft das nächste Feld.':'');
    editor.value=draft.code;editor.scrollTop=0;mode(draft.mode);
    if(focus)document.getElementById('pick-'+q.id).focus({preventScroll:true});
  }
  function highlight(line){
    if(draft.mode==='plan'){
      rows.querySelector('.active')?.classList.remove('active');
      h('header').classList.toggle('active',harvest&&line===1);
      if(harvest&&line===1){rows.scrollTop=0;return;}
      const row=rows.children[line-(harvest?2:1)];row.classList.add('active');
      rows.scrollTop=Math.max(0,row.offsetTop-rows.clientHeight/2);
    }else{
      editor.classList.add('tracing');editor.style.setProperty('--forest-line',line-1);
      editor.scrollTop=Math.max(0,(line-3)*parseFloat(getComputedStyle(editor).lineHeight));
    }
  }
  function tick(){
    if(!dialog.open){pause();return;}
    const st=steps[pc++];
    highlight(st.line);
    const error=st.c&&move(world,st.c,action,quest);
    position();
    if(error){pause();pc=steps.length;message('Zeile '+st.line+' · '+error,'issue');return;}
    if(harvest&&!quest.choice&&st.kind==='for')el('state').textContent=st.msg;
    if(pc<steps.length){
      const what=harvest&&draft.mode==='plan'&&st.kind==='while'?'Bedingung erfüllt. Die Runde beginnt.':verbs[st.c]||st.output||st.msg;
      message('Schritt '+pc+' · '+what);return;
    }
    pause();
    if(harvest){finishHarvest();return;}
    const issue=result(world);
    if(issue){message(issue,'issue');return;}
    const first=!draft.solution;
    if(first){
      draft.solution=steps.filter(s=>s.c).map(s=>s.c);
      tabs();save();
    }
    map.classList.add('won');
    const reward=points(village)===30?'Alle drei Schätze gefunden!':titles[quest.id]+' gefunden!';
    message(first?'✓ '+reward+' +'+quest.xp+' XP':'✓ Ziel erreicht! Du hast die XP schon erhalten.','success');
  }
  function finishHarvest(){
    const code=Harvest.source(quest,draft);
    const issue=Harvest.verify(quest,code,draft.length,compile,action,steps);
    if(issue){
      const other=issue.length!==draft.length;
      const path=quest.choice?'Weg '+(issue.length===4?'A':'B'):issue.length+(issue.length===1?' Feld':' Felder');
      message((other?(quest.choice?'':'Weglänge ')+path+' · ':'')+issue.error,'issue');
      if(other){
        h('example').textContent=path+' ausprobieren';
        h('example').hidden=false;
        h('example').onclick=()=>{h('length').value=String(issue.length);h('length').onchange();el('step').focus();};
      }
      return;
    }
    const first=!draft.solution;
    if(first){draft.solution=code;tabs();save();}
    map.classList.add('won');
    if(quest.loop==='while'&&steps.at(-1)?.kind==='while'&&draft.mode==='python')
      el('state').textContent=steps.at(-1).msg;
    const lesson=quest.choice?'Beide Wege geschafft! Vier Vorräte für das Picknick. Woran erkennt deine Schleife, wann sie aufhören soll?':
      quest.loop==='for'?'3 Kakis gesammelt! Bei for stand die Anzahl der Runden vorher fest.':
      'Alle 6 Wege geschafft! while prüft vor jeder Runde. Direkt vor dem Baum läuft der Block kein einziges Mal.';
    message('✓ '+lesson+(first?' +'+quest.xp+' XP':''),'success');
  }
  function run(single){
    if(timer){pause();if(!single)return;}
    h('quiz').open=false;
    if(!steps||pc===steps.length){
      reset();
      try{
        const allowed=commands(quest);
        if(loops)allowed.push('for');
        const lineList=harvest?Harvest.trace(quest,Harvest.source(quest,draft),draft.length,compile):
          draft.mode==='python'?compile(draft.code,world,allowed):
          draft.plan.map((c,i)=>({c,line:i+1}));
        if(!lineList.length)return message('Füge zuerst einen Schritt ein.');
        if(lineList.length>maxSteps)return message('Kürze deinen Weg auf höchstens '+maxSteps+' Schritte.','issue');
        steps=lineList;
      }catch(e){
        message(e.message.replace('Nutze die Befehle unter „Befehle und Sensoren“.','Nutze die Befehle über dem Editor.'),'issue');
        return;
      }
    }
    if(!single){el('play').textContent='Ⅱ Pause';timer=setInterval(tick,420);}
    tick();
  }
  editor.oninput=()=>{draft.code=editor.value;change();};
  for(const name of ['plan','python'])el(name).onclick=()=>{if(draft.mode!==name){mode(name);save();}};
  el('reset').onclick=reset;
  el('step').onclick=()=>run(true);
  el('play').onclick=()=>run(false);
  el('close').onclick=()=>dialog.close();
  dialog.onclose=pause;
  choose(available.find(q=>!data[q.id]?.solution)||available[0]);
  dialog.showModal();dialog.scrollTop=0;
}
