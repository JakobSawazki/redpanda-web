'use strict';
// Jede Quest nutzt dieselbe Python-Laufzeit wie die Welt. Keine Auswertung per eval.
const Voice=(()=>{
  const py=typeof module==='undefined'?LernPython:require('./python.js');
  const pantry=typeof module==='undefined'?Pantry:require('./pantry.js');
  const tasks={
    supply:{title:'Pikos Vorrat',text:'Merke dir 8 Bündel in der Variablen bambus. Lass Piko den gespeicherten Wert sagen.',
      help:['Welcher Name soll für den Vorrat stehen?','bambus = …\nprint(…)','punkte = 12\nprint(punkte)']},
    gift:{title:'Drei verschenkt',text:'In bambus liegen schon 8 Bündel. Piko gibt 3 ab. Berechne mit bambus den Rest und gib ihn aus.',
      predict:'Was sagt Piko bei print("8 - 3") und was bei print(8 - 3)?',
      help:['Wird der Vorrat größer oder kleiner?','rest = bambus … 3\nprint(…)','zeit = 20\nfrei = zeit - 7\nprint(frei)']},
    ask:{title:'Piko fragt',text:'Frage mit input() nach einem Fantasienamen. Begrüße die Person mit diesem Namen.',
      prompt:'Welchen Fantasienamen soll ich begrüßen?',
      help:['Woher bekommt dein Programm die Antwort?','name = …()\nprint("Hallo", …)','ort = input("Reiseziel? ")\nprint("Reise nach", ort)']},
    plusOne:{title:'Aus Text wird Zahl',text:'Frage nach einer Menge. Wandle sie mit int() in eine Zahl um und gib ein Bündel mehr aus.',
      prompt:'Wie viele Bündel sind es?',predict:'Was passiert bei input() + 1?',
      help:['Kannst du zu einem Text eine Zahl addieren?','menge = int(…)\nprint(… + …)','tage = int(input())\nprint(tage * 24)']}
  };
  const ids=Object.keys(tasks);
  function read(data,legacy=false){
    const drafts={};
    if(data!==undefined&&(!data||typeof data.legacy!=='boolean'||!data.drafts||
      (data.active!==null&&!ids.includes(data.active))))throw Error('Ungültige Sprechquest.');
    for(const id of ids){
      const d=data?.drafts[id]??{code:'',plan:[]};
      const {code,plan}=pantry.read({...pantry.starter(),code:d.code,plan:d.plan});
      drafts[id]={code,plan};
    }
    return {legacy:data?.legacy??legacy,active:data?.active??null,drafts};
  }
  function source(plan){
    return plan.map(({kind,name,expr})=>kind==='output'?'print('+expr+')':
      name+' = '+(kind==='input'?'input()':expr)).join('\n');
  }
  // Probevorrat nur für die Initialisierung, niemals für eine Rechnung mit dem Vorrat.
  const options=(id,n=8)=>({maxSteps:300,initial:id==='gift'?{bambus:n}:{},
    firstAssignment:(key,v)=>key==='bambus'&&v===8?n:v});
  function message(error){
    if(error.art==='TypeError'&&/str/.test(error.message))return 'input() liefert Text. Wandle ihn vor dem Rechnen mit int() um.';
    return error instanceof py.Fehler?'Zeile '+error.line+': '+error.message:'Das Programm ist zu tief verschachtelt.';
  }
  function check(id,code,suggest=()=>{}){
    const ask=id==='ask',numeric=id==='plusOne';
    const cases=ask?['Mia','Ole','Jo']:numeric?[0,3,9]:[8,6,11];
    try{
      for(const value of cases){
        const events=[...py.run(code,{...options(id,ask||numeric?8:value),interactive:true,inputs:ask||numeric?[String(value)]:[]})];
        if(events.some(e=>e.art==='eingabe'))return 'Frage nur einmal mit input() nach einer Eingabe.';
        const rows=events.filter(e=>e.art==='ausgabe').map(e=>e.text);
        if(!rows.length)return 'Noch keine Ausgabe. Lass Piko mit print() sprechen.';
        if(ask){
          const text=rows.join(' ');
          if(!text.includes(value)||cases.some(other=>other!==value&&text.includes(other)))
            return 'Verwende den eingegebenen Namen „'+value+'“ in deiner Begrüßung.';
          if(!/\p{L}/u.test(text.replaceAll(value,'')))return 'Der Name ist da. Ergänze noch ein Wort als Gruß.';
          if(new RegExp('\\p{L}'+value+'|'+value+'\\p{L}','u').test(text))
            suggest('Mit einem Leerzeichen zwischen Gruß und Namen liest sich das noch besser.');
          continue;
        }
        if(id==='supply'&&!events.some(e=>e.art==='zuweisung'&&e.id==='bambus'&&e.global.bambus===value))
          return 'Speichere die Menge zuerst unter dem Namen bambus.';
        if(numeric&&!events.some(e=>e.art==='umwandlung'))return 'Wandle die Eingabe mit int() in eine Zahl um.';
        const want=numeric?value+1:id==='gift'?value-3:value;
        const result=pantry.numberResult(rows,want,id==='gift'?[value,3]:numeric?[value,1]:[value]);
        if(id==='gift'&&result.value===value+3)
          return 'Bei '+value+' Bündeln sagt Piko '+result.value+'. Wird der Vorrat beim Verschenken größer oder kleiner?';
        if(result.error||result.value!==want)return (numeric?'Eingabe ':'Startvorrat ')+value+': '+
          (result.error||'Piko sagt „'+rows.join(' ')+'“. Ändert sich deine Ausgabe mit der Menge?');
      }
      return '';
    }catch(error){return message(error);}
  }
  function mount(get,save,complete,mark=()=>{}){
    const el=name=>get('voice-'+name);
    let id,draft,iterator,auto=false,timer,planMode,tips,waiting=false,output=[];
    function note(text,error=false){
      el('note').classList.toggle('error',error);
      el('note').textContent=(error?'⚠ ':'')+text;
    }
    function pause(){clearTimeout(timer);auto=false;}
    function highlight(line,failed=false){
      mark(planMode?0:line,failed);
      Array.from(el('plan').children).forEach((row,i)=>row.classList.toggle('active',planMode&&i===line-1));
    }
    function reset(){
      pause();iterator=null;waiting=false;output=[];
      globalThis.PikoEffects?.gift();
      el('question').hidden=true;el('answer').value='';
      el('words').textContent=tasks[id].prompt?'Ich warte auf deinen Aufruf von input().':'Was soll ich sagen?';
      highlight(0);note('Bereit');
    }
    const program=plan=>plan?source(draft.plan):draft.code;
    function advance(answer){
      try{
        for(let event=iterator.next(answer);;event=iterator.next()){
          if(event.done){
            pause();iterator=null;
            if(id==='gift'){
              const result=pantry.numberResult(output,5,[8,3]);
              if(!result.error)globalThis.PikoEffects?.gift(result.value);
            }
            let tip='';
            const issue=check(id,program(planMode),text=>{tip=' '+text;});
            if(issue)return note(issue,true);
            if(planMode)return note('Der Plan passt. Schreibe jetzt das Python-Programm selbst.');
            note('✓ Geschafft!'+tip);complete(id);return;
          }
          const e=event.value;
          if(e.art==='zeile'||e.art==='umwandlung')continue;
          highlight(e.line);
          const where=(planMode?'Block ':'Zeile ')+e.line;
          if(e.art==='eingabe'){
            if(!tasks[id].prompt){pause();iterator=null;return note('Hier wird noch keine Eingabe gebraucht.',true);}
            waiting=true;el('words').textContent=e.prompt||tasks[id].prompt;
            el('question').hidden=false;el('answer').value='';el('answer').focus();
            return note(where+' · Antworte Piko in der Sprechblase.');
          }
          if(e.art==='ausgabe'){
            output.push(e.text);el('words').textContent=output.join('\n');
          }
          note(where+' · '+(e.art==='zuweisung'?e.id+' = '+py.text(e.global[e.id]??e.lokal?.[e.id]):e.art==='ausgabe'?'Ausgabe: '+e.text:e.art));
          if(auto)timer=setTimeout(()=>advance(),280);
          return;
        }
      }catch(error){pause();iterator=null;highlight(error.line||0,true);note(message(error),true);}
    }
    function start(plan,single){
      if(waiting&&plan===planMode){el('answer').focus();return;}
      if(!iterator||planMode!==plan){
        reset();planMode=plan;
        if(!program(plan).trim())return note(plan?'Füge einen Baustein hinzu.':'Schreibe zuerst deinen Code.',true);
        iterator=py.run(program(plan),{...options(id),interactive:true});
      }
      pause();auto=!single;advance();
    }
    el('question').onsubmit=e=>{
      e.preventDefault();if(!waiting)return;
      waiting=false;el('question').hidden=true;
      el(planMode?'next':'step').focus({preventScroll:true});advance(el('answer').value);
    };
    el('run').onclick=()=>start(false,false);el('step').onclick=()=>start(false,true);
    el('play').onclick=()=>start(true,false);el('next').onclick=()=>start(true,true);
    el('reset').onclick=reset;
    el('pause').onclick=()=>{pause();note(waiting?'Pausiert · Antworte Piko, dann gehe mit Schritt weiter.':'Pausiert');};
    el('compare').onclick=()=>{
      pause();
      const describe=plan=>check(id,program(plan))||'alle Fälle richtig';
      note('Python: '+describe(false)+' · Plan: '+describe(true));
    };
    el('hint').onclick=()=>{
      el('help').textContent=tasks[id].help[tips++];
      el('hint').textContent=tips===3?'Tipps schließen':'Nächster Tipp · '+(tips+1)+'/3';
      if(tips===4){tips=0;el('help').textContent='';el('hint').textContent='Tipp von Piko';}
    };
    el('code').oninput=()=>{draft.code=el('code').value;reset();save();};
    function draw(){
      el('plan').replaceChildren();el('add').disabled=draft.plan.length>=24;
      draft.plan.forEach((block,i)=>{
        const row=document.createElement('div');row.tabIndex=0;
        const field=key=>{
          const input=document.createElement('input');input.value=block[key];input.maxLength=key==='name'?32:128;
          input.placeholder=key==='name'?'Name':'Ausdruck';
          input.setAttribute('aria-label','Block '+(i+1)+' · '+input.placeholder);
          input.oninput=()=>{block[key]=input.value;reset();save();};row.append(input);
        };
        if(block.kind==='input')row.append('Eingabe: ');
        if(block.kind!=='output')field('name');
        if(block.kind==='set')row.append(' ← ');
        if(block.kind==='output')row.append('Ausgabe: ');
        if(block.kind!=='input')field('expr');
        const del=document.createElement('button');del.textContent='Entfernen';
        del.onclick=()=>{draft.plan.splice(i,1);draw();reset();save();el('add').focus();};
        row.append(del);el('plan').append(row);
      });
    }
    el('add').onclick=()=>{
      draft.plan.push({kind:el('kind').value,name:'',expr:''});draw();reset();save();
      el('plan').lastChild.querySelector('input').focus();
    };
    function show(next,data){
      get('lab').hidden=!!next;
      el('lab').hidden=el('tips').hidden=el('bubble').hidden=!next;
      if(!next){pause();id=null;globalThis.PikoEffects?.gift();return;}
      if(id===next&&draft===data.drafts[id])return;
      id=next;draft=data.drafts[id];tips=0;
      el('help').textContent='';el('hint').textContent='Tipp von Piko';
      el('predict').textContent=tasks[id].predict||'';
      el('code').value=draft.code;draw();reset();
    }
    return {show,pause,reset};
  }
  return {tasks,ids,read,source,options,message,check,mount};
})();
if(typeof module!=='undefined')module.exports=Voice;
