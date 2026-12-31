// Ce fichier dessine les séries déjà calculées par Python.
const $ = id => document.getElementById(id)
const html = valeur => String(valeur).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const nombre = n => n.toLocaleString('fr-FR',{maximumFractionDigits:2})
const dateFr = (jour, annee=false) => new Date(jour+'T12:00:00').toLocaleDateString('fr-FR',
  {day:'numeric',month:'short',year:annee?'numeric':undefined})
function intervalle(a,b,an=false) {
  if (a===b) return dateFr(a,true)
  const gauche = a.slice(0,7)===b.slice(0,7) ? Number(a.slice(8)) : dateFr(a,a.slice(0,4)!==b.slice(0,4))
  return gauche+' – '+dateFr(b,an)
}

const dessins = {
  grille:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  messages:'M15 15H8l-5 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2ZM8 18v.5A1.5 1.5 0 0 0 9.5 20H17l4 2V10a2 2 0 0 0-2-2',
  hausse:'M2 18l7-7 4 4 9-10m-7 0h7v7', baisse:'M2 6l7 7 4-4 9 10m-7 0h7v-7',
  rapport:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h6',
  base:'M3 6a9 3.6 0 1 0 18 0 9 3.6 0 1 0-18 0v12c0 5 18 5 18 0V6 M3 12c0 5 18 5 18 0',
  options:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h5m4 0h9M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  chercher:'M3 10.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0M16 16l5 5',
  telecharger:'M12 3v12m-5-5 5 5 5-5 M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  date:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
  monde:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
  reset:'M3 11a9 9 0 1 1 2 7M3 5v6h6',menu:'M3 5h18M3 12h18M3 19h18',
  suite:'M5 12h14m-6-6 6 6-6 6',fleche:'M9 6l6 6-6 6',bas:'M6 9l6 6 6-6',
  fermer:'M6 6l12 12M6 18 18 6',tableau:'M3 4h18v16H3zM3 10h18M3 15h18M10 10v10',
  mail:'M3 5h18v14H3zM3 6l9 7 9-7', total:'M4 5h16v12H10l-6 4zM8 9h8M8 13h5'
}
const visage = 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M8.5 10h.25m6.5 0h.25 '
dessins.sourire = visage+'M8 14q4 5 8 0'
dessins.neutre = visage+'M8 15h8'
dessins.triste = visage+'M8 16q4-5 8 0'
function icone(nom) {
  return `<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${dessins[nom]}"/></svg>`
}
const couleurs = ['#5d4cee','#10ae88','#f3a42e','#ed5571']
const titres = ['Publications','Positives','Neutres','Négatives']
const cles = ['Total','Positif','Neutre','Négatif']
const reseaux = {Instagram:'#ec5494', Facebook:'#4278f6', LinkedIn:'#17acbd',X:'#27314b'}
const marques = {
  Instagram:'<rect x="2" y="2" width="20" height="20" rx="6" fill="#ed5194"/><rect x="6" y="6" width="12" height="12" rx="3.6" stroke="white" stroke-width="1.6"/><circle cx="12" cy="12" r="3" stroke="white" stroke-width="1.5"/><circle cx="16" cy="8" r=".95" fill="white"/>',
  Facebook:'<circle cx="12" cy="12" r="10" fill="#4278f6"/><path fill="white" d="M13.5 22v-8h2.7l.4-3h-3V9q0-1.7 1.6-1.7h1.6V4.6c-5-.8-6.6 1-6.6 4.4v2H8v3h2.2v8z"/>',
  LinkedIn:'<rect x="2" y="2" width="20" height="20" rx="4" fill="#129faf"/><path fill="white" d="M6 10h2.8v8H6zm4.5 0h2.6v1.1C15 8.6 19 9 19 13.2V18h-2.8v-4.3c0-2.4-3-2.4-3 0V18h-2.7z"/><circle cx="7.4" cy="7.2" r="1.5" fill="white"/>',
  X:'<rect x="2" y="2" width="20" height="20" rx="5" fill="#27314b"/><path stroke="white" stroke-width="1.25" d="M6 6h3.6L18 18h-3.5z M6 18l5-5.7M13 10.9 17.6 6"/>'
}
function marque(r,c='#6f77a8') {
  let forme = Object.hasOwn(marques,r) ? marques[r] : `<circle cx="12" cy="12" r="9" fill="${c}"/>`
  return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${forme}</svg>`
}

// Raccorder les points par des courbes dont les extrémités restent à la bonne hauteur.
function chemin(points) {
  let d = 'M'+points[0]
  for (let i=1;i<points.length;i++){
    let [a,b] = points[i-1], [x,y] = points[i], largeur = (x-a)*.42
    d += ` C${a+largeur},${b} ${x-largeur},${y} ${x},${y}`
  }
  return d
}
function zone(points,bas,c,id) {
  if(points.length<2) return ''
  return `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".2"/><stop offset="1" stop-color="${c}" stop-opacity=".01"/></linearGradient></defs>
  <path d="${chemin(points)} V${bas} H${points[0][0]}Z" fill="url(#${id})"/>`
}
function mini(serie,i) {
  const c=couleurs[i], max=Math.max(1,...serie)
  const points=serie.map((v,j)=>[2+j*96/Math.max(1,serie.length-1),32-v*29/max])
  if(points.length<2) return ''
  return `<svg aria-hidden="true" viewBox="0 0 100 38" preserveAspectRatio="none" class="mini">${zone(points,38,c,'mini'+i)}
    <path d="${chemin(points)}" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`
}
function cartes(d) {
  const total=d.publications.length
  return '<div class="cartes">'+cles.map((cle,i)=>{
    const n=d.series[cle].reduce((a,b)=>a+b,0)
    const part = i ? `<span class="part">${nombre(Math.round(1000*n/total)/10)} %</span>` : ''
    const fonce = ['#5948e7','#078466','#a5650a','#ce3653'][i]
    const image=icone(['messages','sourire','neutre','triste'][i])
    return `<div class="carte indicateur" style="--couleur:${couleurs[i]};--clair:${couleurs[i]}18;--fonce:${fonce}">
      <div class="etiquette"><span class="icone">${image}</span>${titres[i]}</div>
      <div class="chiffre"><strong>${n}</strong>${part}${mini(d.series[cle],i)}</div></div>`
  }).join('')+'</div>'
}
function anneau(d) {
  const total=d.publications.length
  let debut=0, arcs='', liste=''
  const parts=Object.entries(d.reseaux).sort((a,b)=>b[1]-a[1])
  parts.forEach(([r,n],i)=>{
    const couleur=Object.hasOwn(reseaux,r)?reseaux[r]:couleurs[i%4]
    let pct=n/total*100, gap=parts.length===1?0:Math.min(0.7,pct/4)
    arcs+=`<circle cx="60" cy="60" r="50" stroke="${couleur}" stroke-width="15" pathLength="100" stroke-dasharray="${pct-gap} ${100-pct+gap}" stroke-dashoffset="-${debut}"/>`
    debut+=pct
    liste+=`<button class="reseau" data-reseau="${html(r)}" title="${html(r)} · ${nombre(Math.round(pct*10)/10)} %">
       ${marque(r,couleur)}<span>${html(r)}</span><b>${n}</b></button>`
  })
  return `<div class="carte bloc sources"><h2>Répartition par réseau</h2>
    <div class="anneauZone"><div class="anneau"><svg viewBox="0 0 120 120" fill="none" aria-hidden="true">${arcs}</svg>
    <div><b>${total}</b>publications</div></div><div class="ventilation">${liste}</div></div></div>`
}
function graphique(d,mode) {
  const cible=$('trace')
  if(!cible) return
  const w=cible.clientWidth, h=cible.clientHeight, jours=d.jours
  const n=jours.length, indices=mode?[1,2,3]:[0]
  const haut=Math.max(...d.series[mode?'Positif':'Total'],...(mode?[...d.series.Neutre,...d.series['Négatif']]:[]))
  const pas = [1,2,3,5,10,20,25,50,100,200,500,1000,2000].find(i=>i*6>=haut)
  const graduations = Math.max(2,Math.ceil(haut/pas))
  const gauche=haut>999?39:29, droite=w-13, bas=h-28
  const largeur=(droite-gauche)/Math.max(1,n-1)
  const x=i=>n===1?w/2:gauche+largeur*i, y=v=>bas-(bas-9)*v/(graduations*pas)
  let contenu=''
  for(let j=0;j<=graduations;j++) {
    const pos=y(j*pas)
    contenu+=`<path d="M${gauche} ${pos}H${droite}" stroke="#e4e8f1" stroke-dasharray="4 4"/>
      <text x="${gauche-10}" y="${pos+4}" text-anchor="end">${j*pas}</text>`
  }
  const saut=Math.max(1,Math.ceil((n<=15?28:57)/largeur))
  jours.forEach((jour,i)=>{
    if(i%saut===0) contenu+=`<text x="${x(i)}" y="${h-4}" text-anchor="middle">${n<=15?jour.slice(8):jour.slice(8)+'/'+jour.slice(5,7)}</text>`
  })
  for (const i of indices) {
    const c=couleurs[i], points=d.series[cles[i]].map((v,j)=>[x(j),y(v)])
    if(!mode) contenu+=zone(points,bas,c,'aire')
    contenu+=`<path d="${chemin(points)}" stroke="${c}" stroke-width="${mode?2.2:2.8}" fill="none"/>`
    if(n<=35) for (const [a,b] of points) contenu+=`<circle cx="${a}" cy="${b}" r="3.7" stroke="white" stroke-width="1.7" fill="${c}"/>`
  }
  jours.forEach((jour,i)=>{
    const a=Math.max(0,x(i)-largeur/2),b=Math.min(w,x(i)+largeur/2)
    contenu+=`<rect class="survol" data-jour="${i}" role="button" tabindex="0" aria-label="${dateFr(jour,true)}, ${d.series.Total[i]} publications" x="${a}" y="0" width="${b-a}" height="${bas+4}" fill="transparent"/>`
  })
  cible.innerHTML=`<svg width="100%" height="100%">${contenu}</svg><div class="flottant" hidden></div>`
  let bulle=cible.lastElementChild
  for (const rect of cible.querySelectorAll('rect')){
    const i=Number(rect.dataset.jour)
    rect.onmouseenter=rect.onfocus=()=>{
      bulle.innerHTML='<b>'+dateFr(jours[i],true)+'</b><br>'+indices.map(k=>titres[k]+' · '+d.series[cles[k]][i]).join('<br>')
      bulle.style.left=Math.min(w-69,Math.max(69,x(i)))+'px'
      bulle.style.top=Math.max(mode?79:36,y(d.series[cles[indices[0]]][i])-10)+'px'
      bulle.hidden=false
    }
    rect.onmouseleave=rect.onblur=()=>bulle.hidden=true
    rect.onkeydown=e=>{if(e.key==='Enter') rect.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
  }
}
