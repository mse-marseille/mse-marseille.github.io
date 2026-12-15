/* BTS MSE – « Ma trace écrite » : PDF des réponses + corrigés, envoi par e-mail */
(function(){
'use strict';

/* Adresse du service d'envoi (Google Apps Script de M. Bensaad).
   Vide = pas de service : le site propose alors le partage (téléphone, tablette)
   ou le téléchargement du PDF avec un e-mail pré-rempli. */
const MAIL_ENDPOINT='https://script.google.com/macros/s/AKfycbzY2oZovAUYHuE6bvlK4snN7Atza_IKGDrBZjMIk4LqoMoAUmI30FGy5GrHy_huKQK2/exec';

const BASE=(window.MSE_ASSETS||'../assets/');
const PROF='mse-eg-etudiant';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const NAVY='#1F3A5F', ORANGE='#E8590C', OK='#1E8E5A';

function prefs(){try{return JSON.parse(localStorage.getItem(PROF))||{}}catch(e){return {}}}
function savePrefs(o){try{localStorage.setItem(PROF,JSON.stringify(Object.assign(prefs(),o)))}catch(e){}}
const noEmoji=s=>String(s||'').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{2190}-\u{21FF}\u{2300}-\u{23FF}]/gu,'').replace(/[ \t]{2,}/g,' ');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const safeFile=s=>noEmoji(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9 ._-]+/g,' ').replace(/\s+/g,' ').trim();

/* chargement paresseux des bibliothèques PDF */
let libs=null;
function loadScript(src){return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>ko(new Error('chargement '+src));document.head.appendChild(s)})}
function loadLibs(){
  if(!libs) libs=loadScript(BASE+'vendor/pdfmake.min.js')
    .then(()=>Promise.all([loadScript(BASE+'vendor/vfs_fonts.js'),loadScript(BASE+'vendor/html-to-pdfmake.js')]));
  return libs;
}

/* styles de l'interface */
function css(){
  if($('#trace-css'))return;
  const s=document.createElement('style');s.id='trace-css';
  s.textContent=`
.tabs button.trace-tab{color:${ORANGE}}
.trace-fab{position:fixed;right:18px;bottom:18px;z-index:150;background:${ORANGE};color:#fff;border:0;border-radius:999px;padding:13px 20px;font:inherit;font-weight:800;font-size:16px;box-shadow:0 8px 24px rgba(20,39,63,.35);cursor:pointer}
.trace-fab:hover{filter:brightness(1.07)}
@media (max-width:600px){.trace-fab{right:12px;bottom:12px;padding:12px 16px;font-size:15px}}
@media print{.trace-fab{display:none!important}}
.trace-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px}
.tm-back{position:fixed;inset:0;box-sizing:border-box;background:rgba(20,39,63,.55);z-index:200;display:none;align-items:flex-start;justify-content:center;overflow-y:auto;padding:4vh 12px}
.tm-back.on{display:flex}
.tm{background:#fff;border-radius:16px;max-width:560px;width:100%;padding:24px 24px 20px;box-shadow:0 20px 60px rgba(0,0,0,.35);position:relative;font-size:15.5px}
.tm h3{margin:0 0 4px;color:${NAVY};font-size:22px}.tm h4{margin:18px 0 8px;color:${NAVY};font-size:17px}
.tm .sub{margin:0 0 14px;color:#5b6575}
.tm-x{position:absolute;top:10px;right:12px;background:none;border:0;font-size:28px;line-height:1;color:#5b6575;cursor:pointer}
.tm label.f{display:block;font-weight:700;color:${NAVY};margin:10px 0 4px;font-size:14.5px}
.tm input[type=text],.tm input[type=email]{width:100%;box-sizing:border-box;border:2px solid #dde3ea;border-radius:10px;padding:10px 12px;font:inherit}
.tm input:focus{outline:none;border-color:${ORANGE}}
.tm .row2{display:grid;grid-template-columns:2fr 1fr;gap:10px}
.tm .acts{border:1px solid #dde3ea;border-radius:12px;padding:6px 12px;margin-top:6px;max-height:34vh;overflow-y:auto}
.tm .acts label{display:flex;gap:10px;align-items:flex-start;padding:7px 0;border-bottom:1px solid #eef1f5;cursor:pointer}
.tm .acts label:last-child{border-bottom:0}
.tm .acts input{margin-top:4px;width:18px;height:18px;accent-color:${ORANGE}}
.tm .acts small{display:block;color:#5b6575;font-size:13px}
.tm .acts small.warn{color:#B45309}
.tm .lnk{background:none;border:0;color:${NAVY};text-decoration:underline;cursor:pointer;font:inherit;font-size:13.5px;padding:0;margin-right:12px}
.tm .btns{margin-top:14px}
.tm .msg{margin-top:12px;min-height:20px;font-size:14.5px}
.tm .msg.ok{color:${OK};font-weight:700}.tm .msg.ko{color:#C0392B}
.tm hr{border:0;border-top:1px solid #dde3ea;margin:18px 0 0}
.tm .tm-note{font-size:13px;color:#5b6575;margin-top:8px}
@media (max-width:520px){.tm .row2{grid-template-columns:1fr}}
@media print{.tm-back,.trace-bar{display:none!important}}`;
  document.head.appendChild(s);
}

/* ===================================================================== */
window.initTrace=function(ctx){
  const {CH,getSt,cor,actPts}=ctx;
  css();
  const meta={
    matiere:noEmoji(($('.crumbs a:nth-of-type(2)')||{}).textContent||'BTS MSE').trim(),
    kick:noEmoji(($('.phead .kick')||{}).textContent||'').trim(),
    titre:noEmoji(($('.phead h1')||{}).textContent||document.title).trim(),
    code:(location.pathname.match(/\/(ctc|ctm|mp)\/([12]-\d\d)\.html/)||[]).slice(1).join(' ').toUpperCase()
  };

  /* bouton dans la barre d'onglets */
  const tw=$('.tabs .wrap');
  if(tw&&!$('.trace-tab',tw)){const b=document.createElement('button');b.className='trace-tab';b.type='button';b.textContent='📄 Ma trace écrite';b.onclick=()=>open();
    const acts=$('button[data-p=acts]',tw);acts?acts.after(b):tw.appendChild(b)}
  /* bouton flottant, toujours visible */
  if(!$('.trace-fab')){const f=document.createElement('button');f.className='trace-fab';f.type='button';f.innerHTML='📄 <span>Ma trace écrite</span>';f.title='Ma trace écrite : PDF de mes réponses et des corrigés, envoi par e-mail';f.onclick=()=>open();document.body.appendChild(f)}

  /* bouton dans chaque activité */
  $$('.act').forEach(act=>{
    if($('.trace-bar',act))return;
    const bar=document.createElement('div');bar.className='trace-bar';
    bar.innerHTML=`<button type="button" class="btn sm line">📄 Trace écrite de cette activité (PDF / e-mail)</button>`;
    $('button',bar).onclick=()=>open([+act.dataset.a]);
    const fin=$('.finish',act);fin.parentNode.insertBefore(bar,fin.nextSibling);
  });

  /* boîte de dialogue */
  let modal=$('#trace-modal');
  if(!modal){modal=document.createElement('div');modal.id='trace-modal';modal.className='tm-back';document.body.appendChild(modal);}
  modal.onclick=e=>{if(e.target===modal||e.target.closest('.tm-x'))close()};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('on'))close()});
  function close(){modal.classList.remove('on')}
  /* sur téléphone, caler la fenêtre sur la partie visible de l'écran */
  function fit(){const v=window.visualViewport;if(!v||!modal.classList.contains('on'))return;
    Object.assign(modal.style,{left:v.offsetLeft+'px',top:v.offsetTop+'px',width:v.width+'px',height:v.height+'px',right:'auto',bottom:'auto'});}
  if(window.visualViewport){visualViewport.addEventListener('resize',fit);visualViewport.addEventListener('scroll',fit)}

  function status(a){
    const st=getSt();const k=a.qs.filter(q=>(st.ans[q.n]||'').trim()||(st.tbl[q.n]||[]).some(v=>(v||'').trim())).length;
    return {k,done:!!st.done[a.num]};
  }
  function open(pre){
    const p=prefs();
    const items=CH.acts.map(a=>{const s=status(a);const chk=pre?pre.includes(a.num):s.k>0;
      const info=s.done?`${s.k}/${a.qs.length} réponses · corrigé inclus`:
        (s.k?`${s.k}/${a.qs.length} réponses · <span>corrigé pas encore débloqué</span>`:'pas encore commencée');
      return `<label><input type="checkbox" value="${a.num}" ${chk?'checked':''}><span>${esc(noEmoji(a.kicker))} — ${esc(noEmoji(a.title))}<small class="${s.done?'':'warn'}">${info}</small></span></label>`}).join('');
    modal.innerHTML=`<div class="tm" role="dialog" aria-modal="true" aria-labelledby="tm-h">
      <button class="tm-x" aria-label="Fermer">×</button>
      <h3 id="tm-h">📄 Ma trace écrite</h3>
      <p class="sub">Un PDF avec <b>vos réponses</b> et <b>les corrigés</b>, à garder dans votre classeur numérique ou à envoyer par e-mail.</p>
      <div class="row2"><div><label class="f" for="tm-nom">Nom et prénom</label><input type="text" id="tm-nom" autocomplete="name" value="${esc(p.nom||'')}" placeholder="ex. DUPONT Léa"></div>
      <div><label class="f" for="tm-cl">Classe</label><input type="text" id="tm-cl" value="${esc(p.classe||'')}" placeholder="ex. MSE 1"></div></div>
      <label class="f">Activités à mettre dans le PDF</label>
      <div><button class="lnk" data-all="1">Tout cocher</button><button class="lnk" data-all="0">Tout décocher</button></div>
      <div class="acts">${items}</div>
      <p class="tm-note">Le corrigé d’une activité n’apparaît dans le PDF qu’une fois l’activité terminée sur le site (bouton « J’ai terminé l’activité »).</p>
      <div class="btns"><button class="btn" id="tm-pdf">⬇ Télécharger le PDF</button></div>
      <hr>
      <h4>✉️ Envoyer le PDF par e-mail</h4>
      <label class="f" for="tm-to">Adresse e-mail du destinataire</label>
      <input type="email" id="tm-to" autocomplete="email" value="${esc(p.dest||'')}" placeholder="prenom.nom@exemple.fr">
      <p class="tm-note">Vous pouvez mettre jusqu’à 3 adresses, séparées par une virgule (par exemple la vôtre et celle de votre professeur).</p>
      <div class="btns"><button class="btn navy" id="tm-send">Envoyer</button></div>
      <div class="msg" aria-live="polite"></div>
    </div>`;
    modal.classList.add('on');fit();
    $$('.lnk',modal).forEach(b=>b.onclick=()=>$$('.acts input',modal).forEach(i=>i.checked=b.dataset.all==='1'));
    $('#tm-pdf',modal).onclick=()=>run('pdf');
    $('#tm-send',modal).onclick=()=>run('mail');
    setTimeout(()=>($('#tm-nom',modal).value?$('#tm-to',modal):$('#tm-nom',modal)).focus(),50);
  }

  function msg(t,cls){const m=$('.msg',modal);m.className='msg '+(cls||'');m.innerHTML=t}
  function busy(on){$$('#tm-pdf,#tm-send',modal).forEach(b=>b.disabled=on)}

  async function run(mode){
    const nom=$('#tm-nom',modal).value.trim(), classe=$('#tm-cl',modal).value.trim();
    const sel=$$('.acts input:checked',modal).map(i=>+i.value);
    if(!nom){msg('Indiquez votre nom et votre prénom : ils figurent en haut du PDF.','ko');$('#tm-nom',modal).focus();return}
    if(!sel.length){msg('Cochez au moins une activité.','ko');return}
    let to=[];
    if(mode==='mail'){
      to=$('#tm-to',modal).value.split(/[,;\s]+/).map(s=>s.trim()).filter(Boolean);
      const bad=to.filter(x=>!/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(x));
      if(!to.length){msg('Saisissez l’adresse e-mail du destinataire.','ko');$('#tm-to',modal).focus();return}
      if(bad.length){msg('Adresse e-mail incorrecte : '+esc(bad[0]),'ko');$('#tm-to',modal).focus();return}
      if(to.length>3){msg('3 adresses au maximum.','ko');return}
    }
    savePrefs({nom,classe,...(mode==='mail'?{dest:to.join(', ')}:{})});
    busy(true);msg('Préparation du PDF…');
    try{
      await loadLibs();
      const doc=buildDoc({nom,classe,sel});
      const fname=safeFile(`Trace ecrite ${meta.code||''} ${nom} ${today('iso')}`)+'.pdf';
      const pdf=pdfMake.createPdf(doc);
      if(mode==='pdf'){pdf.download(fname);msg('✅ PDF téléchargé : <b>'+esc(fname)+'</b>','ok');return}
      const blob=await new Promise(r=>pdf.getBlob(r));
      await send({blob,fname,to,nom,classe});
    }catch(e){console.error(e);msg('Une erreur est survenue ('+esc(e.message||e)+'). Réessayez ou téléchargez le PDF.','ko')}
    finally{busy(false)}
  }

  async function send({blob,fname,to,nom,classe}){
    const subject=`Trace écrite BTS MSE – ${meta.kick||meta.matiere} – ${nom}`;
    if(MAIL_ENDPOINT){
      msg('Envoi en cours…');
      const b64=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(blob)});
      const res=await fetch(MAIL_ENDPOINT,{method:'POST',body:JSON.stringify({
        token:await token(),to:to.join(','),nom,classe,matiere:meta.matiere,chapitre:(meta.kick?meta.kick+' – ':'')+meta.titre,
        filename:fname,pdf:b64})});
      let r={};try{r=await res.json()}catch(e){}
      if(r.ok){msg(`✅ C’est envoyé ! Le PDF est parti vers <b>${esc(to.join(', '))}</b>. Pensez à vérifier les courriers indésirables si rien n’arrive.`,'ok');return}
      throw new Error(r.err==='quota'?'trop d’envois aujourd’hui, réessayez demain':r.err==='auth'?'code d’accès du site non reconnu':(r.err||'envoi refusé'));
    }
    /* sans service d'envoi : partage natif (téléphone, tablette) ou e-mail pré-rempli */
    const file=new File([blob],fname,{type:'application/pdf'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:subject,text:`Bonjour,\n\nVoici ma trace écrite (réponses et corrigés) : ${meta.titre}.\n\n${nom}`});
        msg('✅ Choisissez votre application de messagerie : le PDF est joint. Le destinataire à saisir : <b>'+esc(to.join(', '))+'</b>','ok');return}
      catch(e){if(e.name==='AbortError'){msg('Envoi annulé.');return}}
    }
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fname;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    location.href=`mailto:${to.map(encodeURIComponent).join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Bonjour,\n\nVous trouverez ci-joint ma trace écrite (mes réponses et les corrigés) : ${meta.titre}.\n\n[Pensez à joindre le fichier ${fname}, qui vient d’être téléchargé.]\n\n${nom}${classe?' – '+classe:''}`)}`;
    msg(`Le PDF <b>${esc(fname)}</b> est téléchargé et votre messagerie s’ouvre : <b>joignez-y le fichier</b> avant d’envoyer.`,'ok');
  }

  async function token(){
    let raw='';try{raw=localStorage.getItem('mse-eg-acces')||''}catch(e){}
    const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('mse-mail|'+raw));
    return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }

  function today(fmt){const d=new Date();
    if(fmt==='iso')return d.toLocaleDateString('fr-CA',{timeZone:'Europe/Paris'});
    return d.toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'long',day:'numeric',month:'long',year:'numeric'})+' à '+d.toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'});}

  /* ------------------------- construction du PDF ------------------------- */
  function h2p(html){
    return [].concat(htmlToPdfmake(noEmoji(html).replace(/<img[^>]*>/gi,''),{window,tableAutoSize:false,
      defaultStyles:{p:{margin:[0,2,0,4]},ul:{margin:[0,2,0,4]},li:{margin:[0,1,0,1]},table:{margin:[0,4,0,6]},th:{bold:true,fillColor:'#EEF2F7'},td:{},strong:{bold:true},em:{italics:true}}}));
  }
  function fixTables(nodes){ // largeurs égales et bordures fines pour les tableaux
    const walk=n=>{if(Array.isArray(n))return n.forEach(walk);if(!n||typeof n!=='object')return;
      if(n.table&&n.table.body){const cols=Math.max(...n.table.body.map(r=>r.length));n.table.widths=Array(cols).fill('*');n.table.headerRows=n.table.headerRows||(n.table.body[0]&&n.table.body[0].some(c=>c&&c.nodeName==='TH')?1:0);n.table.dontBreakRows=true;n.table.keepWithHeaderRows=1;
        n.layout={hLineWidth:()=>.5,vLineWidth:()=>.5,hLineColor:()=>'#B8C2CF',vLineColor:()=>'#B8C2CF',paddingLeft:()=>4,paddingRight:()=>4,paddingTop:()=>3,paddingBottom:()=>3};}
      Object.values(n).forEach(walk)};
    walk(nodes);return nodes;
  }
  function box(content,fill,border,label,labelColor){
    return {table:{widths:['*'],body:[[{stack:[{text:label,bold:true,color:labelColor,fontSize:9.5,margin:[0,0,0,3]},...[].concat(content)],fillColor:fill,margin:[6,5,6,5]}]]},
      layout:{hLineWidth:()=>0,vLineWidth:i=>i===0?2.5:0,vLineColor:()=>border},margin:[0,3,0,5]};
  }
  function questionHTML(q,st){
    const d=document.createElement('div');d.innerHTML=q.html;
    const vals=st.tbl[q.n]||[];
    $$('td.fill',d).forEach((td,i)=>{const v=(vals[i]||'').trim();td.innerHTML=v?`<span style="color:#0B4F9C">${esc(v).replace(/\n/g,'<br>')}</span>`:'<span style="color:#9AA4B2">…</span>'});
    $$('textarea',d).forEach(t=>t.remove());
    // regrouper le texte « en ligne » dans des paragraphes (sinon chaque morceau passe à la ligne)
    const out=document.createElement('div');let p=null;
    [...d.childNodes].forEach(n=>{const inline=n.nodeType===3||/^(SPAN|STRONG|B|EM|I|U|A|BR|SUB|SUP|MARK|SMALL)$/.test(n.nodeName);
      if(inline){if(n.nodeType===3&&!n.textContent.trim()&&!p)return;if(!p){p=document.createElement('p');out.appendChild(p)}p.appendChild(n)}
      else{p=null;out.appendChild(n)}});
    return out.innerHTML;
  }
  function buildDoc({nom,classe,sel}){
    const st=getSt();const C=cor();
    const acts=CH.acts.filter(a=>sel.includes(a.num));
    const content=[];
    content.push({columns:[
      {stack:[{text:'BTS MSE · Économie-gestion',color:ORANGE,bold:true,fontSize:10},{text:'Lycée Simone Veil, Marseille · M. Bensaad',color:'#5b6575',fontSize:9}]},
      {stack:[{text:'Trace écrite de séance',bold:true,color:NAVY,fontSize:10,alignment:'right'},{text:today(),color:'#5b6575',fontSize:9,alignment:'right'}]}]});
    content.push({canvas:[{type:'line',x1:0,y1:4,x2:515,y2:4,lineWidth:2,lineColor:ORANGE}],margin:[0,2,0,10]});
    content.push({text:meta.titre,style:'title'});
    content.push({text:[meta.matiere,meta.kick?' · '+meta.kick:''].join(''),color:'#5b6575',margin:[0,0,0,8]});
    content.push({table:{widths:['auto','*','auto','*'],body:[[{text:'Étudiant(e)',bold:true,color:NAVY},noEmoji(nom),{text:'Classe',bold:true,color:NAVY},noEmoji(classe)||'—']]},
      layout:{hLineWidth:()=>.5,vLineWidth:()=>.5,hLineColor:()=>'#B8C2CF',vLineColor:()=>'#B8C2CF',paddingTop:()=>4,paddingBottom:()=>4},margin:[0,0,0,10]});
    // récapitulatif
    const rec=[[{text:'Activité',style:'th'},{text:'Réponses',style:'th'},{text:'Corrigé',style:'th'},{text:'Auto-évaluation',style:'th'}]];
    acts.forEach(a=>{const s=status(a);const r=actPts(a);
      rec.push([noEmoji(a.kicker+' — '+a.title),`${s.k} / ${a.qs.length}`,s.done?'inclus':'non débloqué',s.done&&r.ev?Math.round(r.got/r.tot*100)+' %':'—'])});
    content.push({table:{headerRows:1,widths:['*','auto','auto','auto'],body:rec},layout:{hLineWidth:()=>.5,vLineWidth:()=>.5,hLineColor:()=>'#B8C2CF',vLineColor:()=>'#B8C2CF',paddingTop:()=>3,paddingBottom:()=>3},fontSize:9.5,margin:[0,0,0,6]});

    const EV={1:'Réussi',0.5:'En partie',0:'À revoir'};
    acts.forEach(a=>{
      const s=status(a);
      content.push({text:noEmoji(a.kicker),color:ORANGE,bold:true,fontSize:9.5,margin:[0,14,0,0],pageBreak:undefined});
      content.push({text:noEmoji(a.title),style:'h2'});
      if(a.mission)content.push({text:noEmoji(a.mission.title),italics:true,color:'#5b6575',margin:[0,0,0,4]});
      a.qs.forEach(q=>{
        const block=[];
        block.push({columns:[{width:20,table:{widths:[14],body:[[{text:String(q.n),bold:true,color:'#fff',fillColor:NAVY,alignment:'center',fontSize:9.5}]]},layout:'noBorders'},
          {width:'*',stack:fixTables(h2p(questionHTML(q,st))),margin:[6,0,0,0]},
          {width:34,alignment:'right',text:(String(q.pts).replace('.',','))+' pt'+(q.pts>1?'s':''),color:'#5b6575',fontSize:9}],margin:[0,8,0,2]});
        const ans=(st.ans[q.n]||'').trim();
        const hasTbl=(st.tbl[q.n]||[]).some(v=>(v||'').trim());
        block.push(box(ans?{text:noEmoji(ans),color:'#0B2545'}:{text:hasTbl?'Réponse saisie dans le tableau ci-dessus.':'(pas de réponse)',italics:true,color:'#7a8494'},'#F2F6FC','#2F6DB5','MA RÉPONSE','#2F6DB5'));
        if(s.done){const c=C[q.n];
          block.push(box(c?fixTables(h2p(c.h)):{text:'—'},'#EFF8F2',OK,'CORRIGÉ'+(c&&c.t&&!/^Question\s*\d+$/i.test(c.t)?' — '+noEmoji(c.t).toUpperCase():''),OK));
          const v=st.ev[q.n];if(v!==undefined)block.push({text:[{text:'Mon auto-évaluation : ',color:'#5b6575'},{text:EV[v]||'',bold:true,color:v===1?OK:v===0?'#C0392B':'#B45309'}],fontSize:9.5,margin:[0,0,0,4]});
        }else block.push(box({text:'Le corrigé sera disponible quand vous aurez terminé cette activité sur le site.',italics:true,color:'#7a8494'},'#FFF7ED','#D97706','CORRIGÉ NON DÉBLOQUÉ','#B45309'));
        content.push({stack:block,unbreakable:false});
      });
    });
    return {
      pageSize:'A4',pageMargins:[40,40,40,46],
      info:{title:`Trace écrite – ${meta.titre} – ${nom}`,author:nom,subject:meta.matiere,creator:'BTS MSE – mse-marseille.github.io'},
      content,
      defaultStyle:{font:'Roboto',fontSize:10.5,lineHeight:1.15,color:'#1d2430'},
      styles:{title:{fontSize:18,bold:true,color:NAVY,margin:[0,0,0,2]},h2:{fontSize:13.5,bold:true,color:NAVY,margin:[0,1,0,4]},th:{bold:true,fillColor:'#EEF2F7',color:NAVY}},
      footer:(cur,tot)=>({columns:[{text:`${noEmoji(nom)} · ${meta.code||meta.matiere}`,color:'#8a93a1',fontSize:8},{text:`Page ${cur} / ${tot}`,alignment:'right',color:'#8a93a1',fontSize:8}],margin:[40,14,40,0]})
    };
  }

  window.openTrace=open;
};
})();
