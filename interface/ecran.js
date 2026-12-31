// Navigation et filtres communs aux vues.
const pages={accueil:'Vue d’ensemble',publications:'Publications',tendances:'Tendances',
  rapports:'Rapports',import:'Import des données',reglages:'Lexiques et seuil'}
let page, donnees, mode=false, numero=0, type='', requete=0, attente, message
const options={debut:'',fin:'',reseau:'',avis:'',recherche:''}

function notifier(texte) {
  $('info').textContent=texte
  $('info').hidden=false
  clearTimeout(message)
  message=setTimeout(()=>$('info').hidden=true,4500)
}
async function api(url, corps) {
  const reponse=await fetch(url,corps===undefined?{}:{method:'POST',body:corps})
  const objet=await reponse.json()
  if(!reponse.ok) {
    const erreur=new Error(objet.erreur)
    erreur.rejets=objet.rejets
    throw erreur
  }
  return objet
}
function lien(nom) {return '/export/'+nom+'?'+new URLSearchParams(options)}
function fermer() {
  for (let id of ['dates','exports']) $(id).hidden=true
  for (let id of ['periode','export']) $(id).setAttribute('aria-expanded','false')
  $('menu').classList.remove('ouvert')
  $('cache').hidden=true
}
function basculer(id,bouton) {
  let afficher=$(id).hidden
  fermer()
  $(id).hidden=!afficher
  $(bouton).setAttribute('aria-expanded',afficher)
  if(id==='dates') {
    $('debut').value=options.debut
    $('fin').value=options.fin
  }
}
function reinitialiser() {
  for(let cle of Object.keys(options)) options[cle]=''
  $('mot').value=$('avis').value=$('reseau').value=''
  numero=0
  type=''
}
function ouvrir(nom) {
  fermer()
  if(page!==nom) location.hash=nom
  else actualiser()
}
function vide(texte) {
  return `<div class="carte vide">${icone('chercher')}<h2>${texte}</h2>
    <p>Modifiez la période ou choisissez un autre filtre.</p><button data-action="reset">Réinitialiser les filtres</button></div>`
}
async function actualiser() {
  let id=++requete
  numero=0
  const simple=['reglages','import'].includes(page)
  $('titre').textContent=pages[page]
  document.title=pages[page]+' · Écho'
  $('actions').hidden=$('filtres').hidden=simple
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('actif',a.hash==='#'+page))
  try {
    const d=await api('/donnees?'+new URLSearchParams(options))
    if(id!==requete) return
    donnees=d
    const s=d.source
    $('nom').textContent=s.nom
    options.debut=d.jours[0]
    options.fin=d.jours.at(-1)
    for(const cle of ['debut','fin']){
      $(cle).min=s.debut
      $(cle).max=s.fin
    }
    $('periode').querySelector('span').textContent=intervalle(options.debut,options.fin,true)
    $('reseau').replaceChildren(new Option('Tous les réseaux',''),...s.reseaux.map(r=>new Option(r,r)))
    $('reseau').value=options.reseau
    $('avis').value=options.avis
    $('bilan').href=lien('bilan.csv')
    $('exposts').href=lien('publications.csv')
    $('extags').href=lien('tendances.csv')
    $('note').textContent=`Fichier actif · ${s.total} publications · ${s.rejets.length} rejets`
    if(page==='import') return vueImport(s)
    if(page==='reglages') return vueReglages(s.config)
    if(page==='rapports') return await vueRapport(id)
    if(!d.publications.length) $('contenu').innerHTML=vide('Aucune publication trouvée')
    else if(page==='accueil') accueil(d)
    else if(page==='tendances') vueTendances(d)
    else publications(d)
  } catch(erreur) {
    if(id!==requete) return
    $('contenu').innerHTML=`<div class="carte bloc pile"><h2>Lecture impossible</h2><p>${html(erreur.message)}</p>
      <p>Vérifiez les fichiers dans le dossier donnees et la fenêtre Python.</p>
      <div class="ligne"><button data-action="relire">Réessayer</button></div></div>`+formulaireImport()
  }
}

function accueil(d) {
  const boutons=['Volume','Sentiments'].map((v,i)=>`<button data-mode="${i}" class="${i===Number(mode)?'choisi':''}">${v}</button>`).join('')
  const legende=mode?[1,2,3].map(i=>`<span><i style="background:${couleurs[i]}"></i> ${titres[i]}</span>`).join(''):'Publications par jour · '+intervalle(options.debut,options.fin)
  $('contenu').innerHTML=cartes(d)+`<div class="graphiques">
    <div class="carte bloc"><div class="tete" style="margin-bottom:0"><h2>Évolution des publications</h2>
    <div class="switch">${boutons}</div></div><div class="legende">${legende}</div><div id="trace"></div></div>${anneau(d)}</div>`+tableTendances(d,true)
  graphique(d,mode)
}
function tableTendances(d,apercu) {
  const jours=d.jours, n=Math.floor(jours.length/2)
  if(!n) return '<div class="carte bloc"><h2>Tendances</h2><p>Sélectionnez au moins deux jours pour comparer les fréquences.</p></div>'
  const p1=intervalle(jours.at(-2*n),jours.at(-n-1)), p2=intervalle(jours.at(-n),jours.at(-1))
  const liste=apercu?d.tendances.slice(0,5):d.tendances.filter(t=>!type||t.statut===type)
  const lignes=liste.map(t=>{
    const max=Math.max(...t.serie)
    const barres=t.serie.length>32?'':t.serie.map((v,i)=>`<span style="height:${v/max*100}%" class="${i<n?'avant':''}"></span>`).join('')
    let classe={'Nouveau':'new','En hausse':'up','En baisse':'down'}[t.statut]||''
    const taux=t.taux===null?'Nouveau':(t.taux>0?'+':'')+nombre(t.taux)+' %'
    const symbole=classe==='up'?icone('hausse'):classe==='down'?icone('baisse'):''
    return `<tr data-mot="${html(t.mot)}"><td><button><span class="hash">#</span>${html(t.mot)}</button></td>
      <td>${t.avant}</td><td><strong>${t.apres}</strong></td>${jours.length<=33?'<td class="optionnel"><div class="barres">'+barres+'</div></td>':''}
      <td><span class="pastille ${classe}" title="${t.statut}">${symbole}${taux}</span></td>
      ${apercu?'':'<td>'+t.statut+'</td>'}<td>${icone('fleche')}</td></tr>`
  }).join('')
  return `<div class="carte table"><div class="tete"><h2>${apercu?'Mots-clés en tendance':'Fréquence des mots-clés'}</h2>
    ${apercu?'<a class="lien" href="#tendances">Voir tout '+icone('suite')+'</a>':'<small>En nombre de publications</small>'}</div>
    <table><thead><tr><th>Mot-clé</th><th>${p1}</th><th>${p2}</th>${jours.length<=33?'<th class="optionnel">Activité</th>':''}<th>Évolution</th>${apercu?'':'<th>Statut</th>'}<th></th></tr></thead>
    <tbody>${lignes}</tbody></table>${lignes?'':'<p class="bloc">Aucun mot-clé dans cette sélection.</p>'}</div>`
}
function vueTendances(d) {
  const tris=['','En hausse','Nouveau','En baisse','Stable','Sans alerte'].map(t=>`<button data-type="${t}" class="${t===type?'actif':''}">${t||'Tous'}</button>`).join('')
  $('contenu').innerHTML=`<div class="carte bloc pile"><div class="ligne"><h2>Comparaison des périodes</h2>
    <a class="lien bout" href="#reglages">Seuil de hausse · ${d.source.config.seuil} % ${icone('options')}</a></div>
    <p>Chaque publication compte une fois par mot suivi ou hashtag. Une hausse est signalée si elle dépasse strictement le seuil.
    ${d.jours.length%2&&d.jours.length>1?'Le premier jour est exclu pour obtenir deux durées égales.':''}</p>
    <div class="tri">${tris}</div></div>`+tableTendances(d,false)
}
function etiquette(avis) {
  const classe=avis==='Positif'?'up':avis==='Négatif'?'down':''
  return `<span class="pastille ${classe}">${avis}</span>`
}
function publications(d) {
  const total=d.publications.length
  let lignes=d.publications.slice(numero,numero+12).map((p,i)=>`<tr data-index="${numero+i}">
    <td><button>${dateFr(p.date)}</button></td><td><div class="reseau">${marque(p.reseau)}${html(p.reseau)}</div></td>
    <td class="post">${html(p.texte)}</td><td>${etiquette(p.sentiment)}</td><td>${p.score>0?'+':''}${p.score}</td>
    <td>${icone('fleche')}</td></tr>`).join('')
  $('contenu').innerHTML=`<div class="carte table"><div class="tete"><h2>${total} publication${total>1?'s':''}</h2><small>Cliquez sur une ligne pour expliquer le score.</small></div>
    <table><thead><tr><th>Date</th><th>Réseau</th><th>Publication</th><th>Sentiment</th><th>Score</th><th></th></tr></thead><tbody>${lignes}</tbody></table>
    <div class="tete"><small>${numero+1} – ${Math.min(numero+12,total)} sur ${total}</small><div class="ligne">
    <button data-action="avant" ${numero===0?'disabled':''}>Précédent</button><button data-action="apres" ${numero+12>=total?'disabled':''}>Suivant</button></div></div></div>`
}
function detail(p) {
  $('detail').innerHTML=`<div class="pile"><div class="ligne"><h2 class="reseau">${marque(p.reseau)}${html(p.reseau)}</h2>
    <button data-action="fermer" class="carre bout" aria-label="Fermer">${icone('fermer')}</button></div>
    <small>${html(p.id)} · ${dateFr(p.date,true)}</small><div class="texte">${html(p.texte)}</div>
    <div class="ligne sep">${etiquette(p.sentiment)} <strong>Score de ${p.score}</strong></div>
    <div class="exemple">${html(p.details.join(' · ')||'Aucun terme du lexique détecté.')}</div>
    <p>Une négation inverse le signe du mot. Un score nul est neutre.</p></div>`
  $('detail').showModal()
}

async function vueRapport(id) {
  const rapport=await api('/rapport?'+new URLSearchParams(options))
  if(id!==requete) return
  $('contenu').innerHTML=`<div class="deux"><div class="carte bloc pile">
    <h2>Rapport hebdomadaire</h2><div class="sub">Aperçu du message</div>
    <strong class="sep">${html(rapport.sujet)}</strong><div class="texte">${html(rapport.corps)}</div>
    <div class="ligne sep">${icone('tableau')} bilan_semaine.csv</div></div>
    <div class="pile"><form id="email" class="carte bloc pile"><h2>Préparer l’e-mail</h2>
    <p>Les 7 jours jusqu’au ${dateFr(options.fin,true)} inclus, avec vos filtres de réseau, de sentiment et de recherche.</p>
    <label>Destinataire<input id="adresse" type="email" required pattern="[a-zA-Z0-9_.+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}" value="veille@example.org"></label>
    <button class="primaire">${icone('mail')} Télécharger le brouillon .eml</button>
    <small>Remplacez l’adresse d’exemple puis ouvrez le fichier dans un logiciel de messagerie. Aucun envoi automatique.</small></form>
    <div class="carte bloc pile"><h2>Exports de la sélection</h2>
    <p>${intervalle(options.debut,options.fin,true)} · ${donnees.publications.length} publications</p>
    <a class="bouton" href="${lien('bilan.csv')}">${icone('tableau')} Bilan quotidien</a>
    <a class="bouton" href="${lien('tendances.csv')}">${icone('hausse')} Tendances</a></div></div></div>`
  $('email').onsubmit=e=>{
    e.preventDefault()
    location.href=lien('rapport.eml')+'&adresse='+encodeURIComponent($('adresse').value)
  }
}
function formulaireImport() {
  return `<form id="importer" class="carte bloc pile"><h2>Importer un CSV</h2>
    <p>Fichier UTF-8 séparé par des points-virgules ou des virgules. Dates au format AAAA-MM-JJ.</p>
    <code class="exemple">id;date;reseau;texte<br>101;2026-12-01;X;Super atelier !</code>
    <label class="choix"><input aria-label="Fichier CSV" type="file" id="csv" accept=".csv,text/csv" required>
    <b>Choisir un CSV</b><span id="chemin">Aucun fichier choisi</span></label>
    <div class="ligne"><button class="primaire">Importer</button><button type="button" data-action="demo">Recharger la démo</button></div>
    <small>Le fichier reste sur cet ordinateur. L’import est actif jusqu’à la fermeture du serveur. Maximum 2 Mo, 5 000 lignes et 366 jours.</small>
    <div id="erreurImport" hidden></div></form>`
}
function rejets(liste) {
  return `<table><thead><tr><th>Ligne</th><th>Identifiant</th><th>Motif du rejet</th></tr></thead>
    <tbody>${liste.map(r=>`<tr><td>${r.ligne}</td><td>${html(r.id||'—')}</td><td style="text-align:left">${html(r.motif)}</td></tr>`).join('')}</tbody></table>`
}
function vueImport(s) {
  $('contenu').innerHTML=`<div class="deux">${formulaireImport()}<div class="carte bloc pile">
    <h2>Source active</h2><strong class="texte">${html(s.nom)}</strong>
    <p>${intervalle(s.debut,s.fin,true)}</p><div class="ligne"><span class="pastille up">${s.total} acceptées</span><span class="pastille down">${s.rejets.length} rejetées</span></div>
    <p>La première ligne valide de chaque identifiant est conservée.</p>
    <a class="lien" href="#accueil">Analyser ces données ${icone('suite')}</a></div></div>
    <div class="carte table"><div class="tete"><h2>Journal des rejets</h2>
    <a class="lien" href="/export/rejets.csv">${icone('telecharger')} Journal CSV</a></div>
    ${s.rejets.length?rejets(s.rejets):'<p class="bloc">Aucun rejet.</p>'}</div>`
}
function vueReglages(c) {
  const liste=(id,nom,n)=>`<label>${nom}<textarea id="${id}" rows="${n}" required>${html(c[id].join(', '))}</textarea></label>`
  $('contenu').innerHTML=`<div class="deux"><form id="params" class="carte bloc pile"><h2>Lexiques et tendances</h2>
    <p>Séparez les mots par des virgules. Les accents et les majuscules sont ignorés.</p>
    ${liste('positifs','Mots positifs (+1)',4)}${liste('negatifs','Mots négatifs (−1)',4)}
    ${liste('negations','Négations',2)}${liste('mots_cles','Mots suivis en plus des hashtags',2)}
    <label>Seuil de hausse (%)<input id="seuil" type="number" required min="0" max="10000" step="any" value="${c.seuil}"></label>
    <div class="ligne"><button class="primaire">Enregistrer et recalculer</button><button type="button" data-action="origines">Réglages d’origine</button></div></form>
    <form class="carte bloc pile" id="essai"><h2>Tester une phrase</h2>
    <p>Le test utilise les derniers lexiques enregistrés.</p>
    <textarea id="phrase" aria-label="Phrase à tester" required rows="3" maxlength="3000">Ce stage n’est pas mauvais.</textarea>
    <div class="ligne"><button>Calculer le score</button></div><div id="score" class="exemple"></div>
    <small>Le signe du total détermine le sentiment. À zéro, la phrase est neutre.</small></form></div>`
  tester()
}
async function tester() {
  const r=await api('/essai',$('phrase').value)
  if($('score')) $('score').innerHTML=`<div class="ligne">${etiquette(r.avis)} <b>Score de ${r.score}</b></div><br>${html(r.details.join(' · ')||'Aucun terme reconnu.')}`
}
document.addEventListener('submit',async e=>{
  e.preventDefault()
  try {
    switch(e.target.id){
      case 'dates':
        if($('debut').value>$('fin').value) return notifier('La date de début dépasse la date de fin.')
        options.debut=$('debut').value
        options.fin=$('fin').value
        fermer()
        await actualiser()
        break
      case 'importer':
        const fichier=$('csv').files[0]
        await api('/import?nom='+encodeURIComponent(fichier.name),fichier)
        reinitialiser()
        ouvrir('import')
        notifier('Import terminé. Consultez le journal des rejets.')
        break
      case 'essai': await tester(); break
      case 'params':
        const config={seuil:Number($('seuil').value)}
        for(const cle of ['positifs','negatifs','negations','mots_cles']){
          config[cle]=$(cle).value.trim().split(/[,\s;]+/).filter(Boolean)
        }
        await api('/parametres',JSON.stringify(config))
        notifier('Paramètres enregistrés et scores recalculés.')
        await actualiser()
        break
    }
  }catch(erreur){
    if(erreur.rejets&&$('erreurImport')){
      $('erreurImport').hidden=false
      $('erreurImport').className='table'
      $('erreurImport').innerHTML=rejets(erreur.rejets)
    }
    notifier(erreur.message)
  }
})
document.addEventListener('click',async e=>{
  const cible=e.target.closest('[data-mot],[data-index]')||e.target.closest('button,a,[data-jour],#cache')
  if(!e.target.closest('.rel')&&!e.target.closest('aside')||e.target.closest('a')) fermer()
  if(!cible) return
  const data=cible.dataset
  const s=donnees?.source
  if(data.mot!==undefined||data.jour!==undefined||data.reseau!==undefined) {
    if(data.mot!==undefined) {
      const mots=new Set([options.recherche.trim(),data.mot])
      $('mot').value=options.recherche=[...mots].join(' ').trim()
    }
    if(data.jour!==undefined) options.debut=options.fin=donnees.jours[Number(data.jour)]
    if(data.reseau!==undefined) options.reseau=data.reseau
    ouvrir('publications')
  }
  if(data.mode!==undefined){mode=data.mode==='1';accueil(donnees)}
  if(data.type!==undefined){type=data.type;vueTendances(donnees)}
  if(data.index!==undefined) detail(donnees.publications[Number(data.index)])
  switch(data.action||cible.id){
    case 'mobile': $('menu').classList.add('ouvert');$('cache').hidden=false; break
    case 'export': basculer('exports','export');break
    case 'periode': basculer('dates','periode');break
    case 'tout': $('debut').value=s.debut;$('fin').value=s.fin;break
    case 'sept':
      let date=new Date(s.fin+'T00:00:00Z')
      date.setUTCDate(date.getUTCDate()-6)
      $('debut').value=[s.debut,date.toISOString().slice(0,10)].sort().at(-1)
      $('fin').value=s.fin
      break
    case 'avant':case 'apres':numero+=data.action==='avant'?-12:12;publications(donnees);scrollTo(0,0);break
    case 'fermer':$('detail').close();break
    case 'origines':
      if(confirm('Rétablir les lexiques et le seuil de la démonstration ?')){
        try {await api('/parametres','defaut');actualiser();notifier('Réglages d’origine rétablis.')}
        catch(erreur){notifier(erreur.message)}
      }
      break
    case 'demo':
      try {await api('/demo','');reinitialiser();actualiser();notifier('Données de démonstration rechargées.')}
      catch(erreur){notifier(erreur.message)}
      break
    case 'reset':reinitialiser();actualiser();break
    case 'relire':actualiser();break
  }
})

function naviguer(){
  page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'accueil'
  fermer()
  type=''
  scrollTo(0,0)
  actualiser()
}
document.addEventListener('change',e=>{
  if(e.target.id==='csv') $('chemin').textContent=e.target.files[0]?.name||'Aucun fichier choisi'
})
for(const elem of document.querySelectorAll('[data-icone]')) elem.insertAdjacentHTML('afterbegin',icone(elem.dataset.icone))
$('periode').insertAdjacentHTML('beforeend',icone('bas'))
for(let i=0;i<21;i++) $('onde').innerHTML+=`<path d="M-10 ${60+i} C78 ${70-4*i} 93 ${i*5-12} 158 ${48+i} S230 ${45-2*i} 250 33" stroke="#6755ef" stroke-opacity=".20" stroke-width=".85" fill="none"/>`
$('mot').oninput=()=>{
  clearTimeout(attente)
  options.recherche=$('mot').value.trim()
  attente=setTimeout(actualiser,180)
}
for(const cle of ['reseau','avis']) $(cle).onchange=()=>{options[cle]=$(cle).value;actualiser()}
window.onhashchange=naviguer
window.onresize=()=>{if(donnees&&page==='accueil')graphique(donnees,mode)}
window.onkeydown=e=>{if(e.key==='Escape') fermer()}
naviguer()
