'use strict';
// Klassisches Skript für file://; die Node-Tests verwenden dieselbe Logik.
function createGrading({
  initial,key,compile,action,questWorld,atBasket,planSource,onMat,originFor,turnTrace,nameOnly,turnDirections,unlocked
}){
  function checkQuestPlan(list){
    try{const world=questWorld();for(const st of compile(planSource(list).join('\n'),world))if(st.c)action(world,st.c);return atBasket(world);}
    catch{return false;}
  }
  // Nur Rückmeldung: Die Zielprüfung bleibt unabhängig vom gewählten Weg.
  function questHint(id,w,steps,area,isPlan){
    const replay=originFor(area);
    for(const [index,step] of steps.entries()){
      if(!step.c)continue;
      const {x,y}=replay,wasOnMat=onMat(replay),message=action(replay,step.c);
      if(step.c!=='laufe'&&step.c!=='reisen')continue;
      const where=isPlan?'Planschritt '+(index+1):'Zeile '+step.line;
      const target={where,line:step.line,isPlan};
      if(step.c==='reisen')return {...target,text:message};
      if(replay.x===x&&replay.y===y)return {...target,text:message+' Prüfe Pikos Blickrichtung im Einzelschritt.'};
      if(id==='mat'&&wasOnMat)return {...target,text:'Piko läuft von der Matte herunter. Prüfe den Schritt davor.'};
    }
    return {text:positionHint(id,w,steps)};
  }
  function positionHint(id,w,steps){
    const here=w.o[key(w.x,w.y)];
    if(id==='mat'){
      if(w.x>6)return 'Piko ist an der Matte vorbeigelaufen. Wann stand er auf ihr?';
      return 'Die Matte liegt noch vor Piko. Zähle die Felder ab dem nächsten Feld.';
    }
    if(id==='turn'){
      if(!steps.some(st=>st.c==='drehe_links'))return 'Piko schaut noch in die Startrichtung. Wo sollte er abbiegen?';
      if(w.x===6&&w.y===4)return 'Piko steht an der Abzweigung. Eine Drehung ändert nur den Blick.';
      return 'Prüfe im Einzelschritt: Auf welchem Feld dreht sich Piko und wohin schaut er danach?';
    }
    if(id==='pick'||id==='fruit'){
      const item=id==='pick'?'Bambus':'Kaki';
      if(here===(id==='pick'?'bambus':'frucht'))return 'Piko steht auf dem richtigen Feld. Wie kommt '+(id==='pick'?'der Bambus':'die Kaki')+' in den Rucksack?';
      if(steps.some(st=>st.c==='aufnehmen'))return 'Halte vor dem Aufnehmen an. Liegt dort '+(id==='pick'?'der Bambus':'die Kaki')+'?';
      return 'Suche das Feld mit '+(id==='pick'?'dem ':'der ')+item+'. Prüfe danach den Rucksack.';
    }
    if(id==='sleep'){
      if(onMat(w))return 'Piko steht auf der Matte. Welche Aktion fehlt zum Einschlafen?';
      return 'Schlafen klappt nur auf der Matte. Prüfe Pikos Position vor dem letzten Befehl.';
    }
    if(id==='say')return steps.some(st=>st.output!==undefined)?
      'Die Ausgabe ist leer. Was soll Piko sagen?':'Eine Bewegung sagt noch nichts. Welcher Befehl gibt Text aus?';
    if(!id)return w.y===4&&w.x===w.w-1?'Piko steht am Ausgang. Wie startet die Reise?':'Der Ausgang liegt am rechten Ende des Weges. Prüfe das letzte Feld.';
    return 'Prüfe deine Schritte im Einzelschritt.';
  }
  // Programme laufen im gemeinsamen Python-Kern, siehe compile. Kein eval.
  /* Lernwerkstatt – die Tests arbeiten immer auf eigenen Welten. */
  const lessons=[
    {
      goal:'Ich kann die Reihenfolge von Ausgaben erklären. Jede print-Anweisung schreibt eine neue Zeile. Text steht in Anführungszeichen.',
      example:'print("Piko")\nprint(2 + 3)',
      question:'Was steht in der zweiten Ausgabezeile?',
      choices:['2 + 3','5','Piko'], correct:1,
      hint:'Ohne Anführungszeichen wird die Summe vor der Ausgabe berechnet.',
      task:'Begrüße Yuna. Gib zuerst „Hallo Yuna“ und in der nächsten Zeile „Bambus“ aus. Die Anführungszeichen stehen nur im Code.',
      check:({out})=>out.length===2&&out[0]==='Hallo Yuna'&&out[1]==='Bambus'?'':
        'Erwartet werden genau zwei Zeilen. Deine Ausgabe lautet '+(out.length?JSON.stringify(out.slice(0,4)).slice(0,160):'noch nichts')+'.'
    },
    {
      goal:'Ich kann mit if und else zwischen zwei Wegen wählen. Der Sensor prüft das Feld unter Piko.',
      example:'if ist_frucht_hier():\n    nehme_frucht()\nelse:\n    drehe_rechts()',
      question:'Was tut Piko im Beispiel auf einem leeren Feld?',
      choices:['Er dreht sich rechts.','Er bleibt unverändert.','Er nimmt eine Frucht.'], correct:0,
      hint:'Bei False führt Piko den eingerückten else-Zweig aus.',
      task:'Laufe ein Feld nach Osten. Liegt dort Bambus, nimm ihn auf und schau weiter nach Osten. Sonst drehe dich nach links. Nutze if. Getestet wird mit und ohne Bambus.',
      check:({world:w,steps},n)=>{
        if(!steps.some(t=>t.kind==='if'))return 'Prüfe mit if, was unter Piko liegt.';
        if(w.x!==4||w.y!==7)return 'Piko soll genau ein Feld östlich vom Start enden.';
        if(n)return w.d===0?'':'Ohne Bambus soll Piko nach Norden schauen. Prüfe deinen Nein-Zweig.';
        return w.b.bambus===1&&w.d===1?'':'Mit Bambus soll Piko ihn aufnehmen und nach Osten schauen.';
      }
    },
    {
      goal:'Ich kann eine feste Zahl von Schritten planen. Bei for wird der eingerückte Block so oft ausgeführt, wie range vorgibt.',
      example:'for i in range(2):\n    laufe()\ndrehe_rechts()',
      question:'Wie oft dreht sich Piko im Beispiel?',
      choices:['Zweimal','Gar nicht','Einmal'], correct:2,
      hint:'Die Drehung steht außerhalb des eingerückten Schleifenblocks.',
      task:'Piko schaut nach Osten. Laufe mit einer for-Schleife genau vier Felder geradeaus. Drehe dich erst danach nach rechts.',
      check:({world:w,steps})=>steps.filter(t=>t.c==='laufe'&&t.inFor).length!==4?
        'Vier Aufrufe von laufe() sollen in der for-Schleife stattfinden. Prüfe range und die Einrückung.':
        w.x===7&&w.y===7&&w.d===2&&steps.filter(t=>t.c).map(t=>t.c).join(' ')==='laufe laufe laufe laufe drehe_rechts'?'':'Laufe viermal und drehe dich anschließend genau einmal nach rechts.'
    },
    {
      goal:'Ich kann erklären, wann eine while-Schleife endet. Vor jedem Durchlauf wird die Bedingung erneut geprüft.',
      example:'while weg_frei():\n    laufe()',
      question:'Wie oft läuft Piko, wenn direkt vor ihm ein Baum steht?',
      choices:['Einmal','Keinmal','Unendlich oft'], correct:1,
      hint:'Schon vor dem ersten Schritt ist weg_frei() in diesem Fall False.',
      task:'Laufe mit while nach Osten bis direkt vor den Baum. Sammle unterwegs jeden Bambus ein. Der freie Weg ist im Test mal zwei, mal fünf Felder lang. Auf dem ersten und letzten freien Feld liegt Bambus.',
      check:({world:w,steps},n)=>{
        const distance=n?5:2;
        if(!steps.some(t=>t.kind==='while'&&t.msg.endsWith('True')))return 'Teste den Weg vor jedem Schritt mit while.';
        if(w.x!==3+distance||w.y!==7||w.d!==1)return 'Beim Weg mit '+distance+' Feldern soll Piko direkt vor dem Baum nach Osten schauen.';
        return w.b.bambus===2?'':'Beim Weg mit '+distance+' Feldern fehlen im Rucksack noch '+(2-w.b.bambus)+' Stück Bambus. Prüfe auch das letzte Feld nach dem Laufen.';
      }
    },
    {
      goal:'Ich kann einen logischen Fehler im Einzelschritt finden. Ein gültiger Befehl kann an der falschen Stelle stehen.',
      example:'nehme_bambus()\nlaufe()',
      question:'Bambus liegt ein Feld vor Piko. Wie viel hat er nach dem Beispiel im Rucksack?',
      choices:['Keinen Bambus','Einen Bambus'], correct:0,
      hint:'Beim Aufnehmen steht Piko noch auf dem leeren Startfeld.',
      task:'Ordne die beiden Befehle so, dass Piko am Ende mit einem Bambus auf dem Nachbarfeld steht. Gib danach mit print den Text Geschafft aus.',
      check:({world:w,steps,out})=>w.x===4&&w.y===7&&w.b.bambus===1&&steps.length===3&&steps[2].output==='Geschafft'&&out.length===1?'':
        'Nutze genau drei Schritte. Prüfe zuerst, wann Piko den Bambus erreicht, und gib die Meldung erst nach dem Aufnehmen aus.'
    }
  ];
  function checkLesson(index,source){
    try{
      const cases=index===1||index===3?2:1;
      for(let n=0;n<cases;n++){
        const world=initial();
        world.o={'4,7':'bambus'};
        if(index===1&&n)delete world.o['4,7'];
        if(index===3){
          const end=n?8:5;
          world.o[key(end,7)]='bambus';
          world.o[key(end+1,7)]='baum';
        }
        const steps=compile(source,world),out=[];
        if(!steps.length)return 'Schreibe zuerst ein Programm in den Editor.';
        for(const t of steps){
          if(t.c)action(world,t.c);
          if(t.output!==undefined)out.push(t.output);
        }
        const issue=lessons[index].check({world,steps,out},n);
        if(issue)return issue;
      }
      return '';
    }catch(e){return e.message;}
  }
  function checkTurn(source){
    const run=turnTrace(source),{calls}=run;
    const fail=(line,error)=>({line,error,cases:[]});
    if(run.error)return fail(run.line,run.error);
    const correct=calls.length>0&&calls.every(call=>call.lefts%4===3);
    if(!correct&&run.bare)return {...nameOnly(run.bare),cases:[]};
    if(run.outside)return fail(run.outside,'Diese Linksdrehung läuft außerhalb von drehe_rechts(). Alle Drehungen gehören in die Funktion.');
    if(!calls.length)return fail(undefined,'Die Definition allein bewegt Piko noch nicht. Rufe die Funktion ohne Einrückung auf.');
    // Bei vielen Aufrufen genügen die ersten vier oder der Weg bis zum ersten Fehler.
    const shown=calls.slice(0,Math.max(4,calls.findIndex(call=>call.lefts%4!==3)+1));
    return {cases:turnDirections.map((name,start)=>{
      let d=start,path=name,goal=name;
      shown.forEach((call,i)=>{
        d=(d+3*call.lefts)%4;
        path+=' → '+turnDirections[d];
        goal+=' → '+turnDirections[(start+i+1)%4];
      });
      if(shown.length<calls.length){path+=' → …';goal+=' → …';}
      return {pass:correct,label:correct?path:path+' (Ziel: '+goal+')'};
    })};
  }
  function checkGate(index,source){
    const cases=[];
    for(const distance of index===0?[4]:[4,7,0]){
      const world=originFor('gate');
      world.x=world.w-1-distance;
      let steps;
      try{steps=compile(source,world,unlocked('gate',index));}
      catch(e){return {cases,error:e.message};}
      const moves=steps.filter(t=>t.c==='laufe');
      let issue='';
      if(!index&&(!moves.length||!moves.every(t=>t.repeated)))issue='Führe alle vier Schritte in einer for-Schleife mit mehreren Durchläufen aus.';
      else if(index&&distance>0&&!steps.some(t=>t.kind==='while'))issue='Prüfe vor jedem Schritt mit while, ob der Weg frei ist.';
      else if(moves.length>distance)issue=distance?'Piko läuft gegen das Tor. Prüfe, wann die Schleife endet.':'Der Weg ist sofort gesperrt. Piko darf keinen Schritt machen.';
      else if(moves.length<distance)issue=distance-moves.length===1?'Bis zum Tor fehlt noch ein Schritt.':'Bis zum Tor fehlen noch '+(distance-moves.length)+' Schritte.';
      else if(index&&moves.some(t=>!t.inWhile))issue='Lass Piko nur innerhalb der while-Schleife laufen.';
      cases.push({distance,attempts:moves.length,ok:!issue,steps});
      if(issue)return {cases,error:issue};
    }
    return {cases,error:''};
  }
  return {checkQuestPlan,questHint,lessons,checkLesson,checkTurn,checkGate};
}
if(typeof module!=='undefined')module.exports=createGrading;
