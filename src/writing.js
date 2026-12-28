'use strict';
// Schreibwerkstatt: kurze Programme mit leerem Editor. Die Prüfung vergleicht nur Ausgaben, nicht den Lösungsweg.
const Writing=(()=>{
  const kitchen=typeof module!=='undefined'?require('./pantry.js'):Pantry;
  const maxCode=4096;
  // Die bisherigen Beispiele bleiben vorn, auch für gespeicherte Einzelschritte.
  function interval(first,last,examples,expected){
    const values=new Set(examples);
    for(let i=first;i<=last;i++)values.add(i);
    return Array.from(values,n=>[[n],[expected(n)]]);
  }
  // cases: Eingaben und erwartete Zeilen. Eine Zahl darf in einem Satz stehen, ein Text muss genau stimmen.
  const tasks={
    sum:{
      title:'Doppelte Ernte',
      probe:{given:[6,7],want:[13],hint:'Zähle von sechs aus sieben Bündel weiter. Nebeneinandergeschriebene Ziffern wären Text.',why:'Aus 6 Bündeln morgens und 7 abends werden insgesamt 13.'},
      story:'Piko erntet morgens und abends Bambus. Lies beide Mengen als ganze Zahlen ein und gib aus, wie viele Bündel es zusammen sind.',
      cases:[[[3,4],[7]],[[10,5],[15]],[[0,8],[8]],[[12,0],[12]],[[25,17],[42]]],
      tips:['Zeichne zuerst ein kleines Struktogramm auf Papier: Was kommt hinein (Eingabe)? Was wird gerechnet (Verarbeitung)? Was kommt heraus (Ausgabe)?',
        'Du brauchst zwei Variablen, eine für morgens und eine für abends. Jede bekommt ihre eigene Eingabe.',
        'input() liefert Text. Erst int(input()) macht daraus eine Zahl zum Rechnen.'],
      hint:()=>'Kommen beide Eingaben in deiner Rechnung vor?'
    },
    climate:{
      title:'Was zieht Piko an?',
      probe:{given:[10],want:['Jacke'],hint:'Ist genau 10 schon unter 10? Prüfe den Anfang des zweiten Bereichs.',why:'10 gehört schon zum Bereich von 10 bis 24 Grad. Deshalb trägt Piko die Jacke.'},
      story:'Lies die Temperatur als ganze Zahl ein. Unter 10 Grad gib „Schal“ aus, von 10 bis 24 Grad „Jacke“ und ab 25 Grad „Hut“.',
      cases:interval(-5,40,[4,18,30,9,10,24,25,-3],n=>n<10?'Schal':n<25?'Jacke':'Hut'),
      shown:3,
      tips:['Zeichne einen Zahlenstrahl und markiere die drei Bereiche. Zu welchem Bereich gehören genau 10 und genau 25?',
        'Drei Fälle brauchen zwei Vergleiche. Was nach beiden Vergleichen übrig bleibt, ist der dritte Fall.',
        'Mit if prüfst du den ersten Fall, mit elif den zweiten. else übernimmt den Rest.'],
      hint(got,want,given){
        if(got.length>1)return 'Es soll genau eine Ausgabe geben. Mehrere if nacheinander werden alle geprüft, elif nur, wenn vorher nichts gepasst hat.';
        if([9,10,24,25].includes(given[0]))return 'Hier liegt eine Grenze. Prüfe, ob du < oder <= brauchst.';
      }
    },
    countdown:{
      title:'Countdown am Waldtor',
      probe:{given:[2],want:[2,1,'Los!'],hint:'Beginne mit der Startzahl. Nach der 1 kommt keine 0, sondern der Startschuss. Schreibe jede Ausgabe in eine eigene Zeile.',why:'Die Schleife liefert 2 und 1. Erst danach erscheint einmal „Los!“.'},
      story:'Lies eine Startzahl ein. Zähle in einzelnen Zeilen bis 1 herunter und gib danach „Los!“ aus. Bei 0 erscheint nur „Los!“.',
      cases:[[[3],[3,2,1,'Los!']],[[1],[1,'Los!']],[[0],['Los!']],[[5],[5,4,3,2,1,'Los!']]],
      shown:2,
      tips:['Welche Anweisung wiederholt sich? Welche kommt genau einmal, ganz am Ende?',
        'Eine Variable merkt sich die aktuelle Zahl. Was passiert mit ihr nach jeder Ausgabe?',
        'Mit while brauchst du eine Bedingung, die bei 0 falsch wird. Mit for kann range(start, ende, -1) rückwärts zählen. Der Endwert selbst gehört nicht mehr dazu.'],
      hint(got,want){
        if(got.filter(row=>row==='Los!').length>1)return '„Los!“ erscheint mehrmals. Schau auf die Einrückung: Steht diese Ausgabe noch in der Schleife?';
        if(!got.includes('Los!'))return 'Am Ende fehlt die Ausgabe „Los!“.';
        if(numbers(got.at(-2)).includes('0'))return 'Die 0 soll nicht erscheinen. Wann muss deine Schleife enden?';
        if(want.length>1&&!numbers(got[0]).includes(String(want[0])))return 'Der Countdown startet nicht bei der eingegebenen Zahl. Was passiert zuerst: ausgeben oder herunterzählen?';
      }
    },
    baskets:{
      title:'Volle Körbe',
      probe:{given:[2,3,4,0],want:[9],hint:'Merke dir nach jedem Korb die neue Summe. Gib nur den letzten Stand an.',why:'Die Summe wächst von 2 auf 5 und dann auf 9. Die 0 beendet die Eingabe.'},
      story:'Piko bringt nacheinander mehrere Körbe. Lies immer wieder die Anzahl der Bündel ein, bis 0 eingegeben wird. Gib dann einmal die Summe aus.',
      cases:[[[4,6,0],[10]],[[5,0],[5]],[[0],[0]],[[2,2,2,2,0],[8]],[[7,1,9,0],[17]]],
      shown:2,
      eof:'Nach der letzten Eingabe kommt nichts mehr. Endet deine Schleife, sobald 0 eingegeben wurde?',
      tips:['Du weißt vorher nicht, wie viele Körbe kommen. Welche Schleife passt dazu?',
        'Eine Variable für die Summe startet bei 0. Jeder Korb kommt dazu.',
        'In der Schleife gibt es zwei Aufgaben: den Korb zur Summe addieren und den nächsten Korb einlesen. Überlege die Reihenfolge.'],
      hint(got){
        if(got.length>1)return 'Die Summe soll nur einmal erscheinen. Schau auf die Einrückung: Steht die Ausgabe noch in der Schleife?';
        return 'Zählt jeder Korb genau einmal, auch der erste und der letzte?';
      }
    },
    crates:{
      title:'Volle Kisten',
      probe:{given:[17],want:[2],hint:'Packe immer sechs Kakis zusammen. Zählt eine angefangene Kiste mit?',why:'Zwei Kisten enthalten 12 Kakis. Die übrigen 5 reichen nicht für eine dritte volle Kiste.'},
      story:'In eine Kiste passen 6 Kakis. Schreibe eine Funktion kisten(menge), die zurückgibt, wie viele Kisten ganz voll werden. Der Test ruft deine Funktion selbst auf.',
      call:'kisten',
      cases:interval(0,60,[14,6,5,0,12,59],n=>Math.floor(n/6)),
      shown:3,
      tips:['Was bekommt die Funktion hinein, was gibt sie zurück? Rechne 14 Kakis zuerst im Kopf durch.',
        'Der Kopf der Funktion beginnt mit def, danach folgen Name, Parameter in Klammern und ein Doppelpunkt.',
        'Der Operator // teilt ganzzahlig: 7 // 2 ergibt 3. Mit return gibst du das Ergebnis zurück.'],
      hint(got){
        if(got.at(-1)==='None')return 'Deine Funktion gibt nichts zurück. print() zeigt einen Wert nur an, return gibt ihn an den Aufruf zurück.';
        return 'Zählen nur ganz volle Kisten? Rechne mit genau 6 Kakis je Kiste.';
      }
    }
  };
  const ids=Object.keys(tasks);
  const numbers=row=>String(row??'').match(/-?\d+/g)||[];
  const starter=()=>Object.fromEntries(ids.map(id=>[id,'']));
  // Unbekannte Felder und zu lange Texte machen einen Spielstand ungültig.
  function read(data){
    if(data===undefined)return starter();
    if(!data||typeof data!=='object'||Array.isArray(data)||
      !Object.entries(data).every(([id,code])=>ids.includes(id)&&typeof code==='string'&&code.length<=maxCode))
      throw Error('Ungültiger RedPanda-Spielstand.');
    return {...starter(),...data};
  }
  // Freie Eingabe zum Ausprobieren: ganze Zahlen, durch Komma oder Leerzeichen getrennt.
  function readInputs(id,text){
    const parts=text.trim()?text.trim().split(/[\s,;]+/).filter(Boolean):[];
    if(parts.length>20||!parts.every(part=>/^-?\d{1,6}$/.test(part)))return {error:'Trage ganze Zahlen ein und trenne sie mit Komma.'};
    if(tasks[id].call&&parts.length!==1)return {error:'Trage genau eine Menge ein.'};
    return {values:parts.map(Number)};
  }
  function readResume(marker){
    if(!marker)return;
    const {id,input,index,reference}=marker;
    if(!ids.includes(id)||typeof input!=='string'||input.length>80||readInputs(id,input).error||
       !Number.isInteger(index)||index<0||index>1000)return;
    return {id,input,index,...(['case','probe'].includes(reference)?{reference}:{})};
  }
  const callOf=(id,given)=>tasks[id].call+'('+given.join(', ')+')';
  function trace(id,code,given){
    const task=tasks[id];
    if(!code.trim())return {steps:[],outputs:[],error:'Der Editor ist noch leer. Schreibe deine erste Zeile oder hol dir einen Tipp.'};
    if(!task.call){
      const run=kitchen.pythonTrace(code,given);
      if(run.end)run.error=task.eof||'Dein Programm liest mehr Zahlen ein, als vorgesehen sind.';
      return run;
    }
    // Erst das eigene Programm allein, damit Fehler nicht der Testzeile zugeschrieben werden.
    const own=kitchen.pythonTrace(code,[]);
    if(own.error)return {...own,error:own.end?'Hier brauchst du kein input(). Die Menge kommt als Parameter in die Funktion.':own.error};
    if(!new RegExp('^def +'+task.call+'\\b','m').test(code))return {...own,error:'Es fehlt die Funktion '+task.call+'(menge). Beginne mit def.'};
    const run=kitchen.pythonTrace(code+'\nprint('+callOf(id,given)+')',[]);
    const last=code.split(/\r?\n/).length;
    for(const step of run.steps)step.test=step.line>last;
    if(run.line>last)delete run.line;
    if(run.end)run.error='Hier brauchst du kein input(). Die Menge kommt als Parameter in die Funktion.';
    return {...run,before:own.outputs.length};
  }
  const loose=text=>text.toLowerCase().replace(/[^a-zäöüß]/g,'');
  const resultOf=(row,want)=>typeof want==='string'?{value:row.trim()}:
    /\d/.test(row)?kitchen.numberResult(row,want):{};
  // Keep the execution index, not just a line: loops can print from the same
  // line many times. Skip examples executed before the appended test call.
  function divergence(task,run,got,want){
    if(run.error)return;
    const prints=[];
    run.steps.forEach((s,i)=>{if(s.print!==undefined)prints.push(i);});
    const offset=run.before||0;
    if(task.call){
      const end=prints[offset];
      if(got.length>1)return end;
      if(got.length===1&&run.steps[end-1]?.returned)return end-1;
      // An implicit None has no return line. Never mark the hidden test call.
      return;
    }
    let n=0;
    while(n<got.length&&n<want.length&&resultOf(got[n],want[n]).value===want[n])n++;
    return prints[n];
  }
  function judge(id,run,given,want){
    const task=tasks[id];
    if(run.error)return run.error;
    const got=task.call?run.outputs.slice(run.before):run.outputs;
    if(task.call&&got.length===1&&run.steps.at(-1)?.returnType==='string')
      return 'Deine Funktion gibt Text zurück. Gib die Anzahl als ganze Zahl zurück, damit man damit weiterrechnen kann.';
    if(id==='sum'&&run.reads&&got.length&&!run.steps.rawInput){
      const answer=kitchen.numberResult(got,want[0],given);
      if(answer.error)return answer.error+' Wie verrechnest du beide Eingaben?';
      if(answer.value===want[0])return;
    }else if(got.length===want.length){
      const results=got.map((row,i)=>resultOf(row,want[i]));
      const issue=results.find(result=>result.error);
      if(issue)return issue.error+(id==='sum'?' Wie verrechnest du beide Eingaben?':'');
      if(results.every((result,i)=>result.value===want[i]))return;
    }
    if(!task.call&&!run.reads)return 'Dein Programm liest noch nichts ein. Nutze int(input()), damit es mit jeder Eingabe funktioniert.';
    if(!got.length)return 'Dein Programm gibt nichts aus. Zeige das Ergebnis mit print().';
    if(run.steps.rawInput)return 'input() liefert Text. Das Pluszeichen hängt Texte aneinander: "3" + "4" ergibt "34". Wandle jede Eingabe mit int() um.';
    if(task.call&&got.length>1)return 'Deine Funktion gibt selbst etwas aus. Sie soll das Ergebnis nur mit return zurückgeben.';
    const near=want.findIndex((text,i)=>typeof text==='string'&&got[i]!==undefined&&got[i]!==text&&loose(got[i]).includes(loose(text)));
    if(got.length===want.length&&near>=0)return 'Die Ausgabe soll genau „'+want[near]+'“ lauten. Achte auf Groß- und Kleinschreibung und Satzzeichen.';
    return task.hint(got,want,given)||'Vergleiche deine Ausgabe Zeile für Zeile mit der erwarteten.';
  }
  function check(id,code){
    const task=tasks[id],cases=[];
    for(const [given,want] of task.cases){
      const run=trace(id,code,given),issue=judge(id,run,given,want);
      const error=issue&&!run.error&&id==='climate'?given[0]+' Grad: '+issue:issue;
      const got=task.call?run.outputs.slice(run.before??run.outputs.length):run.outputs;
      const jump=error?divergence(task,run,got,want):undefined;
      cases.push({given,want,got,ok:!error,error,line:run.line,failed:!!run.error,jump});
      // Ein Fehler im Programm betrifft meist jeden Fall. Dann reicht die erste Meldung.
      if(run.error&&cases.length===1)break;
    }
    const wrong=cases.find(c=>!c.ok);
    return {ok:!wrong,cases,wrong};
  }
  function predict(id,answer){
    const {want,hint,why}=tasks[id].probe;
    if(!answer.trim())return {ok:false,note:'Trage zuerst deine Vermutung ein.'};
    const rows=answer.trim().split(/\r?\n/).map(s=>s.trim());
    const ok=rows.length===want.length&&rows.every((s,i)=>s===String(want[i]));
    if(ok)return {ok,note:'Richtig! '+why};
    const near=rows.length===want.length&&rows.every((s,i)=>s.toLowerCase().replace(/!$/,'')===String(want[i]).toLowerCase().replace(/!$/,''));
    return {ok,note:near?'Die Idee stimmt. Vergleiche Großschreibung und Satzzeichen mit den Beispielen.':hint};
  }
  return {tasks,ids,maxCode,starter,read,readResume,readInputs,callOf,trace,check,predict};
})();
if(typeof module!=='undefined')module.exports=Writing;

// drafts gehört dem Spielstand. mastery: has(id), add(id), open(id).
function openWriting(drafts,save,mastery,resume){
  const $=id=>document.getElementById('writing-'+id);
  const dialog=document.getElementById('writing'),editor=$('code');
  let id=Writing.ids.find(k=>mastery.open(k)&&!mastery.has(k))||Writing.ids[0];
  let next=0,tips=0,reference;
  const element=(tag,text,name)=>{
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(name)el.className=name;
    return el;
  };
  const task=()=>Writing.tasks[id];
  const inputText=given=>task().call?Writing.callOf(id,given):given.join(', ');
  function clear(stepping=false){
    next=0;
    editor.classList.remove('tracing');
    $('values').replaceChildren();$('cases').replaceChildren();
    $('output').textContent='';$('output').hidden=true;
    $('note').textContent='';$('note').classList.remove('error');
    $('example').hidden=$('jump').hidden=$('next').hidden=true;
    if(stepping!==true)$('back').disabled=true;
  }
  function note(text,error,line){
    $('note').textContent=(line?'Zeile '+line+' · ':'')+text;
    $('note').classList.toggle('error',!!error);
    editor.classList.toggle('tracing',!!line);
    if(!line)return;
    editor.style.setProperty('--active-row',line-1);
    editor.scrollTop=Math.max(0,(line-3)*parseFloat(getComputedStyle(editor).lineHeight));
  }
  function output(rows){
    $('output').hidden=!rows.length;
    $('output').textContent=rows.join('\n');
  }
  function step(index=next,restoring=false){
    const given=Writing.readInputs(id,$('input').value);
    clear(true);
    if(given.error){note(given.error,true);return;}
    const run=Writing.trace(id,editor.value,given.values),now=run.steps[index];
    if(restoring&&index>run.steps.length)return false;
    if(!restoring)save({id,input:$('input').value,index:Math.min(index,run.steps.length),
      ...(!$('expected').hidden&&reference?{reference}:{})});
    if(!now){
      next=run.steps.length+1;
      $('back').disabled=!run.steps.length;
      output(run.outputs);
      if(run.error)note(run.error,true,run.line);
      else note(run.steps.length?'Programm beendet.':'Dein Programm macht noch keinen Schritt.');
      return;
    }
    next=index+1;
    $('back').disabled=index===0;
    for(const [name,value] of now.values)$('values').append(element('span',name+' = '+value));
    output(run.steps.slice(0,next).filter(s=>s.print!==undefined).map(s=>s.print));
    note((now.test?'Testaufruf · ':'')+now.note,false,now.test?0:now.line);
  }
  function check(){
    clear();
    save();
    $('expected').hidden=true;
    const result=Writing.check(id,editor.value),wrong=result.wrong;
    // Bricht das Programm sofort ab, sagt die Fehlermeldung mehr als eine Liste.
    const visible=result.cases.slice(0,8);
    if(wrong&&!visible.includes(wrong))visible.push(wrong);
    if(!(wrong?.failed&&result.cases.length===1))for(const c of visible){
      const li=element('li',(c.ok?'✓ ':'× ')+inputText(c.given)+' → '+c.want.join(' | '),c.ok?'ok':'');
      if(!c.ok)li.append(element('span',' · bei dir: '+(c.got.slice(0,8).join(' | ')||'keine Ausgabe')+(c.got.length>8?' …':'')));
      $('cases').append(li);
    }
    if(wrong){
      note(wrong.error,true,wrong.line);
      $('example').hidden=!editor.value.trim();
      function replay(jump){
        $('input').value=wrong.given.join(', ');
        reference='case';
        clear();
        $('expected').textContent=(task().call?'Erwartete Rückgabe: ':'Erwartete Ausgabe: ')+wrong.want.join(' → ');
        $('expected').hidden=false;
        if(jump){
          step(wrong.jump);
          $('note').textContent+=' · Hier weicht das Ergebnis ab. '+wrong.error;
        }
        $('step').focus();
        $('feedback').scrollIntoView({block:'nearest'});
      }
      $('example').onclick=()=>replay(false);
      $('jump').hidden=wrong.jump===undefined;
      $('jump').onclick=()=>replay(true);
      return;
    }
    note('Geschafft! Dein Programm besteht alle '+result.cases.length+' Fälle.');
    mastery.add(id);drawTasks();
    $('next').hidden=!following();
  }
  const following=()=>Writing.ids.slice(Writing.ids.indexOf(id)+1).find(mastery.open);
  function drawTasks(){
    $('task').replaceChildren(...Writing.ids.map((key,i)=>{
      const option=new Option((i+1)+' · '+Writing.tasks[key].title+(mastery.has(key)?' ✓':''),key);
      option.disabled=!mastery.open(key);
      return option;
    }));
    $('task').value=id;
    $('locked').hidden=Writing.ids.every(mastery.open);
  }
  function drawTips(){
    const list=task().tips;
    $('tips').replaceChildren(...list.slice(0,tips).map(text=>element('li',text)));
    $('tip').hidden=tips>=list.length;
    $('tip').textContent='Tipp '+(tips+1)+' von '+list.length;
  }
  function choose(key){
    id=key;tips=0;
    drawTasks();
    $('story').textContent=task().story;
    $('think').open=false;
    $('expected').hidden=true;
    $('guess').value='';
    $('reason').textContent='';
    $('try').hidden=true;
    $('prompt').textContent=(task().call?'Aufruf: ':'Eingabe: ')+inputText(task().probe.given);
    $('ask').textContent=task().call?'Welche Zahl gibt die Funktion zurück?':
      id==='countdown'?'Was erscheint? Jede Ausgabe in eine eigene Zeile.':
      id==='climate'?'Welches Wort erscheint?':'Welche Zahl erscheint?';
    $('head').textContent=task().call?'Aufruf':'Eingabe';
    $('result').textContent=task().call?'Rückgabe':'Ausgabe';
    $('examples').replaceChildren(...task().cases.slice(0,task().shown||2).map(([given,want])=>{
      const row=element('tr'),out=element('td');
      want.forEach((line,i)=>out.append(...(i?[element('br'),String(line)]:[String(line)])));
      row.append(element('td',inputText(given)),out);
      return row;
    }));
    $('label').textContent=task().call?'Menge':'Eingaben';
    $('input').value=task().cases[0][0].join(', ');
    editor.value=drafts[id];editor.scrollTop=0;
    PythonLab.show($('basics'),id);
    drawTips();clear();dialog.scrollTop=0;
  }
  editor.maxLength=Writing.maxCode;
  $('guess').oninput=()=>{$('reason').textContent='';$('try').hidden=$('expected').hidden=true;};
  $('predict').onclick=()=>{
    const result=Writing.predict(id,$('guess').value);
    $('reason').textContent=result.note;
    $('try').hidden=!result.ok;
    $('reason').scrollIntoView({block:'nearest'});
  };
  $('try').onclick=()=>{
    $('input').value=task().probe.given.join(', ');
    reference='probe';
    save();
    clear();
    $('expected').textContent='Deine Vorhersage: '+task().probe.want.join(' → ');
    $('expected').hidden=false;
    $('think').open=false;
    note('Dein Beispiel ist eingestellt. Vergleiche im Einzelschritt mit deiner Vorhersage.');
    (editor.value.trim()?$('step'):editor).focus();
  };
  editor.oninput=()=>{drafts[id]=editor.value;clear();save();};
  $('input').oninput=()=>{$('expected').hidden=true;clear();save();};
  $('task').onchange=()=>{choose($('task').value);save();};
  $('next').onclick=()=>{choose(following());editor.focus({preventScroll:true});};
  $('tip').onclick=()=>{tips++;drawTips();};
  // Auf kleinen Bildschirmen liegt die Rückmeldung sonst unter dem sichtbaren Rand.
  const andShow=run=>()=>{run();$('feedback').scrollIntoView({block:'nearest'});};
  $('step').onclick=andShow(step);$('check').onclick=andShow(check);
  $('back').onclick=andShow(()=>{
    step(Math.max(0,next-2));
    if($('back').disabled)$('step').focus();
  });
  $('reset').onclick=()=>{clear();save();};
  $('close').onclick=()=>dialog.close();
  const fallback=id;
  const restore=resume&&mastery.open(resume.id);
  choose(restore?resume.id:fallback);
  dialog.showModal();
  if(restore){
    $('input').value=resume.input;
    if(step(resume.index,true)===false){choose(fallback);save();return;}
    // Nur bereits bekannte Vergleichswerte aus der Aufgabe anzeigen.
    const given=Writing.readInputs(id,resume.input).values;
    const matches=values=>values.length===given.length&&values.every((n,i)=>n===given[i]);
    const probe=resume.reference==='probe';
    const want=probe&&matches(task().probe.given)?task().probe.want:
      resume.reference==='case'?task().cases.find(([values])=>matches(values))?.[1]:null;
    if(want){
      reference=resume.reference;
      $('expected').textContent=(probe?'Deine Vorhersage: ':task().call?'Erwartete Rückgabe: ':'Erwartete Ausgabe: ')+want.join(' → ');
      $('expected').hidden=false;
    }
    $('step').focus();
    $('feedback').scrollIntoView({block:'nearest'});
  }
}
