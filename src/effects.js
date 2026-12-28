// Kurze, nicht blockierende Darstellung. Keine Prüfung und keine Änderung des Spielstands.
window.PikoEffects=(()=>{
  function element(host,tag,cls,label=''){
    const node=document.createElement(tag);node.className=cls;node.textContent=label;
    host.append(node);return node;
  }
  function picture(host,path,cls){
    const img=element(host,'img',cls);
    img.alt='';img.src='ressources/graphics/spiel/'+path+'.png';
    return img;
  }
  const panda=host=>picture(host,'piko/piko-seite','actor');
  function reset(host){
    for(const animation of host.getAnimations({subtree:true}))animation.cancel();
    host.replaceChildren();host.hidden=true;
  }
  function scene(host,label,build){
    reset(host);host.hidden=false;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animations=[];
    function move(node,frames){
      if(!reduced)animations.push(node.animate(frames,{duration:1100,easing:'ease-in-out'}));
    }
    const stage=element(host,'div','effect-stage');
    build(stage,move);
    element(host,'span','effect-label',label);
    if(!animations.length)return;
    const skip=element(host,'button','effect-skip','Ende');
    skip.type='button';skip.setAttribute('aria-label','Animation überspringen');
    skip.onclick=()=>animations.forEach(animation=>animation.finish());
    Promise.allSettled(animations.map(a=>a.finished)).then(()=>skip.remove());
  }
  function shelf(stage,n,move,gift=false){
    // Auch bei sehr großen oder negativen Ausgaben bleibt die exakte Zahl im Text.
    const count=Math.max(0,Math.min(16,n));
    for(let i=0;i<Math.max(8,count);i++){
      const bundle=picture(stage,'objekte/bambus','bundle');
      if(i>=count){
        bundle.classList.add('given');
        if(gift)move(bundle,[{transform:'translateX(-84px)'},{transform:'translateX(0)'}]);
        else move(bundle,[{opacity:1},{opacity:.2}]);
      }else if(i>=8)move(bundle,[{opacity:0,transform:'translateY(-12px)'},{opacity:1,transform:'none'}]);
    }
  }
  function gift(n){
    const host=document.getElementById('gift-scene');
    if(!Number.isSafeInteger(n))return reset(host);
    const change=8-n;
    scene(host,'Piko: '+n+(change>0&&n>=0?' · Yuna: '+change:change<0?' · '+(-change)+' mehr?':''),(stage,move)=>{
      const actor=panda(stage);
      if(n>8){
        element(stage,'strong','puzzle','?');
        move(actor,[{transform:'rotate(0)'},{transform:'rotate(-14deg)'},{transform:'rotate(0)'}]);
      }
      shelf(stage,n,move,true);
      if(n>=0&&n<8)element(stage,'strong','recipient','Yuna');
    });
  }
  function pantry(task,value,input){
    const host=document.getElementById('pantry-scene');
    reset(host);
    if(task==='stock'&&Number.isSafeInteger(value)){
      const expected=8-Number(input);
      scene(host,'Rest: '+value+(value===expected?'':' · erwartet: '+expected),(stage,move)=>shelf(stage,value,move));
    }
    if(task==='delivery'&&['Ja','Nein'].includes(value)){
      const go=value==='Ja';
      scene(host,'Bestellung '+input+' · '+value+' · '+(go?'Piko liefert':'Piko bleibt'),(stage,move)=>{
        const actor=panda(stage);actor.classList.toggle('delivered',go);
        if(go)move(actor,[{transform:'translateX(-24px)'},{transform:'none'}]);
        else move(actor,[{opacity:.5},{opacity:1}]);
        picture(stage,'welt/vorratskammer','store');
      });
    }
  }
  function gate(cases){
    const host=document.getElementById('gate-scene');
    if(!cases?.length)return reset(host);
    const last=cases.at(-1),missing=last.distance-last.attempts;
    const open=cases.length===3&&cases.every(c=>c.ok);
    const label=open?'3 Wege geprüft · Tor offen':missing<0?'Tor blockiert den Schritt':missing>0?
      (missing===1?'Es fehlt 1 Feld':'Es fehlen '+missing+' Felder'):'Tor geschlossen · Schleife prüfen';
    scene(host,label,(stage,move)=>{
      const actor=panda(stage);
      actor.style.marginRight=Math.max(0,missing)*12+'px';
      const door=picture(stage,'welt/waldtor-'+(open?'offen':'zu'),'door');
      if(open){
        const closed=picture(stage,'welt/waldtor-zu','door closed');
        move(closed,[{opacity:1},{opacity:0}]);move(door,[{opacity:0},{opacity:1}]);
      }else if(missing<0)move(actor,[{transform:'translateX(-18px)'},{transform:'translateX(8px)'},{transform:'none'}]);
      else if(last.attempts)move(actor,[{transform:'translateX(-30px)'},{transform:'none'}]);
    });
  }
  return {gift,pantry,gate};
})();
