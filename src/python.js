'use strict';
// Gemeinsamer Python-Kern für alle Aufgaben: Spielwelt, Vorratskammer, Schreibwerkstatt und Funktionen. Siehe docs/LAUFZEIT.md.
// sensoren liefert Werte für Sensoren wie weg_frei, fest oder als Funktion für eine Welt, die sich verändert. logik meldet jeden Vergleich und jede Verknüpfung.
// befehle nennt zusätzliche Befehle ohne Werte, zum Beispiel drehe_links. Jeder Aufruf meldet 'befehl'.
// ersatz tauscht Rückgabewerte aus. So zeigt sich, ob ein Programm wirklich damit rechnet.
// Jede Anweisung liefert vor der Ausführung ihre Zeile (art 'zeile').
// schleifen nennt bei jedem Ereignis die offenen Schleifen, for mit der Anzahl der Durchläufe.
// Aufruf, Rückgabe, Zuweisung, Bedingung, Schleifenende, Befehl und Ausgabe melden zusätzlich, was gerade passiert ist.
(function(root){
class Fehler extends Error{constructor(art,text,line){super(text);this.art=art;this.line=line;}}
const KEY=new Set('and or not if elif else while for in def return break continue pass True False None'.split(' '));
const FREMD=new Set('import from class try except finally with lambda global nonlocal del assert raise yield async await is as'.split(' '));
const ESCAPES={n:'\n',r:'\r',t:'\t',b:'\b',f:'\f'};
const klartext=s=>s.replace(/\\(?:u(.{4})|(.))/g,(_,hex,c)=>hex?String.fromCharCode(parseInt(hex,16)):ESCAPES[c]??c);
// Zerlegt f"Es bleiben {rest}" in Texte und Ausdrücke. {{ und }} stehen für einzelne Klammern.
function teile(roh,line){
 const fail=(art,msg)=>{throw new Fehler(art,msg,line);},out=[];let fest='',i=0;
 while(i<roh.length){
  const c=roh[i];
  if(c==='\\'){const n=roh[i+1]==='u'?6:2;fest+=klartext(roh.slice(i,i+n));i+=n;continue;}
  if(c!=='{'&&c!=='}'){fest+=c;i++;continue;}
  if(roh[i+1]===c){fest+=c;i+=2;continue;}
  if(c==='}')fail('SyntaxError','Im f-Text steht eine } ohne passende {.');
  let j=i+1,tief=0,zitat='';
  for(;j<roh.length;j++){
   const d=roh[j];
   if(zitat){if(d==='\\')j++;else if(d===zitat)zitat='';continue;}
   if(d==='"'||d==="'")zitat=d;else if(d==='(')tief++;else if(d===')')tief--;
   else if(d==='#')fail('SyntaxError','Zwischen { und } darf kein # stehen.');
   else if(d==='{')fail('SyntaxError','Im f-Text fehlt eine schließende geschweifte Klammer }.');
   else if(d==='}')break;
   else if(!tief&&(d===':'||d==='!'&&roh[j+1]!=='='||d==='='&&!/[=!<>]/.test(roh[j-1])&&roh[j+1]!=='='))
    fail('Umfang','Zusätze wie :.2f oder = in den geschweiften Klammern gehören hier noch nicht zum Umfang. Schreibe nur den Namen oder die Rechnung hinein.');
  }
  if(j>=roh.length)fail('SyntaxError','Im f-Text fehlt eine schließende geschweifte Klammer }.');
  const tok=tokens(roh.slice(i+1,j),line);
  if(!tok.length)fail('SyntaxError','Zwischen { und } fehlt ein Name oder eine Rechnung.');
  if(fest)out.push(fest);fest='';out.push(tok);i=j+1;
 }
 if(fest)out.push(fest);
 return out;
}
// Auch Namen aus Python dürfen im eigenen Programm selbst definiert werden.
// Erst bei der Suche nach einem fehlenden Namen den Sprachumfang erklären.
const outside=new Set(('all any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter format frozenset getattr globals hasattr hash help hex id isinstance issubclass iter list locals map max memoryview min next object oct open ord pow property repr reversed round set setattr slice sorted staticmethod sum super tuple type vars zip __import__').split(' '));
function assignmentHint(a,unknown){
 if(a.k==='cmp'&&a.rest.length===1&&a.rest[0][0]==='=='&&a.a.k==='name'&&unknown(a.a.id))
  return 'Zum Zuweisen brauchst du ein einzelnes =. Mit == vergleichst du zwei Werte.';
}
function nameHint(id,call=false){
 if(outside.has(id))return id+'() gibt es in Python, gehört hier aber noch nicht zum Umfang.';
 if(call)return 'Den Namen '+id+' gibt es noch nicht. Prüfe Schreibweise und Reihenfolge.';
 return id+' hat noch keinen Wert. Weise vorher etwas zu, zum Beispiel '+id+' = 8. Für Text brauchst du Anführungszeichen.';
}
function tokens(text,line){
 const out=[],re=/\s*(?:(#.*)|(\d+(?![\w.]))|((?![fF]["'])[A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)|([fF]?"(?:[^"\\]|\\["'\\nrtbf]|\\u[\da-fA-F]{4})*"|[fF]?'(?:[^'\\]|\\["'\\nrtbf]|\\u[\da-fA-F]{4})*')|(\/\/=|\/\/|[-+*%]=|[=!<>]=|[-+*%<>=(),:]))/y;
 text=text.trimEnd();
 while(re.lastIndex<text.length){
  const at=re.lastIndex,m=re.exec(text);
  // Nur am aktuellen Token prüfen: Texte und Kommentare bleiben unangetastet.
  if(!m||m[5]==='*'){
   const rest=text.slice(at).trimStart();
   if(rest.startsWith(';'))throw new Fehler('Umfang','Schreibe jede Anweisung in eine eigene Zeile.',line);
   const feature=rest.startsWith('[')?'Listen und Indexzugriffe':/^\.[a-zA-Z_]/.test(rest)?'Methoden und Attribute':
    rest.startsWith('**')?'Potenzen mit **':/^\d+(?:_\d+)+\b/.test(rest)?'Unterstriche in Zahlen':null;
   if(feature)throw new Fehler('Umfang',feature+' gibt es in Python. Das gehört hier aber noch nicht zum Umfang.',line);
  }
  if(!m&&/^\s*\d+\.\d/.test(text.slice(at)))throw new Fehler('Umfang','Kommazahlen gehören hier noch nicht zum Umfang. Nutze ganze Zahlen.',line);
  if(!m&&/^\s*\//.test(text.slice(at)))throw new Fehler('Umfang','Mit / entsteht in Python eine Kommazahl. Die gehört hier noch nicht zum Umfang. Für ganze Zahlen gibt es // und den Rest mit %.',line);
  const zitat=!m&&text.slice(at).match(/^\s*[fF]?(["'])(.*)$/);
  if(zitat&&!zitat[2].replace(/\\./g,'').includes(zitat[1]))throw new Fehler('SyntaxError','Dem Text fehlt das schließende Anführungszeichen '+zitat[1]+'.',line);
  const fremd={'!':'In Python heißt die Verneinung not. Schreibe sie vor die Bedingung.','&':'In Python verknüpfst du Bedingungen mit and, nicht mit &&.','|':'In Python verknüpfst du Bedingungen mit or, nicht mit ||.'};
  if(!m&&fremd[text.slice(at).trim()[0]])throw new Fehler('SyntaxError',fremd[text.slice(at).trim()[0]],line);
  if(!m&&/^\s*[„“”‚‘’«»]/.test(text.slice(at)))throw new Fehler('SyntaxError','Python braucht gerade Anführungszeichen, zum Beispiel "Rest".',line);
  if(!m)throw new Fehler('SyntaxError','Dieses Zeichen verstehe ich hier nicht: '+text.slice(at).trim()[0],line);
  if(m[1]!==undefined)break;
  if(m[2]!==undefined){
   if(/^0\d*[1-9]/.test(m[2]))throw new Fehler('SyntaxError','Eine Zahl beginnt nicht mit 0.',line);
   out.push({t:'num',v:zahl(+m[2],line)});
  }else if(m[3]!==undefined){
   if(FREMD.has(m[3]))throw new Fehler('SyntaxError',m[3]+' gehört hier noch nicht zum Umfang.',line);
   out.push({t:KEY.has(m[3])?m[3]:'name',v:m[3]});
  }else if(m[4]!==undefined)out.push(/^f/i.test(m[4])?{t:'fstr',v:m[4],teile:teile(m[4].slice(2,-1),line)}:{t:'str',v:klartext(m[4].slice(1,-1))});
  else out.push({t:m[5],v:m[5]});
 }
 return out;
}
function zahl(n,line){if(!Number.isSafeInteger(n))throw new Fehler('Grenze','Die Zahl ist für diese Übung zu groß.',line);return n===0?0:n;}
function parse(src){
 const rows=[];
 src.replace(/\r/g,'').split('\n').forEach((raw,i)=>{
  if(/^\s*(#|$)/.test(raw))return;
  const pad=raw.match(/^\s*/)[0];
  if(pad.includes('\t'))throw new Fehler('SyntaxError','Rücke mit Leerzeichen ein, nicht mit Tabulator.',i+1);
  rows.push({line:i+1,pad:pad.length,tok:tokens(raw,i+1)});
 });
 let r=0,tok,p,line;
 const peek=()=>tok[p]?.t,fail=text=>{throw new Fehler('SyntaxError',text,line);};
 const need=(t,text)=>{if(peek()!==t)fail(text||'Hier fehlt '+t+'.');return tok[p++];};
 const open=()=>{tok=rows[r].tok;p=0;line=rows[r].line;};
 const end=()=>{if(p<tok.length)fail(peek()==='='?'Zum Vergleichen brauchst du ==.':'Nach „'+tok[p-1]?.v+'“ passt „'+tok[p].v+'“ nicht.');};
 const binary=(ops,next)=>()=>{let a=next();while(ops.includes(peek())){const op=tok[p++].t;a={k:'bin',op,a,b:next(),line};}return a;};
 const atom=()=>{
  const x=tok[p++];if(!x)fail('Hier fehlt noch ein Wert.');
  if(x.t==='num'||x.t==='str')return{k:'val',v:x.v};
  if(x.t==='fstr')return{k:'fstr',line,teile:x.teile.map(teil=>{
   if(typeof teil==='string')return teil;
   const davor=[tok,p];tok=teil;p=0;const a=test();end();[tok,p]=davor;return a;
  })};
  if(x.t==='True'||x.t==='False')return{k:'val',v:x.t==='True'};
  if(x.t==='None')return{k:'val',v:null};
  if(x.t==='('){const a=test();need(')','Hier fehlt eine schließende Klammer.');return a;}
  if(x.t!=='name')fail('„'+x.v+'“ passt hier nicht.');
  if(peek()!=='(')return{k:'name',id:x.v,line};
  if(x.v==='float')throw new Fehler('Umfang','float() erzeugt Kommazahlen. Die gehören hier noch nicht zum Umfang. Nutze int() für ganze Zahlen.',line);
  p++;const args=[];while(peek()!==')'){
   if(peek()==='name'&&tok[p+1]?.t==='=')throw new Fehler('Umfang','Angaben wie '+tok[p].v+'= gehören hier noch nicht zum Umfang.'+(x.v==='print'?' print trennt Werte von selbst mit einem Leerzeichen und beginnt danach eine neue Zeile.':''),line);
   args.push(test());if(peek()!==')')need(',','Trenne die Werte mit einem Komma oder schließe die Klammer.');}p++;
  return{k:'call',id:x.v,args,line};
 };
 const unary=()=>peek()==='-'||peek()==='+'?{k:'sign',op:tok[p++].t,a:unary(),line}:atom();
 const sum=binary(['+','-'],binary(['*','//','%'],unary));
 const compare=()=>{const a=sum(),rest=[];while(['==','!=','<','>','<=','>='].includes(peek()))rest.push([tok[p++].t,sum()]);return rest.length?{k:'cmp',a,rest,line}:a;};
 const not=()=>peek()==='not'?(p++,{k:'not',a:not()}):compare();
 const logic=(op,next)=>()=>{let a=next();while(peek()===op){p++;a={k:op,a,b:next()};}return a;};
 const test=logic('or',logic('and',not));
 const suite=(fn,loop)=>{
  if(peek()==='=')fail('Zum Vergleichen brauchst du ==.');
  need(':','Am Ende dieser Zeile fehlt ein Doppelpunkt.');
  if(p<tok.length)throw new Fehler('Umfang','Schreibe die Anweisung nach dem Doppelpunkt in die nächste Zeile und rücke sie um vier Leerzeichen ein.',line);
  const pad=rows[r].pad;r++;
  if(!rows[r]||rows[r].pad<=pad)fail('Nach dem Doppelpunkt gehört mindestens eine eingerückte Zeile.');
  return block(rows[r].pad,fn,loop);
 };
 const block=(pad,fn,loop)=>{
  const body=[];
  while(rows[r]&&rows[r].pad>=pad){open();if(rows[r].pad>pad)fail('Diese Zeile ist zu weit eingerückt.');body.push(statement(fn,loop));}
  if(rows[r]&&rows[r].pad>0&&!pads.includes(rows[r].pad)){open();fail('Diese Einrückung passt zu keinem Block darüber.');}
  return body;
 };
 const pads=[];
 const inner=(fn,loop)=>{pads.push(rows[r].pad);const b=suite(fn,loop);pads.pop();return b;};
 const statement=(fn,loop)=>{
  const at=line,t=peek();
  if(tok.some((x,i)=>i>0&&x.t==='if')&&tok.some(x=>x.t==='else'))
   throw new Fehler('Umfang','Diese Kurzform gehört hier noch nicht zum Umfang. Nutze if und else in eigenen Zeilen.',line);
  if(t==='name'&&((tok[1]?.t===','&&tok.some(x=>x.t==='='))||
     (tok[1]?.t==='='&&tok[2]?.t==='name'&&tok[3]?.t==='=')))
   throw new Fehler('Umfang','Weise hier jede Variable in einer eigenen Zeile zu.',line);
  if((t==='def'&&tok.some((x,i)=>x.t===':'&&tok[i-1]?.t==='name'))||(t==='name'&&tok[1]?.t===':'))
   throw new Fehler('Umfang','Typangaben gehören hier noch nicht zum Umfang. Lass den Typ nach dem Namen weg.',line);
  if(t==='if'){
   p++;const node={k:'if',line:at,test:test()};node.body=inner(fn,loop);
   const pad=rows.find(x=>x.line===at).pad,next=rows[r];
   if(next&&next.pad===pad&&next.tok[0]?.t==='elif'){open();tok[0]={t:'if',v:'if'};node.other=[statement(fn,loop)];}
   else if(next&&next.pad===pad&&next.tok[0]?.t==='else'){open();p=1;node.other=inner(fn,loop);}
   return node;
  }
  if(t==='while'){p++;const c=test();return{k:'while',line:at,test:c,body:inner(fn,true)};}
  if(t==='for'){
   p++;const id=need('name','Nach for steht ein Variablenname.').v;need('in');const it=test();
   if(it.k!=='call'||it.id!=='range')fail('Eine Zählschleife braucht hier range(...).');
   return{k:'for',line:at,id,args:it.args,body:inner(fn,true)};
  }
  if(t==='def'){
   if(fn||pads.length)fail('Definiere Funktionen ganz links.');
   p++;const id=need('name','Nach def steht der Funktionsname.').v,params=[];need('(','Nach dem Namen fehlen Klammern.');
   while(peek()!==')'){const n=need('name','Hier fehlt ein Parametername.').v;if(params.includes(n))fail('Der Parameter '+n+' kommt doppelt vor.');params.push(n);if(peek()!==')')need(',');}
   p++;const scope=new Set(params),body=inner(scope,false);return{k:'def',line:at,id,params,body,locals:scope};
  }
  let node;
  if(t==='return'){if(!fn)fail('return gehört in eine Funktion.');p++;node={k:'return',line:at,a:p<tok.length?test():null};}
  else if(t==='break'||t==='continue'){if(!loop)fail(t+' gehört in eine Schleife.');p++;node={k:t,line:at};}
  else if(t==='pass'){p++;node={k:'pass',line:at};}
  else if(t==='name'&&['=','+=','-=','*=','//=','%='].includes(tok[1]?.t)){
   const id=tok[0].v,op=tok[1].t;p=2;const a=test();
   node={k:'set',line:at,id,a:op==='='?a:{k:'bin',op:op.slice(0,-1),a:{k:'name',id,line:at},b:a,line:at}};
  }else if(t==='elif'||t==='else')fail('Zu '+t+' fehlt das passende if.');
  else node={k:'expr',line:at,a:test()};
  end();r++;return node;
 };
 const program=rows.length?(open(),rows[0].pad?fail('Die erste Zeile darf nicht eingerückt sein.'):block(0,null,false)):[];
 const locals=(list,scope)=>{for(const n of list){if(n.k==='set'||n.k==='for')scope.add(n.id);if(n.body)locals(n.body,scope);if(n.other)locals(n.other,scope);}};
 program.filter(n=>n.k==='def').forEach(n=>locals(n.body,n.locals));
 return program;
}
const kind=v=>v===null?'NoneType':typeof v==='number'?'int':typeof v==='boolean'?'bool':typeof v==='string'?'str':v.range?'range':'function';
const text=v=>v===null?'None':v===true?'True':v===false?'False':typeof v==='object'?'<Funktion '+v.id+'>':String(v);
const truth=v=>typeof v==='object'?v!==null:Boolean(v);
const isNum=v=>typeof v==='number'||typeof v==='boolean';
function* run(src,{inputs=[],maxSteps=5000,maxDepth=100,ersatz={},befehle=[],sensoren={},logik=false,interactive=false,initial={},firstAssignment}={}){
 const program=parse(src),globals=new Map(Object.entries(initial)),out=[],queue=[...inputs];let steps=0,frame=null,depth=0,jetzt=0;const schleifen=[];
 // Nach dem ersten Lesen ist eine Zuweisung keine Initialisierung mehr.
 const usedGlobals=new Set();
 const err=(art,msg,line)=>{throw new Fehler(art,msg,line);};
 const look=(id,line,call=false)=>{
  if(frame&&frame.locals.has(id)){if(frame.vars.has(id))return frame.vars.get(id);err('UnboundLocalError',id+' hat in dieser Funktion noch keinen Wert.',line);}
  if(globals.has(id)){
   if(firstAssignment)usedGlobals.add(id);
   return globals.get(id);
  }
  if(BUILTIN[id])return{id,builtin:BUILTIN[id]};
  if(befehle.includes(id))return{id,befehl:true};
  if(Object.hasOwn(sensoren,id))return{id,sensor:true};
  const fehlt=new Fehler('NameError',nameHint(id,call),line);
  fehlt.wort=id;throw fehlt;
 };
 const put=(id,v)=>(frame?frame.vars:globals).set(id,v);
 const needInt=(v,line)=>isNum(v)?Number(v):err('TypeError','Hier wird eine ganze Zahl gebraucht, nicht '+kind(v)+'.',line);
 const count=(args,min,max,line)=>{if(args.length<min||args.length>max)err('TypeError','Die Anzahl der Werte in der Klammer passt nicht.',line);};
 const BUILTIN={
  print(a){out.push(a.map(text).join(' '));return null;},
  input(a,line){count(a,0,1,line);if(!queue.length)err('EOFError','Es fehlt eine Eingabe.',line);return String(queue.shift());},
  int(a,line){count(a,1,1,line);const v=a[0];if(isNum(v))return Number(v);if(typeof v!=='string')err('TypeError','int() braucht Text oder eine Zahl.',line);if(!/^\s*[-+]?\d+\s*$/.test(v))err('ValueError','„'+v+'“ lässt sich nicht in eine ganze Zahl umwandeln.',line);return zahl(Number(v),line);},
  str(a,line){count(a,1,1,line);return text(a[0]);},
  len(a,line){count(a,1,1,line);return typeof a[0]==='string'?[...a[0]].length:err('TypeError','len() zählt hier die Zeichen eines Textes.',line);},
  abs(a,line){count(a,1,1,line);return Math.abs(needInt(a[0],line));},
 };
 const calc=(op,a,b,line)=>{
  if(op==='+'&&typeof a==='string'&&typeof b==='string')return a+b;
  if(op==='*'&&(typeof a==='string'&&isNum(b)||typeof b==='string'&&isNum(a))){const [s,n]=typeof a==='string'?[a,b]:[b,a];if(s.length*n>10000)err('Grenze','Der Text wird zu lang.',line);return s.repeat(Math.max(0,Number(n)));}
  if(op==='%'&&typeof a==='string')err('Grenze','Textformatierung mit % gehört nicht zum Umfang.',line);
  if(!isNum(a)||!isNum(b))err('TypeError',kind(a)+' und '+kind(b)+' lassen sich mit '+op+' nicht verbinden.',line);
  a=Number(a);b=Number(b);
  if(op==='+')return zahl(a+b,line);if(op==='-')return zahl(a-b,line);if(op==='*')return zahl(a*b,line);
  if(b===0)err('ZeroDivisionError','Durch 0 kann man nicht teilen.',line);
  const rest=((a%b)+b)%b;return op==='%'?zahl(rest,line):zahl((a-rest)/b,line);
 };
 const relate=(op,a,b,line)=>{
  const same=isNum(a)&&isNum(b)?Number(a)===Number(b):a===b;
  if(op==='==')return same;if(op==='!=')return!same;
  if(!(isNum(a)&&isNum(b)||typeof a==='string'&&typeof b==='string'))err('TypeError',kind(a)+' und '+kind(b)+' haben keine Reihenfolge.',line);
  if(typeof a==='string'){const x=[...a],y=[...b];let i=0;while(i<x.length&&i<y.length&&x[i]===y[i])i++;a=i<x.length?x[i].codePointAt(0):-1;b=i<y.length?y[i].codePointAt(0):-1;}
  return op==='<'?a<b:op==='>'?a>b:op==='<='?a<=b:a>=b;
 };
 function* value(n){
  switch(n.k){
   case'val':return n.v;
   case'name':return look(n.id,n.line);
   case'fstr':{let s='';for(const x of n.teile)s+=typeof x==='string'?x:text(yield*value(x));return s;}
   case'sign':{const v=yield*value(n.a);const x=needInt(v,n.line);return n.op==='-'?zahl(-x,n.line):x;}
   case'not':{const v=yield*value(n.a);if(logik)yield melde('logik',jetzt,{op:'not',links:v});return!truth(v);}
   case'and':case'or':{
    const v=yield*value(n.a),fertig=truth(v)===(n.k==='or'),w=fertig?v:yield*value(n.b);
    if(logik)yield melde('logik',jetzt,{op:n.k,links:v,rechts:w,fertig});
    return w;
   }
   case'bin':{const a=yield*value(n.a),b=yield*value(n.b);return calc(n.op,a,b,n.line);}
   case'cmp':{let a=yield*value(n.a),res=true;for(const [op,x] of n.rest){const b=yield*value(x);res=relate(op,a,b,n.line);if(logik)yield melde('logik',n.line,{op,links:a,rechts:b,wert:res});if(!res)return false;a=b;}return res;}
   case'call':{
    const f=look(n.id,n.line,true),args=[];for(const a of n.args)args.push(yield*value(a));
    if(f===null||typeof f!=='object')err('TypeError',n.id+' ist keine Funktion.',n.line);
    if(f.builtin){
     if(interactive&&f.builtin===BUILTIN.input&&!queue.length&&args.length<=1)
      queue.push(yield melde('eingabe',n.line,{prompt:args.length?text(args[0]):''}));
     const v=f.builtin(args,n.line);
     if(interactive&&f.builtin===BUILTIN.int)yield melde('umwandlung',n.line,{wert:v});
     if(n.id==='print')yield melde('ausgabe',n.line,{werte:args,text:args.map(text).join(' '),direkt:n.args.length===1&&n.args[0].k==='call'&&!BUILTIN[n.args[0].id]});
     return v;
    }
    if(f.sensor){
     if(args.length)err('TypeError','Der Sensor '+f.id+'() braucht keinen Wert.',n.line);
     const s=sensoren[f.id],wert=typeof s==='function'?s():s;
     yield melde('sensor',n.line,{id:f.id,wert});return wert;
    }
    if(f.befehl){
     if(args.length)err('TypeError',f.id+'() braucht keinen Wert. Ein Aufruf führt die Aktion einmal aus.',n.line);
     yield melde('befehl',n.line,{id:f.id});return null;
    }
    if(args.length!==f.params.length)err('TypeError',f.id+' braucht '+f.params.length+(f.params.length===1?' Wert':' Werte')+' in der Klammer, bekommt aber '+args.length+'.',n.line);
    if(depth>=maxDepth)err('RecursionError','Die Funktion ruft sich zu oft selbst auf.',n.line);
    const before=frame;frame={id:f.id,locals:f.locals,vars:new Map(f.params.map((x,i)=>[x,args[i]]))};depth++;
    yield melde('aufruf',n.line,{werte:args,parameter:f.params});
    const done=yield*block(f.body);
    if(!done)yield melde('ende',n.line,{wert:null});
    frame=before;depth--;return Object.hasOwn(ersatz,f.id)?ersatz[f.id]:done?done.v:null;
   }
  }
 }
 const melde=(art,line,mehr)=>({art,line,funktion:frame?.id||null,tiefe:depth,schleifen:[...schleifen],lokal:frame?show(frame.vars):null,global:show(globals),...mehr});
 const show=vars=>Object.fromEntries([...vars].filter(([,v])=>v===null||typeof v!=='object'));
 function* stop(line){jetzt=line;if(++steps>maxSteps)err('Schrittgrenze','Nach '+maxSteps+' Schritten angehalten. Endet deine Schleife?',line);yield melde('zeile',line,{ausgabe:out.length});}
 function* block(list){for(const n of list){const x=yield*exec(n);if(x)return x;}return null;}
 function* exec(n){
  yield*stop(n.line);
  switch(n.k){
   case'set':{
    let v=yield*value(n.a);
    if(firstAssignment&&!frame&&!usedGlobals.has(n.id)){
     usedGlobals.add(n.id);v=firstAssignment(n.id,v);
    }
    put(n.id,v);yield melde('zuweisung',n.line,{id:n.id});return null;
   }
   case'expr':{
    const a=n.a;
    try{yield*value(a);}
    catch(e){
     if(e.art==='NameError')e.message=assignmentHint(a,id=>id===e.wort)??e.message;
     throw e;
    }
    return null;
   }
   case'def':globals.set(n.id,n);return null;
   case'return':{const v=n.a?yield*value(n.a):null;yield melde('rueckgabe',n.line,{wert:v});return{k:'return',v};}
   case'break':case'continue':return{k:n.k};
   case'if':{const ja=truth(yield*value(n.test));yield melde('bedingung',n.line,{ja});return ja?yield*block(n.body):n.other?yield*block(n.other):null;}
   case'while':for(;;){
    const ja=truth(yield*value(n.test));yield melde('bedingung',n.line,{ja});if(!ja)return null;
    schleifen.push({art:'while'});const x=yield*block(n.body);schleifen.pop();
    if(x?.k==='return')return x;if(x?.k==='break')return null;yield*stop(n.line);
   }
   case'for':{
    const a=[];for(const x of n.args)a.push(yield*value(x));count(a,1,3,n.line);const v=a.map(x=>needInt(x,n.line));
    const [from,to,step]=v.length===1?[0,v[0],1]:[v[0],v[1],v[2]??1];if(step===0)err('ValueError','Die Schrittweite darf nicht 0 sein.',n.line);
    const anzahl=Math.max(0,Math.ceil((to-from)/step));let runde=0;schleifen.push({art:'for',anzahl});
    for(let i=from;step>0?i<to:i>to;i+=step){put(n.id,i);yield melde('zuweisung',n.line,{id:n.id,runde:++runde,anzahl});const x=yield*block(n.body);if(x?.k==='return'||x?.k==='break'){schleifen.pop();return x.k==='return'?x:null;}yield*stop(n.line);}
    schleifen.pop();
    yield melde('schleifenende',n.line);return null;
   }
  }
  return null;
 }
 yield*block(program);
 return{ausgabe:out,global:show(globals)};
}
// Läuft bis zum Ende und sammelt alles für Tests.
function alles(src,opt){
 const zeilen=[];let last=0;const res={zeilen,befehle:[],ausgabe:[],global:{},fehler:null};
 try{const g=run(src,opt);let x;while(!(x=g.next()).done){if(x.value.art==='befehl')res.befehle.push(x.value.id);if(x.value.art!=='zeile')continue;zeilen.push(x.value.line);res.global=x.value.global;last=x.value.ausgabe;}Object.assign(res,x.value);}
 catch(e){if(!(e instanceof Fehler))throw e;res.fehler=e.art;res.meldung=e.message;res.zeile=e.line;res.anzahl=last;}
 return res;
}
const api={run,alles,parse,text,kind,Fehler,nameHint,assignmentHint,outside};if(typeof module!=='undefined')module.exports=api;else root.LernPython=api;
})(typeof self!=='undefined'?self:this);
