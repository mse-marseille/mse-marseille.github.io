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
          <div class="tools"><button class="chip" data-tip="m${q.n}">🧭 Méthode « ${q.verb} »</button>${q.hint?`<button class="chip" data-tip="h${q.n}">💡 Coup de pouce</button>`:''}</div>
          <div class="tip" id="m${q.n}"><b>Méthode — ${q.verb}</b><ul>${(METH[q.verb]||METH.Expliquez).map(x=>`<li>${x}</li>`).join('')}</ul></div>
          ${q.hint?`<div class="tip" id="h${q.n}"><b>Coup de pouce :</b> ${q.hint}</div>`:''}
          <textarea class="ans" placeholder="Rédigez votre réponse ici (elle est enregistrée automatiquement sur cet appareil)…" rows="${Math.max(3,Math.min(9,(q.lines||2)+1))}"></textarea>
          <div class="cor" id="c${q.n}"></div>
        </div>`).join('')}
        <div class="finish"><button class="btn finishbtn">✔ J’ai terminé l’activité : voir le corrigé</button><span class="msg"></span></div>
        <div class="ascore"></div>
      </div></article>`}).join('');

  // restaurer les réponses
  $$('.q',host).forEach(q=>{const n=q.dataset.n;const ta=$('textarea.ans',q);ta.value=st.ans[n]||'';
    const cells=$$('td.fill textarea',q);(st.tbl[n]||[]).forEach((v,i)=>{if(cells[i])cells[i].value=v});
    ta.addEventListener('input',()=>{st.ans[n]=ta.value;Store.setCh(N,Object.assign(st,{pct:chapterPct()}));checkReady(q.closest('.act'))});
    cells.forEach(c=>c.addEventListener('input',()=>{st.tbl[n]=cells.map(x=>x.value);Store.setCh(N,st);checkReady(q.closest('.act'))}));
  });
  host.addEventListener('click',e=>{
    const h=e.target.closest('.act > header'); if(h){h.parentElement.classList.toggle('closed');return}
    const t=e.target.closest('[data-tip]'); if(t){$('#'+t.dataset.tip).classList.toggle('on');return}
    const f=e.target.closest('.finishbtn'); if(f){finish(f.closest('.act'));return}
    const ev=e.target.closest('.eval button'); if(ev){const n=ev.closest('.q').dataset.n;st.ev[n]=+ev.dataset.v;save();paintEval(ev.closest('.q'));paintAct(ev.closest('.act'));}
  });
  function answered(q){const ta=$('textarea.ans',q).value.trim().length>=8;const cells=$$('td.fill textarea',q);const tb=cells.length&&cells.filter(c=>c.value.trim()).length>=Math.ceil(cells.length*0.6);return ta||tb}
  function checkReady(act){const qs=$$('.q',act);const k=qs.filter(answered).length;const b=$('.finishbtn',act);const a=+act.dataset.a;
    if(st.done[a]){b.style.display='none';$('.msg',act).textContent='Activité terminée : corrigé débloqué.';return}
    b.disabled=k<qs.length; $('.msg',act).textContent=k<qs.length?`${k} / ${qs.length} réponses rédigées : répondez à toutes les questions pour débloquer le corrigé.`:'Toutes les réponses sont rédigées : vous pouvez débloquer le corrigé.';
    $$('.stepnav span',act).forEach((s,i)=>s.classList.toggle('on',i===(k?1:0)));}
  function finish(act){const a=+act.dataset.a;st.done[a]=true;save();openCor(act);paintAct(act);
    $('.cor.on',act)&&$('.cor.on',act).scrollIntoView({behavior:'smooth',block:'center'});}
  function openCor(act){const C=cor();$$('.q',act).forEach(q=>{const n=q.dataset.n;const c=C[n];const box=$('#c'+n);
      box.innerHTML=`<h5>✅ Corrigé — ${c?c.t:''}</h5><div class="content">${c?c.h:''}</div>
      <div class="eval"><b>Je compare et je m’évalue :</b><button data-v="1" class="v1">Réussi</button><button data-v="0.5" class="v5">En partie</button><button data-v="0" class="v0">À revoir</button></div>`;
      box.classList.add('on');paintEval(q)});
    $('.finishbtn',act).style.display='none';$('.msg',act).textContent='Corrigé débloqué : évaluez chaque réponse pour obtenir votre pourcentage de réussite.';
    $$('.stepnav span',act).forEach((s,i)=>s.classList.toggle('on',i===2));}
  function paintEval(q){const v=st.ev[q.dataset.n];$$('.eval button',q).forEach(b=>b.classList.toggle('sel',v!==undefined&&+b.dataset.v===v))}
  function paintAct(act){const a=CH.acts.find(x=>x.num==act.dataset.a);const r=actPts(a);const s=$('.st',act);const sc=$('.ascore',act);
    if(st.done[a.num]){const p=Math.round(r.got/r.tot*100);
      s.textContent=r.all?`Terminée · ${p} %`:'Corrigé ouvert';s.classList.add('done');
      sc.innerHTML=r.ev?`<div class="score">${ringSVG(p,76,'#fff')}<div><b>${p} %</b><br><small>${fmt(r.got)} / ${fmt(r.tot)} points · ${r.ev}/${a.qs.length} réponses évaluées</small></div></div>`:'';}
    else{const k=a.qs.filter(q=>(st.ans[q.n]||'').trim()).length;s.textContent=k?'En cours':'À faire';s.classList.remove('done');sc.innerHTML=''}
    checkReady(act);}
  $$('.act',host).forEach(act=>{if(st.done[act.dataset.a])openCor(act);paintAct(act)});
  const firstTodo=$$('.act',host).find(a=>!st.done[a.dataset.a])||$('.act',host); if(firstTodo)firstTodo.classList.remove('closed');

  /* panneau latéral */
  function refresh(){const p=chapterPct();$$('.ringbox').forEach(x=>x.innerHTML=ringSVG(p));
    $$('.alist').forEach(ul=>ul.innerHTML=CH.acts.map(a=>{const r=actPts(a);const lab=st.done[a.num]?(r.ev?Math.round(r.got/r.tot*100)+' %':'corrigé ouvert'):'à faire';
      return `<li><a href="#act${a.num}" onclick="showPane('acts');document.getElementById('act${a.num}').classList.remove('closed')">${a.kicker.replace('ACTIVITÉ','Activité').replace('DOSSIER','Dossier')}</a><b>${lab}</b></li>`}).join('')
      +`<li><a href="#" onclick="showPane('quiz');return false">Quiz de validation</a><b>${st.quiz?st.quiz.best+' %':'à faire'}</b></li>`);}
  refresh();

  /* quiz */
  function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  function buildQuiz(){
    const box=$('#quiz');box.dataset.ok=1;
    const items=shuffle(CH.notions.slice()).slice(0,8);
    const pool=POOL.filter(x=>!CH.notions.some(n=>n[0]===x[1]));
    const qs=items.map(([n,d])=>{const others=shuffle(CH.notions.filter(x=>x[0]!==n).map(x=>x[0]).concat(shuffle(pool).slice(0,6).map(x=>x[1]))).filter((v,i,s)=>s.indexOf(v)===i).slice(0,3);
      return {d,good:n,opts:shuffle([n,...others])}});
    box.innerHTML=qs.map((q,i)=>`<div class="qq" data-g="${esc(q.good)}"><p>${i+1}. À quelle notion correspond cette définition ?<br><span style="font-weight:400">« ${q.d} »</span></p>
      ${q.opts.map(o=>`<label><input type="radio" name="q${i}" value="${esc(o)}"> ${o}</label>`).join('')}</div>`).join('')
      +`<div class="btns"><button class="btn" id="qval">Valider mes réponses</button><button class="btn line" id="qnew">Nouveau tirage</button></div><div id="qres"></div>`;
    $('#qval').onclick=()=>{let ok=0;$$('.qq',box).forEach(q=>{const g=q.dataset.g;const c=$('input:checked',q);
        $$('label',q).forEach(l=>{const v=$('input',l).value;l.classList.toggle('good',v===g);l.classList.toggle('bad',c&&c.value===v&&v!==g)});if(c&&c.value===g)ok++});
      const p=Math.round(ok/qs.length*100);st.quiz={last:p,best:Math.max(p,st.quiz?st.quiz.best:0)};save();
      $('#qres').innerHTML=`<div class="score">${ringSVG(p,76,'#fff')}<div><b>${p} %</b><br><small>${ok} bonne${ok>1?'s':''} réponse${ok>1?'s':''} sur ${qs.length} · meilleur score : ${st.quiz.best} %</small></div></div>`;};
    $('#qnew').onclick=()=>{box.dataset.ok='';buildQuiz()};
  }
  /* bilan */
  function bilan(){const b=$('#bilan');let rows=CH.acts.map(a=>{const r=actPts(a);return `<tr><td>${a.kicker} — ${a.title}</td><td>${st.done[a.num]?'oui':'non'}</td><td>${r.ev}/${a.qs.length}</td><td><b>${st.done[a.num]&&r.ev?Math.round(r.got/r.tot*100)+' %':'—'}</b></td></tr>`}).join('');
    b.innerHTML=`<div class="score">${ringSVG(chapterPct(),90,'#fff')}<div><b>${chapterPct()} %</b><br><small>Réussite sur l’ensemble des activités du chapitre (questions non évaluées = 0). Quiz : ${st.quiz?st.quiz.best+' %':'non fait'}.</small></div></div>
      <div class="tw"><table><thead><tr><th>Activité</th><th>Terminée</th><th>Réponses évaluées</th><th>Réussite</th></tr></thead><tbody>${rows}</tbody></table></div>
      <h3 style="color:var(--navy)">Barème indicatif</h3>${dec(CH.bareme)}
      <div class="btns" style="margin-top:16px"><button class="btn" onclick="window.openTrace&&openTrace()">📄 Ma trace écrite (PDF / e-mail)</button><button class="btn navy" onclick="window.print()">🖨 Imprimer mes réponses</button><button class="btn line" id="reset">Recommencer le chapitre</button></div>`;
    $('#reset').onclick=()=>{if(confirm('Effacer vos réponses et vos résultats pour ce chapitre ?')){Store.setCh(N,{ans:{},tbl:{},done:{},ev:{},quiz:null});location.reload()}};}
  /* trace écrite : PDF des réponses + corrigés, envoi par e-mail */
  (function(){const go=()=>window.initTrace&&window.initTrace({CH,getSt:()=>st,cor,actPts});
    if(window.initTrace)go();else{const s=document.createElement('script');s.src=ASSETS+'trace.js?v=2';s.onload=go;document.head.appendChild(s)}})();
  function fmt(x){return (Math.round(x*100)/100).toString().replace('.',',')}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
  if(location.hash==='#activites')show('acts');
};
})();
