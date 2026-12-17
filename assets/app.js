/* BTS MSE – économie-gestion : scripts communs */
(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
window.$=$; window.$$=$$;
const ASSETS=(()=>{try{const s=document.currentScript&&document.currentScript.src;if(s)return s.replace(/app\.js(\?.*)?$/,'')}catch(e){}return '../assets/'})();
window.MSE_ASSETS=ASSETS;

/* ---------- stockage local (progression) ---------- */
const KEY='mse-eg-progression';
const Store={
  all(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return {}}},
  save(o){try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}},
  ch(n){const a=this.all();return a[n]||{ans:{},tbl:{},done:{},ev:{},quiz:null}},
  setCh(n,v){const a=this.all();a[n]=v;this.save(a)}
};
window.Store=Store;

/* ---------- menu mobile ---------- */
document.addEventListener('click',e=>{
  if(e.target.closest('.burger')) $('.menu').classList.toggle('open');
});

/* ---------- horloge en direct (heure de Paris) ---------- */
function tick(){
  const now=new Date();
  const t=now.toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const d=now.toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $$('.clock .t').forEach(x=>x.textContent=t);
  $$('.clock .d').forEach(x=>x.textContent=d);
  $$('[data-countdown]').forEach(updCount);
}
setInterval(tick,1000); document.addEventListener('DOMContentLoaded',tick);

/* ---------- comptes à rebours ---------- */
function updCount(el){
  const target=new Date(el.dataset.countdown).getTime();
  let s=Math.max(0,Math.floor((target-Date.now())/1000));
  const j=Math.floor(s/86400); s%=86400; const h=Math.floor(s/3600); s%=3600; const m=Math.floor(s/60); s%=60;
  const v={j,h,m,s};
  $$('[data-u]',el).forEach(x=>x.textContent=String(v[x.dataset.u]).padStart(x.dataset.u==='j'?1:2,'0'));
}
function daysLeft(iso){return Math.ceil((new Date(iso).getTime()-Date.now())/86400000)}
window.daysLeft=daysLeft;
document.addEventListener('DOMContentLoaded',()=>{
  $$('[data-left]').forEach(el=>{const d=daysLeft(el.dataset.left);el.textContent=d>1?`dans ${d} jours`:d===1?'demain':d===0?'aujourd’hui':'passée'});
  // progression sur l'accueil
  const all=Store.all();
  $$('[data-pct]').forEach(el=>{const c=all[el.dataset.pct];const p=c&&c.pct?c.pct:0;const i=$('i',el.closest('.card')||el);
    const lab=el.closest('.card')?$('.pl b',el.closest('.card')):null;
    if(i)i.style.width=p+'%'; if(lab)lab.textContent=p+' %';});
  const tot=$('#totalpct'); if(tot){const ks=['01','02','03','04','05','06','07','08','09','10','11','12','13','syn'];
    const v=ks.map(k=>all[k]&&all[k].pct||0); tot.textContent=Math.round(v.reduce((a,b)=>a+b,0)/ks.length)+' %';
    const dn=$('#nbdone'); if(dn) dn.textContent=ks.filter(k=>all[k]&&all[k].pct>0).length+' / '+ks.length;}
  // images de secours
  $$('img').forEach(im=>im.addEventListener('error',()=>{im.style.visibility='hidden'}));
});

/* ---------- moteur des chapitres ---------- */
const dec=s=>JSON.parse(decodeURIComponent(escape(atob(s))));
function ringSVG(p,size=88,tc){
  const r=size/2-8,c=2*Math.PI*r,o=c*(1-p/100);
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="#e3e9f1" stroke-width="9"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="#E8590C" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${o}" transform="rotate(-90 ${size/2} ${size/2})"/><text x="50%" y="54%" text-anchor="middle" font-size="${size/4.6}" font-weight="800" fill="${tc||'#1F3A5F'}" font-family="Segoe UI,Arial">${p}%</text></svg>`;
}
window.ringSVG=ringSVG;

window.initChapter=function(CH,METH,POOL){
  const N=CH.num; let st=Store.ch(N); let COR=null;
  ['seen','retry','old','oldtbl','hl','direct'].forEach(k=>{if(!st[k])st[k]={}});
  const QA={};CH.acts.forEach(a=>a.qs.forEach(q=>QA[q.n]=a.num));
  const vis=n=>(st.done[QA[n]]||st.seen[n])&&!st.retry[n];
  const save=()=>{st.pct=chapterPct();Store.setCh(N,st);refresh()};
  const allQs=CH.acts.flatMap(a=>a.qs);
  const totalPts=allQs.reduce((s,q)=>s+q.pts,0);
  function actPts(a){let got=0,tot=0,ev=0;a.qs.forEach(q=>{tot+=q.pts;if(st.ev[q.n]!==undefined){got+=q.pts*st.ev[q.n];ev++}});return {got,tot,ev,all:ev===a.qs.length}}
  function chapterPct(){let got=0;allQs.forEach(q=>{if(st.ev[q.n]!==undefined)got+=q.pts*st.ev[q.n]});return Math.round(got/totalPts*100)}
  function cor(){if(!COR)COR=dec(CH.cor);return COR}

  /* onglets */
  $$('.tabs button').forEach(b=>b.addEventListener('click',()=>show(b.dataset.p)));
  function show(p){$$('.tabs button').forEach(x=>x.classList.toggle('on',x.dataset.p===p));$$('.pane').forEach(x=>x.classList.toggle('on',x.id==='p-'+p));
    if(p==='quiz'&&!$('#quiz').dataset.ok)buildQuiz(); if(p==='bilan')bilan(); window.scrollTo({top:$('.tabs').offsetTop-64,behavior:'smooth'});}
  window.showPane=show;

  /* activités */
  const host=$('#acts');
  host.innerHTML=CH.acts.map(a=>{
    const m=a.mission?`<div class="mission"><div><small>${a.mission.k}</small><h3>${a.mission.title}</h3></div></div>`:'';
    return m+`<article class="act closed" id="act${a.num}" data-a="${a.num}">
      <header><span class="k">${a.kicker}</span><h3>${a.title}</h3><span class="st"></span></header>
      <div class="in">
        <div class="stepnav"><span class="on">1. Je lis les documents</span><span>2. Je réponds</span><span>3. Je corrige et je m’évalue</span></div>
        <div class="docs content">${a.docs}</div>
        <h4 class="qh">À vous de jouer : ${a.qs.length} question${a.qs.length>1?'s':''}</h4>
        ${a.qs.map(q=>`<div class="q" data-n="${q.n}">
          <div class="qt"><span class="qn">${q.n}</span><div style="flex:1">${q.html}<div class="pts">${fmt(q.pts)} pt${q.pts>1?'s':''}</div></div></div>
          ${q.res?`<div class="res">${q.res}</div>`:''}
          <div class="tools"><button class="chip" data-tip="m${q.n}">🧭 Méthode « ${q.verb} »</button>${q.hint?`<button class="chip" data-tip="h${q.n}">💡 Coup de pouce</button>`:''}<button class="chip seechip" data-see="${q.n}">✅ Voir le corrigé de cette question</button></div>
          <div class="qdocbar"></div><div class="qdocs"></div>
          <div class="tip" id="m${q.n}"><b>Méthode — ${q.verb}</b><ul>${(METH[q.verb]||METH.Expliquez).map(x=>`<li>${x}</li>`).join('')}</ul></div>
          ${q.hint?`<div class="tip" id="h${q.n}"><b>Coup de pouce :</b> ${q.hint}</div>`:''}
          <textarea class="ans" placeholder="Rédigez votre réponse ici (elle est enregistrée automatiquement sur cet appareil)…" rows="${Math.max(3,Math.min(9,(q.lines||2)+1))}"></textarea>
          <div class="retry" id="r${q.n}"></div>
          <div class="cor" id="c${q.n}"></div>
        </div>`).join('')}
        <div class="finish"><button class="btn finishbtn">✔ J’ai terminé l’activité : voir le corrigé</button><button class="btn line directbtn">👁 Accéder directement au corrigé</button><button class="btn retrybtn">🔁 Refaire les questions à revoir</button><span class="msg"></span></div>
        <div class="ascore"></div>
      </div></article>`}).join('');

  // restaurer les réponses
  $$('.q',host).forEach(q=>{const n=q.dataset.n;const ta=$('textarea.ans',q);ta.value=st.ans[n]||'';
    const cells=$$('td.fill textarea',q);(st.tbl[n]||[]).forEach((v,i)=>{if(cells[i])cells[i].value=v});
    ta.addEventListener('input',()=>{st.ans[n]=ta.value;Store.setCh(N,Object.assign(st,{pct:chapterPct()}));checkReady(q.closest('.act'));paintRetry(q)});
    cells.forEach(c=>c.addEventListener('input',()=>{st.tbl[n]=cells.map(x=>x.value);Store.setCh(N,st);checkReady(q.closest('.act'));paintRetry(q)}));
  });
  host.addEventListener('click',e=>{
    const h=e.target.closest('.act > header'); if(h){h.parentElement.classList.toggle('closed');return}
    const t=e.target.closest('[data-tip]'); if(t){$('#'+t.dataset.tip).classList.toggle('on');return}
    const f=e.target.closest('.finishbtn'); if(f){finish(f.closest('.act'));return}
    const dr=e.target.closest('.directbtn'); if(dr){direct(dr.closest('.act'));return}
    const rb=e.target.closest('.retrybtn'); if(rb){startRetry([rb.closest('.act')]);return}
    const se=e.target.closest('[data-see]'); if(se){const n=se.dataset.see;st.seen[n]=true;delete st.retry[n];save();const q=se.closest('.q');paintQ(q);paintAct(q.closest('.act'));$('#c'+n).scrollIntoView({behavior:'smooth',block:'center'});return}
    const rv=e.target.closest('.rvalid'); if(rv){const q=rv.closest('.q');const n=q.dataset.n;delete st.retry[n];st.seen[n]=true;save();paintQ(q);paintAct(q.closest('.act'));$('#c'+n).scrollIntoView({behavior:'smooth',block:'center'});return}
    const ev=e.target.closest('.eval button'); if(ev){const n=ev.closest('.q').dataset.n;st.ev[n]=+ev.dataset.v;delete st.old[n];delete st.oldtbl[n];save();paintEval(ev.closest('.q'));paintAct(ev.closest('.act'));}
  });
  function answered(q){const ta=$('textarea.ans',q).value.trim().length>=8;const cells=$$('td.fill textarea',q);const tb=cells.length&&cells.filter(c=>c.value.trim()).length>=Math.ceil(cells.length*0.6);return ta||tb}
  const toRedo=act=>$$('.q',act).filter(q=>{const n=q.dataset.n;return vis(n)&&st.ev[n]!==undefined&&st.ev[n]<1});
  function checkReady(act){const qs=$$('.q',act);const k=qs.filter(answered).length;const b=$('.finishbtn',act),d=$('.directbtn',act),r=$('.retrybtn',act);const a=+act.dataset.a;
    const redo=toRedo(act).length, pending=qs.filter(q=>st.retry[q.dataset.n]).length;
    r.style.display=redo?'':'none'; r.textContent=`🔁 Refaire ${redo>1?'les '+redo+' questions':'la question'} à revoir`;
    if(st.done[a]){b.style.display='none';d.style.display='none';
      $('.msg',act).textContent=pending?`Nouvelle tentative : ${pending} question${pending>1?'s':''} à refaire, puis validez pour revoir le corrigé.`:redo?'Corrigé débloqué. Vous pouvez retravailler les questions « En partie » ou « À revoir ».':'Activité terminée : corrigé débloqué.';return}
    b.style.display='';d.style.display='';
    b.disabled=k<qs.length; $('.msg',act).textContent=k<qs.length?`${k} / ${qs.length} réponses rédigées : répondez à toutes les questions pour débloquer le corrigé (ou accédez-y directement).`:'Toutes les réponses sont rédigées : vous pouvez débloquer le corrigé.';
    $$('.stepnav span',act).forEach((s,i)=>s.classList.toggle('on',i===(k?1:0)));}
  function finish(act){const a=+act.dataset.a;st.done[a]=true;save();openCor(act);paintAct(act);
    $('.cor.on',act)&&$('.cor.on',act).scrollIntoView({behavior:'smooth',block:'center'});}
  function direct(act){const qs=$$('.q',act);const k=qs.filter(answered).length;
    if(k<qs.length&&!confirm(`Vous avez rédigé ${k} réponse${k>1?'s':''} sur ${qs.length}.\nAfficher quand même tout le corrigé de l’activité ?`))return;
    st.direct[act.dataset.a]=true;finish(act);}
  function paintQ(q){const n=q.dataset.n;const box=$('#c'+n);const v=vis(n);
    if(v){if(!box.dataset.ok){const c=cor()[n];box.dataset.ok=1;
        box.innerHTML=`<h5>✅ Corrigé — ${c?c.t:''}</h5><div class="content">${c?c.h:''}</div>
        <div class="eval"><b>Je compare et je m’évalue :</b><button data-v="1" class="v1">Réussi</button><button data-v="0.5" class="v5">En partie</button><button data-v="0" class="v0">À revoir</button></div>`}
      box.classList.add('on');paintEval(q)}
    else box.classList.remove('on');
    $('.seechip',q).style.display=v?'none':'';
    paintRetry(q);}
  function paintRetry(q){const n=q.dataset.n;const r=$('#r'+n);
    if(!st.retry[n]){r.classList.remove('on');r.innerHTML='';return}
    if(!r.classList.contains('on')){const old=(st.old[n]||'').trim();const ot=(st.oldtbl[n]||[]).filter(x=>(x||'').trim());
      r.innerHTML=`<b>🔁 Nouvelle tentative</b> : rédigez une nouvelle réponse sans regarder le corrigé, puis validez.
        ${old||ot.length?`<details><summary>Revoir ma réponse précédente</summary><div class="oldans">${esc(old||ot.join(' · '))}</div></details>`:''}
        <button class="btn rvalid">✔ Valider ma nouvelle réponse et revoir le corrigé</button>`;r.classList.add('on')}
    $('.rvalid',r).disabled=!answered(q);}
  function openCor(act){$$('.q',act).forEach(paintQ);
    $$('.stepnav span',act).forEach((s,i)=>s.classList.toggle('on',i===2));}
  function startRetry(acts){let first=null;
    acts.forEach(act=>toRedo(act).forEach(q=>{const n=q.dataset.n;
      st.old[n]=st.ans[n]||'';st.oldtbl[n]=st.tbl[n]||[];st.ans[n]='';st.tbl[n]=[];delete st.ev[n];delete st.seen[n];st.retry[n]=true;
      $('textarea.ans',q).value='';$$('td.fill textarea',q).forEach(c=>c.value='');
      $('#r'+n).classList.remove('on');paintQ(q);first=first||q}));
    save();acts.forEach(paintAct);
    if(first){showPane('acts');first.closest('.act').classList.remove('closed');setTimeout(()=>{first.scrollIntoView({behavior:'smooth',block:'center'});$('textarea.ans',first).focus({preventScroll:true})},60)}}
  function paintEval(q){const v=st.ev[q.dataset.n];$$('.eval button',q).forEach(b=>b.classList.toggle('sel',v!==undefined&&+b.dataset.v===v))}
  function paintAct(act){const a=CH.acts.find(x=>x.num==act.dataset.a);const r=actPts(a);const s=$('.st',act);const sc=$('.ascore',act);
    if(st.done[a.num]){const p=Math.round(r.got/r.tot*100);
      s.textContent=r.all?`Terminée · ${p} %`:'Corrigé ouvert';s.classList.add('done');
      sc.innerHTML=r.ev?`<div class="score">${ringSVG(p,76,'#fff')}<div><b>${p} %</b><br><small>${fmt(r.got)} / ${fmt(r.tot)} points · ${r.ev}/${a.qs.length} réponses évaluées</small></div></div>`:'';}
    else{const k=a.qs.filter(q=>(st.ans[q.n]||'').trim()).length;s.textContent=k?'En cours':'À faire';s.classList.remove('done');sc.innerHTML=''}
    checkReady(act);}
  $$('.act',host).forEach(act=>{$$('.q',act).forEach(paintQ);paintAct(act)});
  initHL();
  const firstTodo=$$('.act',host).find(a=>$$('.q',a).some(q=>st.retry[q.dataset.n]))||$$('.act',host).find(a=>!st.done[a.dataset.a])||$('.act',host); if(firstTodo)firstTodo.classList.remove('closed');

  /* panneau latéral */
  function refresh(){const p=chapterPct();$$('.ringbox').forEach(x=>x.innerHTML=ringSVG(p));
    $$('.alist').forEach(ul=>ul.innerHTML=CH.acts.map(a=>{const r=actPts(a);const lab=st.done[a.num]?(r.ev?Math.round(r.got/r.tot*100)+' %':'corrigé ouvert'):'à faire';
      return `<li><a href="#act${a.num}" onclick="showPane('acts');document.getElementById('act${a.num}').classList.remove('closed')">${a.kicker.replace('ACTIVITÉ','Activité').replace('DOSSIER','Dossier')}</a><b>${lab}</b></li>`}).join('')
      +`<li><a href="#" onclick="showPane('quiz');return false">Quiz de validation</a><b>${st.quiz?st.quiz.best+' %':'à faire'}</b></li>`);}
  refresh();

  /* quiz */
  function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  function buildQuiz(redo){
    const box=$('#quiz');box.dataset.ok=1;
    const items=redo?shuffle(redo.slice()):shuffle(CH.notions.slice()).slice(0,8);
    const pool=POOL.filter(x=>!CH.notions.some(n=>n[0]===x[1]));
    const qs=items.map(([n,d])=>{const others=shuffle(CH.notions.filter(x=>x[0]!==n).map(x=>x[0]).concat(shuffle(pool).slice(0,6).map(x=>x[1]))).filter((v,i,s)=>s.indexOf(v)===i).slice(0,3);
      return {d,good:n,src:[n,d],opts:shuffle([n,...others])}});
    box.innerHTML=(redo?`<div class="redohead">🔁 <b>Je refais mes erreurs</b> : ${qs.length} question${qs.length>1?'s':''} ratée${qs.length>1?'s':''} au tirage précédent (ce passage ne change pas votre meilleur score).</div>`:'')+qs.map((q,i)=>`<div class="qq" data-g="${esc(q.good)}"><p>${i+1}. À quelle notion correspond cette définition ?<br><span style="font-weight:400">« ${q.d} »</span></p>
      ${q.opts.map(o=>`<label><input type="radio" name="q${i}" value="${esc(o)}"> ${o}</label>`).join('')}</div>`).join('')
      +`<div class="btns"><button class="btn" id="qval">Valider mes réponses</button><button class="btn line" id="qnew">Nouveau tirage</button></div><div id="qres"></div>`;
    $('#qval').onclick=()=>{let ok=0;const wrong=[];$$('.qq',box).forEach((q,i)=>{const g=q.dataset.g;const c=$('input:checked',q);
        $$('label',q).forEach(l=>{const v=$('input',l).value;l.classList.toggle('good',v===g);l.classList.toggle('bad',c&&c.value===v&&v!==g)});if(c&&c.value===g)ok++;else wrong.push(qs[i].src)});
      const p=Math.round(ok/qs.length*100);
      if(!redo){st.quiz={last:p,best:Math.max(p,st.quiz?st.quiz.best:0)};save();}
      $('#qres').innerHTML=`<div class="score">${ringSVG(p,76,'#fff')}<div><b>${p} %</b><br><small>${ok} bonne${ok>1?'s':''} réponse${ok>1?'s':''} sur ${qs.length}${st.quiz?' · meilleur score : '+st.quiz.best+' %':''}</small></div></div>`
        +(wrong.length?`<div class="btns" style="margin-top:10px"><button class="btn" id="qredo">🔁 Refaire mes ${wrong.length>1?wrong.length+' erreurs':'erreur'}</button></div>`:redo?'<p class="redook">Bravo : toutes vos erreurs sont corrigées !</p>':'');
      const r=$('#qredo');if(r)r.onclick=()=>{box.dataset.ok='';buildQuiz(wrong);box.scrollIntoView({behavior:'smooth',block:'start'})};};
    $('#qnew').onclick=()=>{box.dataset.ok='';buildQuiz()};
  }
  /* bilan */
  function bilan(){const b=$('#bilan');let rows=CH.acts.map(a=>{const r=actPts(a);return `<tr><td>${a.kicker} — ${a.title}</td><td>${st.done[a.num]?'oui':'non'}</td><td>${r.ev}/${a.qs.length}</td><td><b>${st.done[a.num]&&r.ev?Math.round(r.got/r.tot*100)+' %':'—'}</b></td></tr>`}).join('');
    b.innerHTML=`<div class="score">${ringSVG(chapterPct(),90,'#fff')}<div><b>${chapterPct()} %</b><br><small>Réussite sur l’ensemble des activités du chapitre (questions non évaluées = 0). Quiz : ${st.quiz?st.quiz.best+' %':'non fait'}.</small></div></div>
      <div class="tw"><table><thead><tr><th>Activité</th><th>Terminée</th><th>Réponses évaluées</th><th>Réussite</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${(()=>{const L=$$('.act',host).flatMap(act=>toRedo(act).map(q=>q.dataset.n));return L.length?`<div class="redobox"><b>🔁 ${L.length} question${L.length>1?'s':''} à retravailler</b> (évaluée${L.length>1?'s':''} « En partie » ou « À revoir ») : ${L.join(', ')}.<br><button class="btn" id="redoall">Refaire toutes ces questions</button></div>`:''})()}
      <h3 style="color:var(--navy)">Barème indicatif</h3>${dec(CH.bareme)}
      <div class="btns" style="margin-top:16px"><button class="btn" onclick="window.openTrace&&openTrace()">📄 Ma trace écrite (PDF / e-mail)</button><button class="btn navy" onclick="window.print()">🖨 Imprimer mes réponses</button><button class="btn line" id="reset">Recommencer le chapitre</button></div>`;
    const ra=$('#redoall');if(ra)ra.onclick=()=>startRetry($$('.act',host));
    $('#reset').onclick=()=>{if(confirm('Effacer vos réponses et vos résultats pour ce chapitre ?')){Store.setCh(N,{ans:{},tbl:{},done:{},ev:{},quiz:null});location.reload()}};}
  /* trace écrite : PDF des réponses + corrigés, envoi par e-mail */
  (function(){const go=()=>window.initTrace&&window.initTrace({CH,getSt:()=>st,cor,actPts});
    if(window.initTrace)go();else{const s=document.createElement('script');s.src=ASSETS+'trace.js?v=3';s.onload=go;document.head.appendChild(s)}})();
  /* surlignage des documents + glisser-déposer vers les réponses */
  function initHL(){
    if(!document.getElementById('mse-hl-css')){const css=document.createElement('style');css.id='mse-hl-css';css.textContent=`
mark.hl{border-radius:3px;padding:1px 0;cursor:grab;color:inherit;-webkit-box-decoration-break:clone;box-decoration-break:clone}
mark.hl:hover{outline:2px solid rgba(31,58,95,.35)}
mark.hl-j{background:#fff176}mark.hl-v{background:#b9f0c4}mark.hl-r{background:#ffc9df}mark.hl-b{background:#c4e1ff}
.hlbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fffbe6;border:1px dashed #e8c95a;border-radius:10px;padding:8px 12px;margin:6px 0 10px;font-size:14px;color:#4a4f58}
.hlbar .chip{margin-left:auto}
#hltool,#hlpop{position:absolute;z-index:9999;background:#1F3A5F;color:#fff;border-radius:12px;padding:6px;display:none;gap:5px;align-items:center;flex-wrap:wrap;box-shadow:0 8px 24px rgba(0,0,0,.28);font:600 13.5px "Segoe UI",system-ui,Arial,sans-serif;max-width:min(380px,94vw)}
#hltool.on,#hlpop.on{display:flex}
#hltool button,#hlpop button{border:0;border-radius:8px;padding:7px 10px;font:inherit;cursor:pointer;background:#2c5384;color:#fff}
#hltool button.c,#hlpop button.c{width:30px;height:30px;padding:0;border:2px solid #fff}
#hltool button.c-j,#hlpop button.c-j{background:#fff176}#hltool button.c-v,#hlpop button.c-v{background:#b9f0c4}
#hltool button.c-r,#hlpop button.c-r{background:#ffc9df}#hltool button.c-b,#hlpop button.c-b{background:#c4e1ff}
#hlpop .lab{width:100%;padding:2px 4px;font-weight:600;opacity:.85}
#hlpop button.ins{background:#E8590C}
textarea.dropok{border-color:#E8590C!important;box-shadow:0 0 0 4px rgba(232,89,12,.2)!important;background:#fff8f2!important}
textarea.flash{animation:hlflash 1s}
@keyframes hlflash{0%{background:#ffe9c7}100%{background:#fcfdff}}
.seechip{background:#e8f6ee;color:#1e7a46}
.retry{display:none;margin-top:10px;border:2px dashed #f0b27a;background:#fff8f2;border-radius:12px;padding:10px 14px;font-size:14.5px}
.retry.on{display:block}
.retry details{margin:6px 0}.retry summary{cursor:pointer;color:#1F3A5F;font-weight:700}
.retry .oldans{white-space:pre-wrap;background:#fff;border:1px solid #eadfd3;border-radius:8px;padding:8px 10px;margin-top:6px;color:#5b6575}
.retry .btn{margin-top:6px}
.btn:disabled{opacity:.5;cursor:not-allowed}
.redobox{background:#fff8f2;border:1px solid #f7d6bf;border-radius:12px;padding:12px 14px;margin:14px 0}
.redobox .btn{margin-top:8px}
.redohead{background:#fff8f2;border:1px solid #f7d6bf;border-radius:10px;padding:8px 12px;margin-bottom:10px}
.redook{color:#1e7a46;font-weight:700}
details.coursx{margin:14px 0 4px;border:2px solid #cfe0f3;background:#f5f9fe;border-radius:12px;padding:0 14px}
details.coursx>summary{cursor:pointer;font-weight:800;color:#1F3A5F;padding:10px 0;list-style-position:inside}
details.coursx .cx-b{padding-bottom:10px}
details.cx-s{border-top:1px solid #d9e6f4;padding:2px 0}details.cx-s>summary{cursor:pointer;font-weight:700;color:#2c5384;padding:7px 0}
.qdocbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0 2px;font-size:13.5px;color:#5b6575}
.qdocbar:empty{display:none}
.qdocbar .dchip{border:1.5px solid #bcd3ec;background:#eef5fd;color:#1F3A5F;border-radius:99px;padding:4px 11px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qdocbar .dchip.on{background:#1F3A5F;color:#fff;border-color:#1F3A5F}
.qdocbar .dall{background:none;border:0;color:#E8590C;font:inherit;font-size:13px;font-weight:700;cursor:pointer;text-decoration:underline}
.qunit{margin:8px 0;border:2px solid #cfe0f3;border-left:6px solid #1F3A5F;background:#fbfdff;border-radius:10px;max-height:60vh;overflow:auto}
.qunit .qu-h{position:sticky;top:0;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:8px;background:#eef5fd;padding:6px 10px;font-weight:800;color:#1F3A5F;font-size:13.5px}
.qunit .qu-h button{border:0;background:#fff;border-radius:6px;padding:2px 8px;cursor:pointer;font-weight:700;color:#1F3A5F}
.qunit .qub{padding:6px 12px}
@media print{.qdocbar,.qdocs{display:none!important}}
@media print{.hlbar,#hltool,#hlpop,.seechip,.retry{display:none!important}}`;document.head.appendChild(css)}
    const COLS=['j','v','r','b'];
    const tool=document.getElementById('hltool')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'hltool'}));
    tool.innerHTML='<span style="padding:0 4px">🖍</span>'+COLS.map(c=>`<button class="c c-${c}" data-c="${c}" title="Surligner"></button>`).join('')+'<button data-c="x" title="Effacer le surlignage">🧽 Effacer</button>';
    const pop=document.getElementById('hlpop')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'hlpop'}));
    const docsOf=a=>$('#act'+a+' .docs');
    const texts=d=>{const w=document.createTreeWalker(d,NodeFilter.SHOW_TEXT);const out=[];let n,o=0;while((n=w.nextNode())){out.push([n,o]);o+=n.data.length}return out};
    const offOf=(d,node,off)=>{const r=document.createRange();r.setStart(d,0);r.setEnd(node,off);return r.toString().length};
    function unwrap(d){$$('mark.hl',d).forEach(m=>m.replaceWith(...m.childNodes));d.normalize()}
    function apply(d,ranges){unwrap(d);if(!ranges.length)return;
      texts(d).forEach(([node,o])=>{const L=node.data.length;
        const segs=ranges.map((r,i)=>[Math.max(r[0],o)-o,Math.min(r[1],o+L)-o,r[2],i]).filter(x=>x[1]>x[0]).sort((x,y)=>x[0]-y[0]);
        for(let k=segs.length-1;k>=0;k--){const [s,e,c,i]=segs[k];
          if(e<node.data.length)node.splitText(e);
          const mid=s>0?node.splitText(s):node;
          if(!mid.data.trim()||mid.parentNode.closest('table')&&/^(TABLE|TBODY|THEAD|TR)$/.test(mid.parentNode.nodeName))continue;
          const m=document.createElement('mark');m.className='hl hl-'+c;m.dataset.r=i;m.draggable=true;m.title='Glissez ce passage dans une réponse, ou cliquez dessus';
          mid.replaceWith(m);m.appendChild(mid);}
      });}
    function setRange(a,s,e,c){let R=(st.hl[a]||[]).flatMap(r=>r[1]<=s||r[0]>=e?[r]:[...(r[0]<s?[[r[0],s,r[2]]]:[]),...(r[1]>e?[[e,r[1],r[2]]]:[])]);
      if(c!=='x')R.push([s,e,c]);R.sort((x,y)=>x[0]-y[0]);
      const M=[];R.forEach(r=>{const l=M[M.length-1];if(l&&l[1]>=r[0]&&l[2]===r[2])l[1]=Math.max(l[1],r[1]);else M.push(r.slice())});
      st.hl[a]=M;Store.setCh(N,st);apply(docsOf(a),M);refreshClones(a);}
    const textOfMark=m=>{const d=docsOf(m.closest('.act').dataset.a);return $$('mark.hl[data-r="'+m.dataset.r+'"]',d).map(x=>x.textContent).join(' ').replace(/\s+/g,' ').trim()};
    const place=(el,rect)=>{el.classList.add('on');const w=el.offsetWidth,h=el.offsetHeight;
      let x=rect.left+window.scrollX+rect.width/2-w/2;x=Math.max(window.scrollX+6,Math.min(x,window.scrollX+document.documentElement.clientWidth-w-6));
      let y=rect.top+window.scrollY-h-10;if(rect.top-h-10<70)y=rect.bottom+window.scrollY+10;el.style.left=x+'px';el.style.top=y+'px'};
    const hide=()=>{tool.classList.remove('on');pop.classList.remove('on')};
    let cur=null;
    function selCheck(){const sel=window.getSelection();if(!sel.rangeCount||sel.isCollapsed){tool.classList.remove('on');cur=null;return}
      const r=sel.getRangeAt(0);const d=(r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentNode).closest('.docs,.qub');
      if(!d||!host.contains(d)||!r.toString().trim()){tool.classList.remove('on');cur=null;return}
      const base=d.classList.contains('qub')?+d.dataset.base:0;
      const s=base+offOf(d,r.startContainer,r.startOffset),e=base+offOf(d,r.endContainer,r.endOffset);if(e<=s)return;
      cur={a:d.closest('.act').dataset.a,s,e};pop.classList.remove('on');place(tool,r.getBoundingClientRect());}
    let tmr;document.addEventListener('selectionchange',()=>{clearTimeout(tmr);tmr=setTimeout(selCheck,250)});
    document.addEventListener('mouseup',()=>setTimeout(selCheck,10));
    tool.addEventListener('mousedown',e=>e.preventDefault());
    tool.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!cur)return;setRange(cur.a,cur.s,cur.e,b.dataset.c);
      window.getSelection().removeAllRanges();cur=null;hide()});
    // clic sur un passage surligné : insérer dans une réponse / couleur / retirer
    let pm=null;
    host.addEventListener('click',e=>{const m=e.target.closest('mark.hl');if(!m)return;const sel=window.getSelection();if(sel&&!sel.isCollapsed)return;
      e.stopPropagation();pm=m;const act=m.closest('.act');const qs=$$('.q',act).map(q=>q.dataset.n);
      pop.innerHTML=`<span class="lab">Insérer ce passage dans ma réponse :</span>${qs.map(n=>`<button class="ins" data-q="${n}">Q${n}</button>`).join('')}
        <span class="lab">Couleur :</span>${COLS.map(c=>`<button class="c c-${c}" data-c="${c}"></button>`).join('')}<button data-c="x">🧽 Retirer</button>`;
      tool.classList.remove('on');place(pop,m.getBoundingClientRect());});
    pop.addEventListener('mousedown',e=>e.preventDefault());
    pop.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!pm)return;const d=pm.closest('.docs');const a=d.closest('.act').dataset.a;
      const R=(st.hl[a]||[])[+pm.dataset.r];
      if(b.dataset.q){insertInto($('.q[data-n="'+b.dataset.q+'"] textarea.ans',host),textOfMark(pm))}
      else if(R)setRange(a,R[0],R[1],b.dataset.c);
      pm=null;hide();});
    document.addEventListener('mousedown',e=>{if(!e.target.closest('#hltool,#hlpop,mark.hl'))pop.classList.remove('on')});
    window.addEventListener('resize',hide);
    function insertInto(ta,txt){if(!ta||!txt)return;const v=ta.value;const sep=v&&!/\s$/.test(v)?' ':'';ta.value=v+sep+txt;
      ta.dispatchEvent(new Event('input',{bubbles:true}));ta.classList.remove('flash');void ta.offsetWidth;ta.classList.add('flash');
      ta.scrollIntoView({behavior:'smooth',block:'center'});ta.focus({preventScroll:true});ta.setSelectionRange(ta.value.length,ta.value.length)}
    // glisser-déposer
    host.addEventListener('dragstart',e=>{const m=e.target.closest&&e.target.closest('mark.hl');if(!m)return;hide();
      e.dataTransfer.setData('text/plain',textOfMark(m));e.dataTransfer.effectAllowed='copy'});
    host.addEventListener('dragover',e=>{const t=e.target.closest&&e.target.closest('textarea');if(t){e.preventDefault();e.dataTransfer.dropEffect='copy';t.classList.add('dropok')}});
    host.addEventListener('dragleave',e=>{const t=e.target.closest&&e.target.closest('textarea');if(t)t.classList.remove('dropok')});
    host.addEventListener('drop',e=>{const t=e.target.closest&&e.target.closest('textarea');if(!t)return;t.classList.remove('dropok');
      const txt=(e.dataTransfer.getData('text/plain')||'').trim();if(!txt)return;e.preventDefault();
      const v=t.value;let p=t.selectionStart!=null&&document.activeElement===t?t.selectionEnd:v.length;
      const before=v.slice(0,p),after=v.slice(p);const ins=(before&&!/\s$/.test(before)?' ':'')+txt+(after&&!/^\s/.test(after)?' ':'');
      t.value=before+ins+after;t.dispatchEvent(new Event('input',{bubbles:true}));t.classList.remove('flash');void t.offsetWidth;t.classList.add('flash');
      t.focus();t.setSelectionRange((before+ins).length,(before+ins).length)});
    // rappel du cours lié à l'activité + barre « documents » sous chaque question
    const U={};
    function coursExcerpt(A){const pc=$('#p-cours .content');if(!pc)return null;const kids=[...pc.children];let from=-1,to=-1,title='';
      const mk=kids.findIndex(k=>k.classList.contains('go-act')&&k.dataset.a==A.num);
      if(mk>=0){to=mk;from=0;for(let i=mk-1;i>=0;i--)if(kids[i].classList.contains('go-act')){from=i+1;break}
        title=kids.slice(from,to).filter(k=>/^H[23]$/.test(k.tagName)).map(x=>x.textContent.trim()).join(' · ')}
      else{if(kids.some(k=>k.classList.contains('go-act')))return null;
        const hs=kids.map((k,i)=>[k,i]).filter(([k])=>/^H3$/.test(k.tagName)&&/^\s*\d+\s*[.)]/.test(k.textContent));if(!hs.length)return null;
        const secs=hs.map(([h,i],j)=>({h,nodes:kids.slice(i+1,j+1<hs.length?hs[j+1][1]:kids.length).filter(k=>!k.matches('.go-act,script,style,h2'))}));
        // section la plus proche du sujet de l'activité (ouverte seulement si la correspondance est nette)
        const W=wordsOf(A.title+' '+A.qs.map(q=>q.html).join(' ')),T=wordsOf(A.title);
        const sc=secs.map(x=>{const st=wordsOf(x.nodes.map(n=>n.textContent).join(' ')),sh=wordsOf(x.h.textContent);let v=0;W.forEach(w=>{if(st.has(w))v++});T.forEach(w=>{if(sh.has(w))v+=3});return v});
        const ord=sc.map((v,i)=>[v,i]).sort((x,y)=>y[0]-x[0]);const best=ord[0][0]>=8&&ord[0][0]>=2*((ord[1]||[0])[0])?ord[0][1]:-1;
        return {title:'Guide des notions du chapitre',guide:secs.map((x,i)=>({title:x.h.textContent.trim(),nodes:x.nodes,open:i===best}))}}
      const nodes=kids.slice(from,to).filter(k=>!k.matches('.b-obj,.infot,.go-act,script,style'));
      return nodes.length&&nodes.some(n=>n.textContent.trim())?{title,nodes}:null}
    const STOPW=new Set('avec dans pour plus vous votre leur leurs elle elles sont cette entre sans sous chez comme quel quelle quels quelles pourquoi selon apres avant aussi tout tous toute toutes etre avoir fait faire donnez citez expliquez identifiez justifiez presentez proposez indiquez calculez classez redigez situation entreprise salaries salarie agent agents client clients exemple deux trois quatre chaque doit peut partie quoi'.split(' '));
    const wordsOf=t=>new Set((String(t).replace(/<[^>]+>/g,' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]{4,}/g)||[]).filter(w=>!STOPW.has(w)));
    const short=t=>{t=t.replace(/\s+/g,' ').trim();if(t.length>2&&t===t.toUpperCase())t=t.split(' ').map((w,i)=>/^(CPS|ESS|RSE|TPE|PME|CA|SAS|SARL|EHPAD|BTS|MSE|IDCC|ETP|CDI|CDD|E\d|B2[BCG]|SONCAS|AO|DUERP|EPI|PSE)$/.test(w.replace(/[^A-Z0-9]/g,''))?w:i?w.toLowerCase():w.charAt(0)+w.slice(1).toLowerCase()).join(' ');return t.length>48?t.slice(0,46)+'…':t};
    $$('.act',host).forEach(act=>{const a=act.dataset.a;const d=$('.docs',act);if(!d)return;const A=CH.acts.find(x=>x.num==a);
      if(A&&!$('details.coursx',d)){const ex=coursExcerpt(A);if(ex){const box=document.createElement('details');box.className='coursx';box.open=true;
        const cl=n=>{const c=n.cloneNode(true);if(c.removeAttribute)c.removeAttribute('id');$$('[id]',c).forEach(x=>x.removeAttribute('id'));return c};
        if(ex.guide){box.innerHTML=`<summary>📘 ${esc(ex.title)} : ouvrez la partie utile</summary><div class="cx-b"></div>`;
          ex.guide.forEach(g=>{const sd=document.createElement('details');sd.className='cx-s';sd.open=g.open;sd.innerHTML=`<summary>${esc(g.title)}</summary>`;g.nodes.forEach(n=>sd.appendChild(cl(n)));box.lastChild.appendChild(sd)})}
        else{box.innerHTML=`<summary>📘 Rappel du cours utile pour cette activité${ex.title?' — '+esc(ex.title):''}</summary><div class="cx-b"></div>`;
          ex.nodes.forEach(n=>box.lastChild.appendChild(cl(n)))}
        d.appendChild(box)}}
      const units=[];[...d.children].forEach(el=>{
        if(el.matches('.box')&&!el.matches('.b-consigne')){const bt=$('.bt',el);units.push({el,t:'📄 '+short(bt?bt.textContent:'Document')})}
        else if(el.matches('.tw,table'))units.push({el,t:'📊 Tableau'});
        else if(el.matches('details.coursx'))units.push({el:$('.cx-b',el),t:$('.cx-s',el)?'📘 Guide des notions':'📘 Cours'+(ex2(el)?' : '+short(ex2(el)):'')})});
      U[a]=units;
      if(units.length)$$('.q',act).forEach(q=>{$('.qdocbar',q).innerHTML=`<span>Documents pour répondre :</span>`+units.map((u,i)=>`<button class="dchip" data-u="${i}" title="Afficher ce document juste au-dessus de votre réponse">${esc(u.t)}</button>`).join('')+(units.length>1?`<button class="dall">tout afficher</button>`:'')});
    });
    function ex2(el){const sm=$('summary',el);const m=sm&&sm.textContent.split(' — ');return m&&m.length>1?m.slice(1).join(' — '):''}
    function cloneUnit(a,u){const unit=U[a][u];const d=docsOf(a);const w=document.createElement('div');w.className='qunit';w.dataset.u=u;
      w.innerHTML=`<div class="qu-h"><span>${esc(unit.t)}</span><button class="qu-x" title="Masquer">✕</button></div><div class="qub" data-base="${offOf(d,unit.el,0)}"></div>`;
      const c=unit.el.cloneNode(true);$$('[id]',c).forEach(x=>x.removeAttribute('id'));if(c.tagName==='DETAILS')c.open=true;$('.qub',w).appendChild(c);return w}
    function refreshClones(a){const act=$('#act'+a);if(!act)return;$$('.qunit',act).forEach(w=>{const n=cloneUnit(a,+w.dataset.u);w.replaceWith(n)})}
    function toggleUnit(q,u,force){const a=q.closest('.act').dataset.a;const box=$('.qdocs',q);const ex=$('.qunit[data-u="'+u+'"]',box);
      const on=force!==undefined?force:!ex;if(ex&&!on)ex.remove();
      if(on&&!ex){const w=cloneUnit(a,u);const after=[...box.children].find(x=>+x.dataset.u>u);box.insertBefore(w,after||null)}
      $('.dchip[data-u="'+u+'"]',q).classList.toggle('on',on)}
    host.addEventListener('click',e=>{const c=e.target.closest('.dchip');if(c){toggleUnit(c.closest('.q'),+c.dataset.u);return}
      const al=e.target.closest('.dall');if(al){const q=al.closest('.q');const n=U[q.closest('.act').dataset.a].length;const all=$$('.qunit',q).length<n;for(let i=0;i<n;i++)toggleUnit(q,i,all);al.textContent=all?'tout masquer':'tout afficher';return}
      const x=e.target.closest('.qu-x');if(x){const w=x.closest('.qunit');toggleUnit(w.closest('.q'),+w.dataset.u,false)}});
    // barre d'aide + restauration
    $$('.act',host).forEach(act=>{const a=act.dataset.a;const d=$('.docs',act);if(!d)return;
      d.insertAdjacentHTML('beforebegin',`<div class="hlbar"><span>🖍 <b>Surlignez</b> un passage des documents en le sélectionnant, puis <b>glissez-le</b> dans une case réponse (ou cliquez dessus pour l’insérer).</span><button class="chip hlclear" data-a="${a}">Effacer mes surlignages</button></div>`);
      try{apply(d,st.hl[a]||[])}catch(err){st.hl[a]=[]}});
    host.addEventListener('click',e=>{const c=e.target.closest('.hlclear');if(!c)return;const a=c.dataset.a;
      if((st.hl[a]||[]).length&&confirm('Effacer tous vos surlignages de cette activité ?')){st.hl[a]=[];Store.setCh(N,st);apply(docsOf(a),[]);refreshClones(a)}});
  }
  function fmt(x){return (Math.round(x*100)/100).toString().replace('.',',')}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
  if(location.hash==='#activites')show('acts');
};
})();
