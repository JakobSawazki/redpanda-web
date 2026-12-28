'use strict';
// Links zu den Grundlagen im PythonLab. RedPanda bleibt offline spielbar, erst ein Klick öffnet das Internet.
// Kennungen und Titel stammen aus content.js im Repository PythonLab, Stand 01.12.2026.
const PythonLab=(()=>{
  const lessons={
    sequenz:'Sequenz und Ausgabe',variablen:'Variablen und Datentypen',eingaben:'Eingaben und Umwandlung',rechnen:'Rechnen mit Python',
    if:'Vergleiche und if',elif:'if, elif und else',logik:'Logische Operatoren',for:'for-Schleifen',while:'while-Schleifen',
    funktionen:'Funktionen ohne Parameter','funktionen-parameter':'Funktionen mit Parametern','funktionen-rueckgabe':'Funktionen mit Rückgabewert'
  };
  // Welche Lektion erklärt den Befehl oder die Aufgabe? Pikos eigene Befehle ohne Python-Thema fehlen bewusst.
  const topics={
    laufe:['sequenz'],drehe_links:['sequenz'],aufnehmen:['sequenz'],print:['sequenz'],for:['for'],while:['while'],
    stock:['variablen','eingaben'],delivery:['if','elif'],route:['logik'],paths:['logik'],crossing:['logik'],night:['logik'],
    turn:['funktionen'],message:['funktionen'],return:['funktionen-rueckgabe'],bridge:['funktionen-parameter'],
    sum:['eingaben','rechnen'],climate:['elif'],countdown:['while','for'],baskets:['while'],crates:['funktionen-rueckgabe','rechnen']
  };
  const url=id=>'https://jakobsawazki.github.io/PythonLab/#lesson/'+id;
  function show(host,topic){
    const list=topics[topic]||[];
    host.hidden=!list.length;
    host.replaceChildren();
    if(!list.length)return;
    host.append('Grundlagen im PythonLab (Internet): ');
    list.forEach((id,i)=>{
      const link=document.createElement('a');
      link.href=url(id);link.target='_blank';link.rel='noopener noreferrer';
      link.textContent=lessons[id]+' ↗';
      host.append(i?' · ':'',link);
    });
  }
  return {lessons,topics,url,show};
})();
if(typeof module!=='undefined')module.exports=PythonLab;
