'use strict';
const pantryPython=typeof module!=='undefined'?require('./python.js'):LernPython;
// Bounded exercises. The plan and Python editor never overwrite each other.
const Pantry=(()=>{
  const comparisons=['<','<=','>','>=','==','!='];
  const deliveryStarter=()=>({
    input:'8',op:'>',yes:'Ja',no:'Nein',
    code:'vorrat = 8\nmenge = int(input())\nif vorrat > menge:\n    print("Ja")\nelse:\n    print("Nein")'
  });
  const routeStarter=()=>({
    ...deliveryStarter(),op:'>=',join:'or',free:false,
    code:deliveryStarter().code.replace(' > menge:', ' >= menge or weg_frei():')
  });
  const pathsStarter=()=>({
    bridge:false,trail:true,join:'and',yes:'Ja',no:'Nein',
    code:'if bruecke_frei() and pfad_frei():\n    print("Ja")\nelse:\n    print("Nein")'
  });
  const crossingStarter=(night=false)=>({
    blocked:true,negate:false,yes:'Ja',no:'Nein',
    ...(night?{lit:true,join:'or'}:{}),
    code:'if '+(night?'...':'bruecke_gesperrt()')+':\n    print("Ja")\nelse:\n    print("Nein")'
  });
  const starter=()=>({
    crossing:crossingStarter(),night:crossingStarter(true),
    paths:pathsStarter(),
    route:routeStarter(),
    delivery:deliveryStarter(),
    input:'3',
    code:'vorrat = 8\nmenge = int(input())\nrest = vorrat + menge\nprint(rest)',
    plan:[
      {kind:'set',name:'vorrat',expr:'8'},
      {kind:'input',name:'menge',expr:''},
      {kind:'set',name:'rest',expr:'vorrat + menge'},
      {kind:'output',name:'',expr:'rest'}
    ]
  });
  function fresh(){
    const data=starter();
    data.code='';
    data.plan=data.plan.slice(0,2);
    data.delivery.op=data.delivery.yes=data.delivery.no='';
    data.delivery.code=data.delivery.code.split('\n').slice(0,2).join('\n')+'\n';
    return data;
  }
  const kinds={set:'Zuweisung',input:'Eingabe',output:'Ausgabe'};
  function read(value){
    if(value===undefined)return starter();
    const text=(s,n)=>typeof s==='string'&&s.length<=n;
    if(!value||!text(value.code,4096)||!text(value.input,12)||!Array.isArray(value.plan)||value.plan.length>24)
      throw Error('Ungültiger Vorratskammer-Entwurf.');
    const plan=value.plan.map(row=>{
      if(!row||typeof row.kind!=='string'||!Object.hasOwn(kinds,row.kind)||!text(row.name,32)||!text(row.expr,128))
        throw Error('Ungültiger Baustein in der Vorratskammer.');
      return {kind:row.kind,name:row.name,expr:row.expr};
    });
    function decision(d,partial=false){
      const empty=s=>partial&&s==='';
      if(!d||!text(d.code,4096)||!text(d.input,12)||!(empty(d.op)||comparisons.includes(d.op))||
        ![d.yes,d.no].every(s=>empty(s)||s==='Ja'||s==='Nein'))throw Error('Ungültiger Lieferentwurf.');
      return {input:d.input,code:d.code,op:d.op,yes:d.yes,no:d.no};
    }
    const delivery=decision(value.delivery===undefined?deliveryStarter():value.delivery,true);
    const r=value.route===undefined?routeStarter():value.route;
    if(typeof r?.free!=='boolean'||!['and','or'].includes(r.join))throw Error('Ungültiger Wegentwurf.');
    const p=value.paths===undefined?pathsStarter():value.paths;
    if(!p||!text(p.code,4096)||typeof p.bridge!=='boolean'||typeof p.trail!=='boolean'||
      !['and','or'].includes(p.join)||![p.yes,p.no].every(s=>s==='Ja'||s==='Nein'))throw Error('Ungültiger Entwurf für die beiden Wege.');
    const paths={code:p.code,bridge:p.bridge,trail:p.trail,join:p.join,yes:p.yes,no:p.no};
    function crossingDraft(d,night){
      if(d===undefined)return crossingStarter(night);
      if(!d||!text(d.code,4096)||typeof d.blocked!=='boolean'||typeof d.negate!=='boolean'||
        ![d.yes,d.no].every(s=>s==='Ja'||s==='Nein')||
        (night&&(typeof d.lit!=='boolean'||!['and','or'].includes(d.join))))
        throw Error('Ungültiger Entwurf für die Brücke.');
      return {code:d.code,blocked:d.blocked,negate:d.negate,yes:d.yes,no:d.no,
        ...(night?{lit:d.lit,join:d.join}:{})};
    }
    // Nur Indizes übernehmen. Werte, Ausgaben und Schritte entstehen beim Öffnen neu.
    const marker=value.resume;
    const resume={};
    if(marker&&['stock','delivery','route','paths','crossing','night'].includes(marker.task)&&['python','plan'].includes(marker.mode)){
      for(const key of ['python','plan']){
        if(Number.isInteger(marker[key])&&marker[key]>=0&&marker[key]<=1000)resume[key]=marker[key];
      }
    }
    return {...(Object.keys(resume).length?{resume:{task:marker.task,mode:marker.mode,...resume}}:{}),
      code:value.code,input:value.input,plan,delivery,paths,route:{...decision(r),free:r.free,join:r.join},
      crossing:crossingDraft(value.crossing,false),night:crossingDraft(value.night,true)};
  }
  const keywords=new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield int print input'.split(' '));
  function nameOf(raw){
    const name=raw.trim();
    if(!/^[a-zA-Z_][a-zA-Z_0-9]{0,31}$/.test(name)||keywords.has(name))
      throw Error('Wähle einen Namen wie vorrat oder menge.');
    return name;
  }
  function calculate(expr,values){
    const parts=expr.trim().split(/([+-])/);
    let sum=0;
    for(let i=0;i<parts.length;i+=2){
      const token=parts[i].trim();
      if(!token)throw Error('Ergänze die Rechnung mit einer Zahl oder einem Namen.');
      let n;
      if(/^(0|[1-9]\d{0,6})$/.test(token))n=Number(token);
      else{
        if(!/^[A-Za-z_]\w*$/.test(token))throw Error('Hier sind ganze Zahlen bis 9999999, Namen, + und − möglich.');
        n=values.get(nameOf(token));
        if(n===undefined)throw Error('„'+token+'“ hat noch keinen Wert. Weise zuerst einen Wert zu.');
      }
      sum+=parts[i-1]==='-'?-n:n;
      if(!Number.isSafeInteger(sum))throw Error('Die Zahl ist zu groß.');
    }
    return sum;
  }
  // Alle Python-Lösungen und die Entscheidungspläne laufen im gemeinsamen Python-Kern.
  function pythonTrace(source,input,{sensors={},labels={},words=['falsch','wahr']}={}){
    const {text}=pantryPython,steps=[],outputs=[],rows=source.split(/\r?\n/);
    const quoted=v=>typeof v==='string'?'"'+v+'"':text(v);
    const uses={input:false,int:false};
    // Vergleiche, Sensoren und Verknüpfungen gehören zum nächsten sichtbaren Schritt.
    let notes=[];
    // Eine Liste enthält beliebig viele Eingaben. Dann gelten die Hinweise zur einzelnen Menge nicht.
    const single=input!==undefined&&!Array.isArray(input);
    const said=v=>typeof v==='boolean'?words[Number(v)]:quoted(v);
    const reason=e=>e.art==='sensor'?labels[e.id]+': '+said(e.wert):
      e.op==='not'?'not '+said(e.links)+' → '+said(!e.links):
      e.fertig?e.op+': zweite Prüfung übersprungen':
      e.wert===undefined?said(e.links)+' '+e.op+' '+said(e.rechts):
      quoted(e.links)+' '+e.op+' '+quoted(e.rechts)+': '+said(e.wert);
    try{
      const dots=rows.findIndex(row=>/^[^#"']*\.\.\./.test(row));
      if(dots>=0)return {steps,outputs,line:dots+1,error:'Ersetze die drei Punkte durch deine Bedingung. Die Sensornamen stehen über dem Editor.'};
      const own=new Set();let bare;
      const scan=node=>{
        if(!node||typeof node!=='object')return;
        if(['set','for','def'].includes(node.k))own.add(node.id);
        if(node.k==='name'&&Object.hasOwn(sensors,node.id))bare??=node;
        if(node.k==='call'&&Object.hasOwn(uses,node.id))uses[node.id]=true;
        if(!(node instanceof Set))Object.values(node).forEach(scan);
      };
      scan(pantryPython.parse(source));
      // Ohne Klammern wäre der Sensor in Python immer wahr.
      if(bare&&!own.has(bare.id))return {steps,outputs,line:bare.line,error:'Rufe den Sensor mit Klammern auf: '+bare.id+'().'};
      for(const e of pantryPython.run(source,{inputs:input===undefined?[]:[].concat(input),maxSteps:1000,sensoren:sensors,logik:true})){
        if(e.art==='zeile')continue;
        if(e.art==='sensor'||e.art==='logik'){notes.push(e);continue;}
        const vars=e.lokal||e.global,step={line:e.line,values:Object.entries(vars).map(([id,v])=>[id,typeof v==='string'?quoted(v):v===null||typeof v==='boolean'?text(v):v])};
        if(e.art==='zuweisung')step.note=(/\binput\s*\(/.test(rows[e.line-1])?'Eingabe: ':'')+
          (Object.hasOwn(vars,e.id)?e.id+' = '+quoted(vars[e.id]):e.id+' ist jetzt eine Funktion. Zum Aufrufen fehlen die Klammern ().');
        else if(e.art==='bedingung')step.note=(notes.length===1&&notes[0].wert!==undefined&&notes[0].art==='logik'?
            quoted(notes[0].links)+' '+notes[0].op+' '+quoted(notes[0].rechts):notes.map(reason).join(' · '))+(notes.length?' → ':'')+(e.ja?'wahr':'falsch')+
          (/^\s*while\b/.test(rows[e.line-1])?'':e.ja?' (Ja-Zweig)':' (Nein-Zweig)');
        else if(e.art==='aufruf')step.note='Springe in die Funktion '+e.funktion+'().';
        else if(e.art==='rueckgabe'){
          step.returned=true;
          step.note='return liefert '+quoted(e.wert)+'.';
        }
        else if(e.art==='schleifenende')step.note='Zählschleife beendet.';
        else if(e.art==='ausgabe'){
          outputs.push(e.text);step.note='Ausgabe: '+(e.text||'leere Zeile');step.print=e.text;
          if(e.direkt)step.returnType=typeof e.werte[0];
        }else continue;
        if(e.art!=='bedingung'&&notes.length)step.note=notes.map(reason).join(' · ')+' · '+step.note;
        notes=[];steps.push(step);
      }
      if(single&&!uses.input)return {steps,outputs,error:'Lies die Menge mit int(input()) ein.'};
      return {steps,outputs,reads:uses.input};
    }catch(e){
      if(e instanceof RangeError)return {steps,outputs,error:'Das Programm ist zu stark verschachtelt. Teile es in kleinere Schritte auf.'};
      if(!(e instanceof pantryPython.Fehler))throw e;
      const error=e.art==='EOFError'&&single?'Lies die Menge nur einmal ein.':
        e.art==='TypeError'&&uses.input&&!uses.int?textInput:e.message;
      return {steps,outputs,line:e.line,error,reads:uses.input,end:e.art==='EOFError'};
    }finally{steps.rawInput=uses.input&&!uses.int;}
  }
  const textInput='input() liefert Text. Mit Text kann Python nicht rechnen oder Größen vergleichen. Wandle die Eingabe mit int(input()) in eine ganze Zahl um.';
  // Prüfe die ganze Ausgabe. Eine einzelne falsche Zahl bleibt für Vergleich
  // und Regal nutzbar; eine widersprüchliche Rechnung ist nicht auswertbar.
  function numberResult(rows,expected,known=[]){
    const text=[].concat(rows).join('\n').replaceAll('−','-');
    const rowAt=i=>text.slice(0,i).split('\n').length-1;
    const invalid=(m,error)=>({row:rowAt(m.index),error});
    const fraction=/\d[.,]\d|\d[eE][+-]?\d/.exec(text);
    if(fraction)return invalid(fraction,'Gib das Ergebnis als ganze Zahl aus, ohne Nachkommastellen.');
    const ops={'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'·':(a,b)=>a*b};
    const equations=[/(-?\d+)\s*([-+*·])\s*(-?\d+)\s*=\s*(-?\d+)/g,
                     /(-?\d+)\s*=\s*(-?\d+)\s*([-+*·])\s*(-?\d+)/g];
    let answer;
    for(const [reverse,pattern] of equations.entries()){
      for(const m of text.matchAll(pattern)){
        const [a,op,b,value]=reverse?[m[2],m[3],m[4],m[1]]:m.slice(1);
        if(ops[op](+a,+b)!==+value)return invalid(m,'Die beiden Seiten von „'+m[0]+'“ stimmen nicht überein. Passt das Rechenzeichen in der Ausgabe?');
        answer={value:+value,row:rowAt(m.index)};
      }
    }
    const numbers=[...text.matchAll(/(?<!\d[ \t]*)-?\d+|\d+/g)];
    if(!numbers.length)return {error:'Keine Zahl gefunden. Gib das Ergebnis genau einmal als Zahl aus.'};
    const marked=/(?:^|[^\p{L}])(?:rest|summe|ergebnis|insgesamt|zusammen|gesamt|übrig|bleib(?:en|t)|ergibt)(?:\s+(?:mir|uns|Piko|noch))?\s*[:=]?\s*(-?\d+)/giu;
    // Nur für Beschriftungen die geprüfte Rechnung kürzen. Abstände und Zeilen
    // bleiben erhalten, damit Hinweise weiterhin zur ursprünglichen Ausgabe führen.
    const short=text.replace(equations[0],(s,a,op,b,value)=>s.slice(0,-value.length).replace(/[^\n]/g,' ')+value)
      .replace(equations[1],(s,value)=>value+s.slice(value.length).replace(/[^\n]/g,' '));
    for(const m of short.matchAll(marked)){
      answer={value:+m[1],row:rowAt(m.index+m[0].length)};
      if(answer.value!==expected&&numbers.length>1)
        return invalid(m,'Die Beschriftung „'+m[0].trim().replace(/\s+/g,' ')+'“ passt nicht zum Ergebnis. Welche Zahl ist das Ergebnis?');
    }
    const match=numbers.findLast(m=>+m[0]===expected);
    if(!match&&numbers.length===1)return {value:+numbers[0][0],row:rowAt(numbers[0].index)};
    if(!match)return invalid(numbers.at(-1),'Das gesuchte Ergebnis fehlt. Gib es genau einmal aus.');
    const foreign=numbers.find(m=>+m[0]!==expected&&!known.includes(+m[0]));
    if(foreign)return invalid(foreign,'Die Ausgabe ist nicht eindeutig: „'+foreign[0]+'“ gehört nicht zu den Eingaben oder zum Ergebnis. Gib das Ergebnis genau einmal aus.');
    if(answer&&answer.value!==expected)return {...answer,error:'Die Rechnung nennt eine andere Zahl als Ergebnis.'};
    return answer||{value:expected,row:rowAt(match.index)};
  }
  function stockResult(steps,outputs,input){
    const prints=steps.filter(step=>step.print!==undefined);
    const answer=numberResult(outputs,8-Number(input),[8,Number(input)]);
    const at=prints[answer.row];
    if(answer.error)return {steps,error:'Bei '+input+' abgegebenen Bündeln: '+answer.error,line:at?.line};
    if(outputs.length>1&&outputs.every(row=>row===outputs[0]&&/^\s*-?\d+\s*$/.test(row))&&
       (answer.value!==8-Number(input)||![8,Number(input)].includes(answer.value)))
      return {steps,error:'Gib den Rest genau einmal aus.'};
    for(const step of steps.slice(steps.indexOf(at)))step.output=answer.value;
    return {steps,result:answer.value,shown:outputs.join('\n')};
  }
  function stockTrace(source,input){
    const run=pythonTrace(source,input),{steps,outputs}=run;
    if(run.error)return run;
    if(outputs.some(text=>/\d/.test(text)))return stockResult(steps,outputs,input);
    if(steps.rawInput)return {steps,error:textInput};
    const braces=outputs.map(text=>text.match(/\{([^{}]+)\}/)?.[1].trim()).find(id=>steps.at(-1).values.some(([known])=>known===id));
    if(braces)return {steps,error:'Vor den Anführungszeichen fehlt ein f. Erst mit f"…" setzt Python für {'+braces+'} den Wert ein.'};
    const name=outputs.find(text=>steps.at(-1).values.some(([id])=>id===text.trim()));
    if(name)return {steps,error:'Ausgegeben wird der Text „'+name.trim()+'“. Ohne Anführungszeichen zeigt print den Wert der Variablen.'};
    return stockResult(steps,outputs,input);
  }
  function answerTrace(source,input,options,situation){
    const run=pythonTrace(source,input,options),{steps,outputs}=run;
    for(const step of steps)if(step.print!==undefined)step.output=step.print;
    if(run.error)return run;
    const order=situation+': ',answers=outputs.map(text=>text.trim()).filter(Boolean);
    const shown=answers.length===1?answers[0]:'';
    if(shown==='Ja'||shown==='Nein')return {steps,result:shown};
    if(!answers.length)return {steps,error:order+'Dein Programm gibt nichts aus. Welche Anweisung läuft, wenn die Bedingung falsch ist?'};
    if(answers.length>1)return {steps,error:order+'Dein Programm gibt mehrere Antworten aus. Nur eine davon soll erscheinen.'};
    return {steps,error:order+'Die Ausgabe ist „'+shown+'“. Erwartet wird genau „Ja“ oder „Nein“.'};
  }
  const validAmount=(text,max)=>/^\d+$/.test(text.trim())&&Number(text)<=max;
  const amountHint=max=>'Gib eine ganze Zahl von 0 bis '+max+' ein.';
  function trace(draft,mode,input=draft.input){
    if(!validAmount(input,8))return {steps:[],line:0,error:amountHint(8)};
    if(mode==='python')return stockTrace(draft.code,input.trim());
    const values=new Map(),steps=[],outputs=[];
    let inputs=0,line=0;
    try{
      const rows=mode==='plan'?draft.plan:draft.code.split('\n');
      for(const [index,raw] of rows.entries()){
        line=index+1;
        const row=mode==='plan'?raw:parseLine(raw);
        if(!row)continue;
        if(steps.length>=24)throw Error('Verwende höchstens 24 Schritte.');
        let note;
        if(row.kind==='output'){
          const n=calculate(row.expr,values);
          outputs.push(String(n));note='Ausgabe: '+n;
        }else{
          const name=nameOf(row.name);
          if(row.kind==='input'&&++inputs>1)throw Error('Lies die Menge nur einmal ein.');
          const n=row.kind==='input'?Number(input):calculate(row.expr,values);
          values.set(name,n);
          note=(row.kind==='input'?'Eingabe: ':'')+name+' = '+n;
        }
        steps.push({line,note,values:[...values],print:row.kind==='output'?outputs.at(-1):undefined});
      }
      line=0;
      if(!inputs)throw Error('Lies die abgegebene Menge ein.');
      return stockResult(steps,outputs,input);
    }catch(error){return {steps,error:error.message,line};}
  }
  function check(draft,mode){
    const run=trace(draft,mode);
    if(run.error)return run;
    for(const input of new Set([Number(draft.input),0,8,1,2,3,4,5,6,7])){
      const test=trace(draft,mode,String(input));
      const example=input===Number(draft.input)?undefined:{input:String(input)};
      if(test.error)return {...run,error:test.error,line:test.line,example};
      if(test.result!==8-input)return {...run,example,error:'Bei '+input+' abgegebenen Bündeln bleiben '+(8-input)+'. Deine Ausgabe ist '+(test.shown??test.result)+'.'};
    }
    return run;
  }
  const word=(value,yes,no)=>value?yes:no;
  // Die Sensoren sind simuliert und lesen nie die Abenteuerwelt.
  function setting(d,input){
    if(d.blocked!==undefined){
      const night=d.lit!==undefined;
      return {sensors:{bruecke_gesperrt:d.blocked,...(night?{laterne_an:d.lit}:{})},labels:{bruecke_gesperrt:'Gesperrt',laterne_an:'Licht an'},
        words:['False','True'],situation:'Brücke '+word(d.blocked,'gesperrt','frei')+(night?', Laterne '+word(d.lit,'an','aus'):'')};
    }
    if(d.bridge!==undefined)return {sensors:{bruecke_frei:d.bridge,pfad_frei:d.trail},labels:{bruecke_frei:'Brücke frei',pfad_frei:'Pfad frei'},
      situation:'Brücke '+word(d.bridge,'frei','gesperrt')+', Pfad '+word(d.trail,'frei','gesperrt')};
    const route=d.free!==undefined;
    return {input,sensors:route?{weg_frei:d.free}:{},labels:{weg_frei:'Weg frei'},
      situation:'Bestellung '+Number(input)+(route?', Weg '+word(d.free,'frei','gesperrt'):'')};
  }
  // Übersetzt den Entscheidungsplan. Die Zeilennummern entsprechen den Blöcken im Plan.
  function planCode(d){
    let head;
    if(d.blocked!==undefined)head='if '+(d.negate?'not ':'')+'bruecke_gesperrt()'+(d.lit!==undefined?' '+d.join+' laterne_an()':'');
    else if(d.bridge!==undefined)head='if bruecke_frei() '+d.join+' pfad_frei()';
    else head='vorrat = 8\nmenge = int(input())\nif vorrat '+d.op+' menge'+(d.free===undefined?'':' '+d.join+' weg_frei()');
    return head+':\n    print("'+d.yes+'")\nelse:\n    print("'+d.no+'")';
  }
  function deliveryTrace(d,mode,input=d.input){
    const options=setting(d,input?.trim());
    if(mode==='plan'&&d.op==='')return {steps:[],line:3,error:'Füge eine Entscheidung hinzu und wähle den Vergleich.'};
    if(mode==='plan'&&(!d.yes||!d.no))return {steps:[],line:d.yes?6:4,error:'Wähle die Ausgabe für beide Zweige.'};
    if(options.input!==undefined&&!validAmount(options.input,10))
      return {steps:[],line:0,error:amountHint(10)};
    return answerTrace(mode==='plan'?planCode(d):d.code,options.input,options,options.situation);
  }
  function deliveryCheck(d,mode){
    const run=deliveryTrace(d,mode);
    if(run.error)return run;
    if(d.blocked!==undefined){
      const lights=d.lit===undefined?[undefined]:[d.lit,!d.lit];
      for(const blocked of [d.blocked,!d.blocked])for(const lit of lights){
        const test=deliveryTrace({...d,blocked,lit},mode);
        const example={blocked,...(lit!==undefined?{lit}:{})};
        if(test.error)return {...run,error:test.error,line:test.line,example};
        const expected=!blocked&&lit!==false?'Ja':'Nein';
        if(test.result===expected)continue;
        const situation='Brücke '+(blocked?'gesperrt':'frei')+(lit===undefined?'':', Laterne '+(lit?'an':'aus'));
        const hint=blocked?'Der Sensor meldet die Sperre mit True. Darf Piko dann los?':
          lit===false?'Auch bei freier Brücke braucht Piko Licht.':'Die Brücke ist frei. Was bedeutet False beim Sensor für die Sperre?';
        return {...run,error:situation+': Ausgabe „'+test.result+'“. '+hint,example};
      }
      return run;
    }
    if(d.bridge!==undefined){
      // Erst die sichtbaren Wege prüfen. Ein anderer Fehlerfall lässt sich gezielt nachstellen.
      for(const bridge of [d.bridge,!d.bridge])for(const trail of [d.trail,!d.trail]){
        const current=bridge===d.bridge&&trail===d.trail;
        const example=current?undefined:{bridge,trail};
        const test=current?run:deliveryTrace({...d,bridge,trail},mode);
        const situation=setting({bridge,trail}).situation;
        if(test.error)return {...run,error:test.error.startsWith(situation)?test.error:situation+': '+test.error,line:test.line,example};
        if(test.result===(bridge||trail?'Ja':'Nein'))continue;
        const hint=bridge!==trail?'Reicht ein einziger freier Weg?':
          bridge?'Beide Wege sind frei. Gilt „mindestens einer“ auch für zwei?':'Beide Wege sind gesperrt. Wie könnte Piko ans Ziel kommen?';
        return {...run,error:situation+': Ausgabe „'+test.result+'“. '+hint,example};
      }
      return run;
    }
    const states=d.free===undefined?[undefined]:[false,true];
    for(const n of [8,9,7,0,1,2,3,4,5,6,10])for(const free of states){
      const test=deliveryTrace({...d,free},mode,String(n));
      const example=n===Number(d.input)&&free===d.free?undefined:{input:String(n),...(free===undefined?{}:{free})};
      if(test.error)return {...run,error:test.error,line:test.line,example};
      if(free!==undefined){
        if(test.result!==(n<=8&&free?'Ja':'Nein'))return {...run,example,error:'Bestellung '+n+', Weg '+(free?'frei':'gesperrt')+': „'+test.result+'“. '+
          (!free?'Darf Piko bei gesperrtem Weg liefern?':n>8?'Genügen acht Bündel, nur weil der Weg frei ist?':'Der Weg ist frei und der Vorrat reicht. Prüfe Vergleich und Ausgaben.')};
        continue;
      }
      if(test.result!==(n<=8?'Ja':'Nein'))return {...run,example,error:'Bestellung '+n+': Dein Ergebnis ist „'+test.result+'“. '+
        (n===8?'Der Vorrat reicht genau. Was passiert bei Gleichheit?':'Vergleiche die Bestellung mit den 8 vorhandenen Bündeln.')};
    }
    return run;
  }
  // Compare observable results only, independently of the quest's target.
  function compare(d){
    const stock=Array.isArray(d.plan),cases=[];
    function pair(key){
      for(const value of [d[key],!d[key]])cases.push({[key]:value});
    }
    if(d.blocked!==undefined)pair('blocked');
    else if(d.bridge!==undefined)pair('bridge');
    else{
      const inputs=Array.from({length:stock?9:11},(_,i)=>String(i));
      const current=d.input.trim();
      const max=stock?8:10;
      if(!validAmount(current,max))
        return {situation:stock?'Abgeben':'Bestellung',error:amountHint(max)};
      inputs.splice(Number(current),1);
      inputs.unshift(current);
      for(const input of inputs)cases.push({input});
    }
    const flag=d.free!==undefined?'free':d.trail!==undefined?'trail':d.lit!==undefined?'lit':null;
    const all=flag?cases.flatMap(c=>[d[flag],!d[flag]].map(v=>({...c,[flag]:v}))):cases;
    const evaluate=stock?trace:deliveryTrace;
    for(const example of all){
      const state={...d,...example};
      const situation=stock?'Abgeben: '+state.input:setting(state,state.input).situation;
      const python=evaluate(state,'python'),plan=evaluate(state,'plan');
      if(python.error||plan.error){
        const issues=[];
        if(python.error)issues.push('Python: '+python.error);
        if(plan.error)issues.push('Struktogramm: '+plan.error);
        return {situation,example,error:issues.join(' ')};
      }
      if(python.result!==plan.result){
        // Text-only prints and assignments after the result are not the
        // output we compared. Keep each execution's own index, not its line.
        const atOutput=trace=>{
          const index=trace.steps.findIndex(s=>stock?s.output!==undefined:s.print?.trim()===trace.result);
          if(index<0)return null;
          return {trace,index,step:trace.steps[index],next:index+1<trace.steps.length?index+1:0};
        };
        const positions={python:atOutput(python),plan:atOutput(plan)};
        return {situation,example,python:python.result,plan:plan.result,
          positions:positions.python&&positions.plan?positions:null};
      }
    }
    return {equal:all.length};
  }
  function basketQuiz(full){
    const source='frei = '+(full?0:2)+'\nif frei == 0:\n    print("Nein")\nelse:\n    print("Ja")';
    const events=[...pantryPython.run(source)];
    const yes=events.find(e=>e.art==='bedingung').ja;
    return {source,truth:yes?'True':'False',arm:yes?'if':'else',word:events.find(e=>e.art==='ausgabe').text};
  }
  return {starter,fresh,kinds,read,trace,check,pythonTrace,deliveryTrace,deliveryCheck,numberResult,compare,basketQuiz,validAmount};
})();
if(typeof module!=='undefined')module.exports=Pantry;

// Mount only when the unlocked bonus is opened. Neither editor writes into the other.
function openPantry(stock,save,mastery={has:()=>false,add(){}},first='stock'){
  let draft=stock,delivery=false,route=false,paths=false,crossing=false,night=false;
  const $=id=>document.getElementById('pantry-'+id);
  const dialog=document.getElementById('pantry');
  let mode='python';
  const runs={python:null,plan:null};
  function remember(){
    const marker={task:$('task').value,mode};
    for(const key of ['python','plan']){
      if(runs[key]?.trace)marker[key]=runs[key].index;
    }
    if(marker.python!==undefined||marker.plan!==undefined)stock.resume=marker;
    else delete stock.resume;
    save();
  }
  const items=Array.from({length:8},()=>{
    const img=new Image();
    img.src='ressources/graphics/spiel/objekte/bambus.png';img.alt='';
    return img;
  });
  $('bundles').replaceChildren(...items,$('scene'));
  // The prediction describes the situation, not the student's (possibly faulty) code.
  let prediction=0;
  function ask(){
    const text=night?'Darf Piko jetzt losgehen?':prediction===0?'Was liefert bruecke_gesperrt()?':'Und was liefert not bruecke_gesperrt()?';
    $('question').textContent=text;
    $('true').textContent=night?'Ja':'True';
    $('false').textContent=night?'Nein':'False';
  }
  function predict(answer){
    const expected=night?!draft.blocked&&draft.lit:prediction===0?draft.blocked:!draft.blocked;
    let note;
    if(night)note=draft.blocked?'Die Sperre verhindert die Lieferung, auch bei Licht.':
      draft.lit?'Die Brücke ist frei und die Laterne leuchtet.':'Die Brücke ist frei, aber das Licht fehlt.';
    else if(prediction===0)note=draft.blocked?'Der Sensor erkennt die Sperre.':'Es gibt keine Sperre.';
    else note=draft.blocked?'not macht aus True den Wert False.':'not macht aus False den Wert True.';
    if(answer!==expected){
      $('note').textContent=night?'Schau auf beide Schalter. '+note:
        prediction===0?'Gefragt ist nach der Sperre, nicht nach der Erlaubnis. '+note:'not dreht die vorige Antwort um. Versuch es noch einmal.';
      return;
    }
    if(!night&&prediction===0){
      prediction=1;
      $('note').textContent='Richtig! '+note;
      ask();
      $('true').focus({preventScroll:true});
    }else{
      $('predict').hidden=true;
      $('note').textContent='Richtig! '+note+(night?' Schreibe nun deine Bedingung.':' Teste die Vorlage im Einzelschritt.');
      $('step').focus({preventScroll:true});
    }
  }
  $('true').onclick=()=>predict(true);
  $('false').onclick=()=>predict(false);
  function show(){
    const run=runs[mode],step=run?.step;
    $('back').disabled=!(run?.index>0);
    const values=step?.values??[];
    $('values').replaceChildren();
    for(const [name,value] of values){
      const chip=document.createElement('span');
      chip.textContent=name+' = '+value;
      $('values').append(chip);
    }
    const sourceLine=run?.errorLine||step?.line;
    // The paths plan reuses the decision block without the first two assignments.
    const line=displayLine(mode,sourceLine);
    const prefix=stepLabel(mode,sourceLine);
    $('note').classList.toggle('error',!!run?.error);
    const task=$('task').value;
    const counts={stock:9,delivery:11,route:22,paths:4,crossing:2,night:4};
    const prompts={stock:'Wie viele Bündel bleiben übrig?',delivery:'Was erwartest du bei genau 8 Bündeln?',
      route:'Teste 8 und 9 mit beiden Wegzuständen.',paths:draft.bridge&&draft.trail?'Beide Wege sind frei. Kommt Piko auch dann ans Ziel?':
        draft.bridge||draft.trail?'Nur '+(draft.bridge?'die Brücke':'der Pfad')+' ist frei. Kommt Piko ans Ziel?':
        'Beide Wege sind gesperrt. Was erwartest du?'};
    $('note').textContent=run?.error?(run.errorLine?prefix:'')+run.error:
      run?.ok?'Geschafft! Ausgabe: '+run.result+' · Alle '+counts[task]+' Fälle stimmen.':
      step?prefix+step.note:prompts[task]||'';
    $('predict').hidden=!crossing||!!run;
    if(!$('predict').hidden){prediction=0;ask();}
    $('example').hidden=!run?.example;
    $('next').hidden=!run?.ok||night||!isOpen($('task').options[$('task').selectedIndex+1].value);
    const input=run?.example?.input??draft.input;
    const result=run?.sceneValue??step?.output;
    window.PikoEffects?.pantry(task,result,input);
    const display=$('scene');
    if(!display.hidden)$('bundles').replaceChildren(display);
    else if(!$('bundles').contains(items[0]))$('bundles').replaceChildren(...items,display);
    $('fork').querySelectorAll('[data-line]').forEach(el=>el.classList.toggle('active',delivery&&mode==='plan'&&Number(el.dataset.line)===line));
    Array.from($('rows').children).forEach((el,i)=>{
      const active=!delivery&&mode==='plan'&&i+1===line;
      el.classList.toggle('active',active);
      if(active){
        // Nur den Plan bewegen, nicht den gesamten Dialog vom Ergebnis wegziehen.
        const rows=$('rows'),box=rows.getBoundingClientRect(),row=el.getBoundingClientRect();
        if(row.top<box.top)rows.scrollTop+=row.top-box.top;
        else if(row.bottom>box.bottom)rows.scrollTop+=row.bottom-box.bottom;
      }
    });
    if(mode==='python'){
      const editor=$('code');
      editor.classList.toggle('tracing',!!line);
      if(line){
        editor.style.setProperty('--active-row',line-1);
        editor.scrollTop=Math.max(0,(line-3)*parseFloat(getComputedStyle(editor).lineHeight));
      }
    }
  }
  function change(both=false){
    hideComparison();
    runs[mode]=null;
    if(both)runs.python=runs.plan=null;
    show();remember();
  }
  function draw(){
    const host=$('rows');
    host.replaceChildren();
    draft.plan.forEach((row,i)=>{
      const box=document.createElement('div');box.className='pantry-row';box.tabIndex=0;
      const label='Block '+(i+1)+' · ';
      const kind=document.createElement('select');
      kind.setAttribute('aria-label',label+'Art');
      for(const [key,text] of Object.entries(Pantry.kinds))kind.add(new Option(text,key));
      kind.value=row.kind;
      kind.onchange=()=>{row.kind=kind.value;draw();change();host.children[i].focus();host.children[i].firstChild.focus();};
      box.append(kind);
      const caption=document.createElement('span');caption.className='ns-caption';
      box.append(caption);
      function describe(){
        const name=row.name||'Name',value=row.expr||'Wert';
        caption.textContent=row.kind==='input'?'Eingabe: '+name:row.kind==='output'?'Ausgabe: '+value:name+' ← '+value;
      }
      describe();
      function field(key,title){
        const el=document.createElement('input');
        el.className=key;el.maxLength=key==='name'?32:128;el.placeholder=title;
        el.value=row[key];el.autocomplete='off';el.spellcheck=false;
        el.setAttribute('aria-label',label+title);
        el.oninput=()=>{row[key]=el.value;describe();change();};
        box.append(el);
      }
      if(row.kind!=='output')field('name','Name');
      if(row.kind==='set'){
        const arrow=document.createElement('span');arrow.textContent='←';box.append(arrow);
      }
      if(row.kind!=='input')field('expr','Wert');
      const remove=document.createElement('button');remove.type='button';remove.textContent='×';
      remove.setAttribute('aria-label',label+'Entfernen');
      remove.onclick=()=>{draft.plan.splice(i,1);draw();change();};
      box.append(remove);host.append(box);
    });
    $('add').disabled=draft.plan.length>=24;
  }
  function select(next){
    mode=next;
    const plan=mode==='plan';
    $('python').setAttribute('aria-pressed',String(!plan));
    $('blocks').setAttribute('aria-pressed',String(plan));
    $('code').hidden=plan;$('plan').hidden=!plan;
    show();
  }
  $('add').onclick=()=>{
    draft.plan.push({kind:'set',name:'',expr:''});draw();change();
    $('rows').lastChild.focus();$('rows').lastChild.firstChild.focus();
  };
  // Follow the template, never execute or overwrite the learner's draft.
  function readingQuiz(){
    const raw=$('input').value.trim(),valid=Pantry.validAmount(raw,8);
    const a=$('read-a'),b=$('read-b'),note=$('read-note'),question=$('read-question');
    a.hidden=b.hidden=!valid;
    if(!valid){
      note.textContent='Gib bei „Abgeben“ eine ganze Zahl von 0 bis 8 ein.';
      question.textContent='';
      return;
    }
    const text='"'+raw+'"',number=String(Number(raw));
    const quiz=[
      ['Was liefert input()?',text+' · Text',number+' · Zahl',0,
        'Auch Ziffern kommen zuerst als Text an. Woran erkennst du Text?',
        'input() liest '+text+' als Text. Die Anführungszeichen zeigen den Typ an.'],
      ['Was liefert int(input())?',text+' · Text',number+' · Zahl',1,
        'int() wandelt den gelesenen Text in eine ganze Zahl um.',
        'int('+text+') ergibt die Zahl '+number+'. Jetzt kannst du damit rechnen.'],
      ['Welcher Name erhält diese Zahl?', 'menge','vorrat',0,
        'Schau links vom Gleichheitszeichen. vorrat hat schon den Wert 8.',
        'menge = '+number+' · Erst lesen, dann umwandeln, dann zuweisen. Im Plan steht dafür „Eingabe: menge“.']
    ];
    let i=0;
    function render(message){
      note.textContent=message;
      const row=quiz[i];
      question.textContent=row?(i+1)+'/3 · '+row[0]:'Ändere „Abgeben“ oben, zum Beispiel auf '+(raw==='03'?'0':'03')+'. Was ändert sich?';
      a.textContent=row?row[1]:'Noch einmal';
      b.textContent=row?row[2]:'Zur Eingabe';
    }
    function answer(choice){
      const row=quiz[i];
      if(!row){
        if(choice===1)$('input').focus();
        else readingQuiz();
        return;
      }
      if(choice!==row[3])return render(row[4]);
      i++;
      render(row[5]);
    }
    a.onclick=()=>answer(0);
    b.onclick=()=>answer(1);
    render('Bei „Abgeben“ steht '+raw+'. Lies die Vorlage von innen nach außen.');
  }
  $('input').oninput=()=>{draft.input=$('input').value;if(!delivery)readingQuiz();change(true);};
  $('code').oninput=()=>{draft.code=$('code').value;change();};
  $('python').onclick=()=>{select('python');remember();};
  $('blocks').onclick=()=>{select('plan');remember();};
  $('reset').onclick=()=>{
    runs[mode]=null;
    if(mode==='python'){$('code').setSelectionRange(0,0);$('code').scrollTop=0;}
    show();remember();
  };
  function revealFeedback(){
    // Falls der Platz reicht, Entwurf, Steuerung und Ergebnis zusammen zeigen.
    const box=dialog.getBoundingClientRect(),result=$('feedback').getBoundingClientRect();
    const controls=$('step').parentElement.getBoundingClientRect();
    const source=$(mode==='python'?'code':'plan').getBoundingClientRect();
    const height=dialog.clientHeight-16;
    const top=[source.top,controls.top,result.top].find(y=>result.bottom-y<=height)??result.top;
    const visibleTop=box.top+dialog.clientTop+8;
    if(top<visibleTop||result.height>height)dialog.scrollTop+=top-visibleTop;
    else if(result.bottom>visibleTop+height)dialog.scrollTop+=result.bottom-visibleTop-height;
  }
  function atStep(trace,index){
    const step=trace.steps[index];
    if(step){
      const last=index===trace.steps.length-1;
      return {trace,index,step,next:last&&!trace.error?0:index+1};
    }
    if(index===trace.steps.length&&trace.error)return {trace,index,error:trace.error,errorLine:trace.line,step:trace.steps.at(-1)};
    return null;
  }
  function navigate(back){
    const current=runs[mode];
    if(back&&!(current?.index>0))return;
    // Keep each trace only until the corresponding draft or input changes.
    const trace=current?.trace??(delivery?Pantry.deliveryTrace(draft,mode):Pantry.trace(draft,mode));
    const index=back?current.index-1:(current?.next??0);
    runs[mode]=atStep(trace,index);
    show();remember();
    if(back&&$('back').disabled)$('step').focus();
    revealFeedback();
  }
  $('step').onclick=()=>navigate(false);
  $('back').onclick=()=>navigate(true);
  const isOpen=id=>mastery.open?.(id)??true;
  function drawMastery(){
    for(const option of $('task').options){
      option.textContent=option.textContent.replace(/ ✓$/,'')+(mastery.has(option.value)?' ✓':'');
      option.disabled=!isOpen(option.value);
    }
  }
  $('check').onclick=()=>{
    const result=delivery?Pantry.deliveryCheck(draft,mode):Pantry.check(draft,mode);
    if(!result.error&&mastery.write&&['stock','delivery'].includes($('task').value)&&!mastery.has($('task').value)){
      if(mode==='plan')result.error='Der Plan stimmt. Schreibe jetzt selbst das Python-Programm.';
      else if(delivery&&!pantryPython.parse(draft.code).some(n=>n.k==='if'&&n.other?.length))
        result.error='Deine Antworten stimmen. Nutze für diese Aufgabe if und else.';
    }
    // Never highlight the current branch for a failure in another scenario.
    const other=result.example&&Object.entries(result.example).some(([k,v])=>draft[k]!==v);
    const stopped=result.error&&result.line&&result.line!==result.steps.at(-1)?.line;
    runs[mode]={index:other?undefined:result.steps.length-(stopped?0:1),
      step:other?null:result.steps.at(-1),error:result.error,errorLine:other?null:result.line,
      ok:!result.error,result:result.shown??result.result,example:result.example};
    // Bei einer abweichenden Testeingabe genau diesen Lauf darstellen.
    const task=$('task').value;
    if(task==='stock'||task==='delivery'){
      const actual=other?(delivery?Pantry.deliveryTrace:Pantry.trace)(draft,mode,result.example.input):result;
      runs[mode].sceneValue=actual.result;
    }
    if(!result.error){delete stock.resume;mastery.add($('task').value);drawMastery();save();}
    else remember();
    show();
    revealFeedback();
  };
  $('close').onclick=()=>dialog.close();
  $('next').onclick=()=>{
    $('task').selectedIndex++;
    chooseTask();remember();
    dialog.scrollTop=0;
    $('task').focus({preventScroll:true});
  };
  function drawCrossing(){
    $('barrier').setAttribute('aria-pressed',String(draft.blocked));
    $('barrier').querySelector('strong').textContent=draft.blocked?'gesperrt':'frei';
    $('lamp').setAttribute('aria-pressed',String(!!draft.lit));
    $('lamp').querySelector('strong').textContent=draft.lit?'an':'aus';
  }
  $('barrier').onclick=()=>{draft.blocked=!draft.blocked;drawCrossing();change(true);};
  $('lamp').onclick=()=>{draft.lit=!draft.lit;drawCrossing();change(true);};
  $('negate').onchange=()=>{draft.negate=$('negate').value==='inverse';change();};
  function displayLine(view,line){
    return (paths||crossing)&&view==='plan'&&line?line+2:line;
  }
  function stepLabel(view,sourceLine){
    const line=displayLine(view,sourceLine);
    if(!line)return '';
    if(delivery&&view==='plan')return ({1:'Vorrat',2:'Eingabe',3:'Vergleich',4:'Ja-Zweig',6:'Nein-Zweig'})[line]+' · ';
    return (view==='plan'?'Block ':'Zeile ')+line+' · ';
  }
  function hideComparison(){
    $('diff').hidden=true;
    $('why').open=false;
    $('jump').onclick=null;
    $('replay').onclick=null;
    $('compare').setAttribute('aria-expanded','false');
  }
  $('compare').onclick=()=>{
    if(!$('diff').hidden){hideComparison();return;}
    const result=Pantry.compare(draft);
    $('summary').textContent=result.equal?
      'Gleiches Ergebnis in allen '+result.equal+' Fällen. Beide können denselben Fehler haben. Nutze „Prüfen“ für die Aufgabe.':
      result.situation+' · '+(result.error?'Vergleich nicht möglich. '+result.error:
        'Python: '+result.python+' · Struktogramm: '+result.plan+'. Wo unterscheiden sich die beiden Abläufe?');
    $('replay').hidden=!result.example;
    $('why').hidden=!result.positions;
    if(result.positions){
      for(const [view,{trace,index}] of Object.entries(result.positions)){
        const list=$(view+'-steps');
        list.replaceChildren();
        for(const step of trace.steps.slice(Math.max(0,index-2),index+1)){
          const item=document.createElement('li');
          item.textContent=stepLabel(view,step.line)+step.note;
          list.append(item);
        }
      }
      $('jump').onclick=()=>applyExample(result.example,result.positions);
    }
    $('replay').onclick=()=>applyExample(result.example);
    $('diff').hidden=false;
    $('compare').setAttribute('aria-expanded','true');
  };
  $('example').onclick=()=>applyExample(runs[mode]?.example);
  function applyExample(example,positions){
    if(!example)return;
    Object.assign(draft,example);
    if(paths){drawPath('bridge');drawPath('trail');}
    else if(crossing)drawCrossing();
    else{
      $('input').value=draft.input;
      if(route)$('free').value=draft.free?'free':'blocked';
      if(!delivery)readingQuiz();
    }
    change(true);
    if(positions){
      Object.assign(runs,positions);
      show();remember();
    }
    $(positions&&!$('back').disabled?'back':'step').focus();
    if(positions)revealFeedback();
  }
  function drawPath(key){
    const button=$(key);
    button.setAttribute('aria-pressed',String(draft[key]));
    button.querySelector('strong').textContent=draft[key]?'frei':'gesperrt';
  }
  for(const key of ['bridge','trail'])$(key).onclick=()=>{
    draft[key]=!draft[key];drawPath(key);change(true);
  };
  function startBasket(full){
    const quiz=Pantry.basketQuiz(full);
    const note=$('basket-note'),next=$('basket-next');
    const fields=['truth','arm','word'];
    function clearAnswer(){
      note.textContent='';
      next.hidden=true;
    }
    clearAnswer();
    $('basket-code').textContent=quiz.source;
    for(const key of fields){
      $(key).value='';
      $(key).onchange=clearAnswer;
    }
    $('basket-check').onclick=()=>{
      const wrong=fields.find(key=>$(key).value!==quiz[key]);
      if(wrong){
        const hints={
          truth:'== prüft Gleichheit. Vergleiche den Wert von frei mit 0.',
          arm:'True führt in den Ja-Zweig (if), False in den Nein-Zweig (else).',
          word:'Lies nur das print im gewählten Zweig. Der Zweigname ist nicht die Ausgabe.'
        };
        note.textContent=$(wrong).value?hints[wrong]:'Wähle noch eine Antwort aus.';
        $(wrong).focus();
        return;
      }
      note.textContent='Richtig! '+quiz.truth+' → '+(full?'Ja-Zweig':'Nein-Zweig')+' → „'+quiz.word+'“. '+
        (full?'Der Korb ist voll. Es passt nichts mehr hinein.':'Zwei Plätze sind frei. Ein Bündel passt noch hinein.');
      next.textContent=full?'Mit zwei freien Plätzen':'Mit vollem Korb';
      next.hidden=false;
    };
    next.onclick=()=>{startBasket(!full);$('truth').focus();};
  }
  function chooseTask(){
    hideComparison();
    const task=$('task').value;
    route=task==='route';
    paths=task==='paths';
    night=task==='night';
    crossing=night||task==='crossing';
    delivery=task!=='stock';
    draft=delivery?stock[task]:stock;
    $('tips').hidden=$('debug').hidden=!['stock','delivery'].includes(task);
    $('debug').open=false;
    const template=Pantry.starter();
    $('bug').value=delivery?template.delivery.code:template.code;
    $('debug-note').textContent='';
    $('debug-check').onclick=()=>{
      const trial={...draft,code:$('bug').value};
      const run=delivery?Pantry.deliveryCheck(trial,'python'):Pantry.check(trial,'python');
      $('debug-note').textContent=run.error||'✓ Fehler gefunden!';
    };
    const tips=delivery?['Reicht der Vorrat auch bei genau acht?','if … :\n    …\nelse:\n    …',
      'if temperatur < 10:\n    print("Schal")\nelse:\n    print("Jacke")']:
      ['Welche Menge wird kleiner?','menge = int(…)\nrest = …\nprint(…)','tage = int(input())\nfrei = 14 - tage\nprint(frei)'];
    let tip=0;
    $('tip').textContent='Tipp 1 von 3';$('hint').textContent='';
    $('tip').onclick=()=>{
      $('hint').textContent=tips[tip];
      tip=(tip+1)%tips.length;$('tip').textContent='Tipp '+(tip+1)+' von 3';
    };
    runs.python=runs.plan=null;
    $('stock-task').hidden=$('sequence-help').hidden=$('rows').hidden=$('add').hidden=delivery;
    $('fork').hidden=!delivery;
    const showDecision=visible=>{
      $('add-decision').hidden=visible;
      for(const row of $('fork').querySelectorAll('.delivery-condition,.delivery-branches'))row.hidden=!visible;
    };
    showDecision(task!=='delivery'||!!(draft.op||draft.yes||draft.no));
    $('add-decision').onclick=()=>{showDecision(true);$('op').focus();};
    $('delivery-task').hidden=$('decision-help').hidden=task!=='delivery';
    $('branch-quiz').hidden=task!=='delivery';
    if(task==='delivery')startBasket(true);
    $('route-task').hidden=$('route-help').hidden=$('road').hidden=!route;
    $('link').hidden=!route&&!paths&&!night;
    $('stock').hidden=$('comparison').hidden=paths||crossing;
    $('paths').hidden=$('paths-help').hidden=$('first').hidden=!paths;
    $('crossing').hidden=$('crossing-help').hidden=$('negative').hidden=!crossing;
    $('night-task').hidden=$('lamp').hidden=$('night-tip').hidden=!night;
    $('crossing-task').hidden=night;
    $('second').textContent=night?'Licht an':paths?'Pfad frei':'Weg frei';
    $('fork').querySelectorAll('[data-line="1"],[data-line="2"]').forEach(el=>el.hidden=paths||crossing);
    if(crossing){
      drawCrossing();
      $('negate').value=draft.negate?'inverse':'plain';
    }
    if(paths){drawPath('bridge');drawPath('trail');}
    if(route){
      $('free').value=draft.free?'free':'blocked';
      $('free').onchange=()=>{draft.free=$('free').value==='free';change(true);};
    }
    $('label').textContent=delivery?'Bestellung':'Abgeben';
    $('input').setAttribute('aria-label',delivery?'Bestellte Bündel von 0 bis 10':'Abgegebene Bündel von 0 bis 8');
    $('input').value=draft.input??'';
    if(!delivery)readingQuiz();
    $('code').rows=paths||crossing?4:delivery?6:5;
    $('code').value=draft.code;
    $('code').scrollTop=0;
    $('help').open=false;
    PythonLab.show($('basics'),task);
    if(delivery){
      for(const key of ['op','yes','no','join']){
        if(!Object.hasOwn(draft,key))continue;
        $(key).value=draft[key];
        $(key).onchange=()=>{draft[key]=$(key).value;change();};
      }
    }else draw();
    show();
  }
  drawMastery();
  const marker=stock.resume;
  const resume=marker&&isOpen(marker.task)?marker:null;
  $('task').value=resume?.task??first;
  $('task').onchange=()=>{chooseTask();remember();};
  chooseTask();
  if(resume){
    for(const key of ['python','plan']){
      if(resume[key]===undefined)continue;
      const trace=delivery?Pantry.deliveryTrace(draft,key):Pantry.trace(draft,key);
      runs[key]=atStep(trace,resume[key]);
    }
  }
  const restored=runs.python||runs.plan;
  if(marker&&!restored){
    delete stock.resume;
    $('task').value=first;
    chooseTask();
  }
  select(restored?resume.mode:'python');
  dialog.showModal();dialog.scrollTop=0;
  if(runs[mode]){show();revealFeedback();}
}
