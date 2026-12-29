import {normalize,names,mentions} from './mica-answers.js?v=conversation-1';
import {projectPlan,radarPlan} from './mica-pathway.js?v=ecoute-2';
import {interpret,feedback,pause} from './mica-rebond.js?v=ecoute-2';
import {answer,choices} from './entretien.js?v=ecoute-2';
import {mask,improvise} from './mica-question.js?v=libre-1';

const catalog=[
  ['perplexity',/\b(sourc\w*|recherch\w*|veille|bibliograph\w*|etude de marche|concurrents?|benchmark|verifier les faits)\b/],
  ['mistral',/\b(numeris\w*|ocr|scann\w*|extra\w*|lire les|recopier|ressais\w*|saisir les|recuperer les (?:champs|informations|montants))\b/],
  ['claude',/\b(analys\w*|compar\w*|resum\w*|synth\w*|contrat\w*|tri(?:er)? les (?:demandes|messages)|classer les demandes|qualifi\w*|prioris\w*|categoris\w*|detecter|incoheren\w*|anomalies?)\b/],
  ['copilot',/\b(excel|exel|tableau|tableaux|tableur\w*|suivi|classer|consolid\w*|google sheets?|sheets?|colonnes?|planning|statistiques?|indicateurs?|doublons?|organiser les|csv)\b/],
  ['chatgpt',/\b(ecri\w*|redig\w*|textes?|publications?|publier|contenu\w*|newsletter\w*|posts?|brouillons?|articles?|legendes?|formuler|repondre|reponses?|script\w*|tradu\w*|slogans?|annonc\w*|argumentaire|idees?)\b/],
  ['gemini',/\b(affiche\w*|visuel\w*|diapo\w*|illustr\w*|images?|video\w*|slides?|presentations?|oral|soutenance|expose)\b/],
  ['n8n',/\b(automat\w*|notifi\w*|avertir|alerte\w*|prevenir|relanc\w*|connecter|integrer|workflows?|rappels?|programmer|synchronis\w*|declench\w*|a chaque|des que|envoi\w*|envoyer|sans intervention|sans ressaisie)\b/]
];
const order=catalog.map(([k])=>k);
const objects=[
  ['factures',/\b(factures?|facturation|notes de frais)\b/],
  ['devis',/\b(devis|offres? de prix)\b/],
  ['commandes',/\b(commandes?|achats?|stocks?)\b/],
  ['réservations',/\b(reservations?|rendez vous|inscriptions?|billetterie)\b/],
  ['candidatures',/\b(candidatures?|candidats?|cvs?)\b/],
  ['demandes',/\b(demandes?|prospects?|tickets?|leads?|reclamations?)\b/],
  ['publications',/\b(posts?|publications?|publier|reseaux sociaux|instagram|linkedin|facebook|tiktok)\b/],
  ['documents',/\b(documents?|rapports?|contrats?|pdfs?|fichiers?)\b/],
  ['messages',/\b(mails?|courriels?|emails?|messages?)\b/]
];
const inputs=[
  ['un formulaire',/\b(formulaires?|google forms?|typeform)\b/],
  ['des PDF',/\b(pdfs?|scans?|papier|pieces jointes?)\b/],
  ['des e-mails',/\b(e ?mails?|courriels?|gmail|outlook|boite mail)\b/],
  ['un site',/\b(site|boutique en ligne|wordpress|shopify)\b/],
  ['un tableur',/\b(?:depuis|dans|via|partir de|sur) (?:un |mon |le |mes )?(?:fichier )?(?:csv|tableau|excel|tableur|google sheet\w*)\b/],
  ['un CRM',/\b(crm|hubspot|salesforce)\b/]
];
const channels=[
  ['Instagram',/\binsta(?:gram)?\b/],['LinkedIn',/\blinkedin\b/],['Facebook',/\bfacebook\b/],['TikTok',/\btik ?tok\b/],
  ['Slack',/\bslack\b/],['Teams',/\bteams\b/],['WhatsApp',/\bwhats ?app\b/],['par e-mail',/\b(par (?:e ?mail|courriel)|gmail|outlook)\b/]
];
const audiences=[
  ['les élèves',/\b(eleves?|lyceens?|etudiants?|apprentis?)\b/],['les clients',/\b(client\w*|acheteurs?)\b/],
  ['les prospects',/\b(prospects?|leads?)\b/],['mon équipe',/\b(equipes?|collegues?|collaborateurs?|salaries?)\b/],
  ['les adhérents',/\b(benevoles?|adherents?|membres?)\b/],['les parents',/\bparents?\b/],['le public',/\b(public|grand public)\b/]
];
const controls=[
  ['paiement reçu',/paiement|\b(?:regle[es]?|reglement|reglees|paye\w*|acquitt\w*)\b/],['doublon',/doublon|deux fois|dupli\w*/],
  ['champ manquant',/manqu\w*|incomplet\w*|absent\w*|vide/],['montant incohérent',/montant|incorrect|erreur de prix/],
  ['réponse reçue',/deja repondu|reponse recue|a repondu/],['refus',/opposition|refus\w*|desabonn\w*/]
];
const detect=(entries,text)=>entries.find(([,re])=>re.test(text))?.[0];
const list=(entries,text)=>entries.filter(([,re])=>re.test(text)).map(([k])=>k);
const unique=values=>[...new Set(values.filter(Boolean))];
const join=arr=>arr.length<2?arr.join(''):arr.slice(0,-1).join(', ')+' et '+arr.at(-1);
const direct=/\b(?:contacter mehmet|votre tarif|vos tarifs|demander un devis|joindre mehmet|voir (?:son|le) cv|rendez vous avec mehmet|depannage|wifi en panne)\b/;
const correction=/\b(?:en fait|finalement|plutot|remplac\w*|non|je corrige|a la place|je prefere|au lieu|je voulais dire|en realite|rectifi\w*)\b/;
const control=/^(?:stop|arrete|arreter|coupe le micro|on arrete|annuler|fin de la conversation|recommen\w*|autre projet|on recommence|voir (?:le|mon) parcours|valider|terminer|ca me va|c est bon)$/;
const projectSignal=/\b(je (?:souhaite|veux|voudrais|gere|recois|dois|dirige|cherche|lance|monte|travaille|prepare)|mon projet|nous |on (?:veut|doit|recoit)|j aimerais|j ai besoin|aide moi a|pour mon|pour ma)\b/;
export function isProject(raw,fromChat=false){
  const q=quantified(raw);
  if(!q||control.test(q)||direct.test(q))return false;
  const count=list(catalog,q).length;
  if(fromChat&&(!projectSignal.test(q)&&count<2||/mehmet|votre formation|ton portfolio|quel est|qui es tu/.test(q)))return false;
  return count>=4||q.length>=62&&(count>=1||projectSignal.test(q))||
    count>=2&&/\b(puis|ensuite|mais|avant|sauf|sans|seulement|si|chaque|valida\w*)\b/.test(q)||
    /(?:\d+|vingt|cent|cinquante) (?:factures?|demandes?|devis|commandes?|reservations?|messages?|dossiers?)/.test(q)||
    !fromChat&&q.length>=18&&!radarPlan(q)||
    projectSignal.test(q)&&/\b(lanc\w*|monter|association|club|festival|salon|restaurant|boutique|gestion|tournoi|fidelis\w*|artis\w*|entreprise)\b/.test(q)&&q.length>=25;
}

// Vosk transcrit souvent les nombres en toutes lettres.
const numerals=new Map();
const units='zero un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(' ');
for(let n=1;n<100;n++){
  const ten=n<20?0:n>=80?8:n>=60?6:Math.floor(n/10);
  const rest=n-ten*10;
  const tens=['','','vingt','trente','quarante','cinquante','soixante','','quatre vingt'][ten];
  const word=(tens+(rest?' '+units[rest]:'')).trim().replace('-',' ');
  numerals.set(word,n);
  if((rest===1||rest===11)&&ten&&ten!==8)numerals.set(tens+' et '+units[rest],n);
}
numerals.set('une',1);
numerals.set('quatre vingts',80);
numerals.set('cent',100);
const unitNames='jour|heure|semaine|facture|document|demande|message|mail|commande|dossier|devis|ticket|inscription|reservation|place|personne|participant|client|unite|e mail|post|publication|eleve';
const spokenNumber=new RegExp('\\b('+[...numerals.keys()].sort((a,b)=>b.length-a.length).join('|')+')(?= (?:'+unitNames+')s?\\b)','g');
function quantified(text){
  return normalize(text).replace(/\b([a-z]+) et une\b/g,'$1 et un')
    .replace(spokenNumber,word=>String(numerals.get(word)))
    .replace(/\b(\d{1,3})\s*(h|j|sem)\b/g,(_,n,unit)=>n+' '+({h:'heures',j:'jours',sem:'semaines'})[unit]);
}
function resolveChoice(q,state){
  const number=q.replace(/^(?:(?:je dirais|je choisis|je prends|plutot|le|la|l|option|numero|choix|reponse) )+/,'').replace(/ (?:option|reponse|choix)$/,'');
  const i=['1 1er 1ere premier premiere une un','2 2e 2eme deux deuxieme second seconde','3 3e 3eme trois troisieme'].findIndex(l=>l.split(' ').includes(number));
  if(i>=0&&state?.options?.[i])return normalize(state.options[i]);
  if(state?.slot==='time'&&/^\d{1,3}$/.test(q))return q+' jours';
  if(state?.slot==='format'&&/^(?:aussi|avec plaisir|bien sur|pourquoi pas)$/.test(q))return 'avec un visuel';
  return q;
}

// Seules ces catégories et des quantités bornées entrent dans les exercices.
function analyse(state,raw){
  const old=state?.facts||{};
  const f={...old};
  const text=mask(raw);
  let q=resolveChoice(quantified(text),state);
  const revised=correction.test(q);
  const removed=[];
  const substitute=(_,former)=>{
    removed.push(...mentions(former));
    return 'plutot ';
  };
  // « Y au lieu de X », « remplace X par Y » et « pas X mais Y ».
  q=q.replace(/\b(?:remplace[rz]?|change[rz]?) (?:l |le |la )?(.{1,46}?) (?:par|pour) /,substitute)
    .replace(/\b(?:au lieu d(?:e)?|a la place d(?:e)?|plutot que) (.*?)(?= (?:et|mais|puis) |$)/,substitute)
    .replace(/\bpas (?:de |d )?(.{1,36}?) (?:mais|plutot) /,substitute)
    .trim();
  if(old.delay&&/^(?:non |en fait |plutot |finalement )+\d{1,3}$/.test(q))q+=' '+old.delay.split(' ')[1];
  const ignored=new Set(old.excluded),tasks=new Set(old.tasks);
  for(const key of removed){ignored.add(key);tasks.delete(key);}
  let positive='';
  for(const clause of q.split(/\b(?:puis|ensuite|mais|et|plutot que|a la place de)\b/)){
    const parts=clause.replace(/\bpas si /g,'si ').split(/\b(?:sans(?! intervention| ressaisie)|sauf|exclure|eviter|pas (?:de |d )?|ne souhaite plus |plus (?:de |d )|aucun(?:e)? |ni )\b/);
    const no=parts.slice(1).join(' ');
    const yes=parts[0];
    for(const k of [...mentions(no),...list(catalog,no)]){
      // Les restrictions d’envoi ne suppriment pas les autres automatisations.
      if(k==='n8n'&&/envoi|envoy|publier/.test(no)&&!mentions(no).includes(k))continue;
      ignored.add(k);tasks.delete(k);
    }
    for(const k of mentions(yes))if(revised)ignored.delete(k);
    if(/excel|sheets?/.test(yes)&&revised)ignored.delete('copilot');
    positive+=' '+yes;
  }
  positive=positive.trim();
  const add=k=>{if(!ignored.has(k))tasks.add(k);};
  const item=detect(objects,positive);
  const generic=['documents','messages'];
  if(item&&(!f.item||!generic.includes(item)&&(revised||generic.includes(f.item))))f.item=item;
  const source=detect(inputs,positive);
  if(source&&(!f.source||revised&&source!=='un tableur'||source==='un formulaire'||state?.slot==='source'))f.source=source;
  const out=detect(channels,positive);
  if(out&&(!f.channel||revised||state?.slot==='channel'||f.channel==='par e-mail'))f.channel=out;
  const target=detect(audiences,positive);
  if(target&&!(state?.slot==='block'&&/si |paye|regle|repondu/.test(q)))f.audience=target;
  const amount=q.match(/\b(\d{1,4}) (?:nouvelles? |nouveaux? )?(?:factures?|demandes?|devis|commandes?|reservations?|messages?|dossiers?|posts?|publications?|personnes?|documents?|mails?|e mails?|clients?|eleves?|inscriptions?|tickets?)\b/);
  if(amount&&(!f.item||detect(objects,amount[0])===f.item)&&!/limite|capacite|maximum|au plus/.test(q)&&Number(amount[1])>1)f.count=Number(amount[1]);
  const cadence=q.match(/\b(?:par |chaque |tous les |toutes les |tous |les )(jour|semaine|mois|lundi|matin|soir|vendredi)s?\b/);
  if(cadence)f.frequency=cadence[1];
  if(/hebdomadaire/.test(q))f.frequency='semaine';
  if(/quotidien/.test(q))f.frequency='jour';
  if(/mensuel/.test(q))f.frequency='mois';
  const capacity=q.match(/\b(\d{1,4}) (?:places?|participants?|personnes?|inscriptions?|reservations?)\b/);
  if(capacity&&(old.capacity||/limite|capacite|maximum|au plus|\bplaces?\b|complet/.test(q)))f.capacity=Number(capacity[1]);
  if(/liste d attente|(?:mettre|les placer|la mettre) en attente|sur liste/.test(positive))f.overflow='Liste d’attente';
  if(/ferm\w* (?:les )?inscriptions|inscriptions fermees|clore les inscriptions|on ferme|on arrete les inscriptions/.test(positive))f.overflow='Clôture des inscriptions';
  if(/prevenir l equipe/.test(positive)&&state?.slot==='capacity')f.overflow='Alerte à l’équipe';
  const delay=positive.match(/\b(\d{1,3}) (jours?|heures?|semaines?)\b/);
  if(delay){
    const unit=delay[2].replace(/s$/,'');
    const before=old.delay?.split(' ');
    let n=Number(delay[1]);
    const relative=positive.match(/\b(?:jours?|heures?|semaines?) (?:de |en )?(plus|moins)\b/);
    if(relative){
      if(!before||before[1].replace(/s$/,'')!==unit)return old;
      n=Number(before[0])+(relative[1]==='plus'?n:-n);
      if(n<1||n>999)return old;
    }
    f.delay=n+' '+unit+(n===1?'':'s');
    delete f.instant;
  }
  if(!delay&&/a reception|des reception|a chaque|des qu|immediat|a l arrivee|tout de suite/.test(positive)){
    f.instant=true;
    if(revised)delete f.delay;
  }
  if(/premier essai|debutant|je debute|pas a pas|guide|premiere fois|tres simple|facile|novice|on commence doucement|jamais utilise|j y connais rien/.test(q))f.level='start';
  if(/avance|autonome|maitrise deja|defi|expert|intermediaire/.test(positive))f.level='challenge';
  if(/anonym|confidentiel|sensible|prive|localement|personnel|hors ligne|sur place/.test(q))f.private=true;
  if(/(?:avant|apres|avec|sous|je|dois|faut|on|ma|une|un) (?:la |mon )?(?:valida\w*|accord|feu vert|control\w*|relire|verifi\w*|approuv\w*)|manuell|humain|brouillon|ne (?:pas |jamais )?(?:envoy|envoi)|sans (?:envoi|envoyer|publier)|rien (?:envoyer|sans)|pas d envoi|seulement si/.test(q))f.review=true;
  if(/relire|je (?:les |la |le )?(?:relis|valide|verifie|controle)|mon accord|mon feu vert|avant d envoyer/.test(positive))f.review=true;
  if(/(?:sans|pas de|aucune) validation|automatique apres test/.test(q))f.review=false;
  if(/validation humaine|automatique apres test/.test(positive)&&!(/sans envoi|brouillon/.test(q)))delete f.draft;
  if(/ni envoi|pas d envoi|sans envoi|jamais (?:d )?envoy|uniquement (?:un |des )?brouillons?|brouillon seulement/.test(q))f.draft=true;
  if(/relanc|rappel/.test(positive))f.follow=true;
  if(/sans (?:les )?relance|pas de relance|plus de relance/.test(q)){f.follow=false;delete f.delay;}
  if(/compar\w*|choisir entre|deux offres/.test(positive))f.compare=true;
  if(/resum|synthese|compte rendu/.test(positive))f.summary=true;
  if(/poster|publications?|publier|posts?|reseaux sociaux|instagram|facebook|linkedin|tiktok/.test(positive))f.social=true;
  if(/diffus\w*|programm\w* (?:les |des |la |mes )?(?:publi|post)|publier automatiquement/.test(positive))f.distribute=true;
  if(/oral|presentation|expose|diapo/.test(positive))f.oral=true;
  if(/reunion|compte rendu/.test(positive))f.meeting=true;
  if(/doublon|incoheren|manqu|traiter les exceptions|bloqu|deja pay|verifi\w* le (?:montant|paiement)|si |sauf |sauf si|a deja|uniquement|des que|lorsque/.test(q)||state?.slot==='block'){
    const found=list(controls,q);
    if(found.length){
      f.checks=unique([...(revised?[]:old.checks||[]),...found]);
      f.check=f.checks[0];
    }
  }
  if(/\b(?:sans|pas d|plus d) (?:excel|google sheets?)\b/.test(q))delete f.grid;
  if(/google sheets?|sheets?/.test(positive))f.grid='Google Sheets';
  else if(/\b(excel|exel)\b/.test(positive))f.grid='Excel';
  if(state?.slot==='format'&&/texte seul|juste le texte|sans image|sans visuel/.test(q)){
    f.textOnly=true;
    tasks.delete('gemini');
  }
  if(/visuel|photo|illustration|image/.test(positive))delete f.textOnly;
  for(const k of [...list(catalog,positive),...mentions(positive)])add(k);
  if(f.item==='factures'||f.source==='des PDF'&&(!tasks.size||tasks.has('copilot')||/montant|champs|classer|recupere/.test(q)))add('mistral');
  if(f.item==='devis'&&f.compare||f.summary)add('claude');
  if(f.social)add('chatgpt');
  if(f.oral)add('gemini');
  if(f.follow||f.delay||f.instant||/a la reception|declencher|des reception/.test(positive))add('n8n');
  if(f.follow&&!/deja un tableau|tableau est pret/.test(q))add('copilot');
  if(/priorite|gagner du temps|organisation|centralis\w*|liste d attente|gestion des|suivre les|gerer les/.test(positive)&&!tasks.size)add('copilot');
  if(/redaction|mail de|confirmer|confirmation|communiquer|convaincre|inviter|preparer un message|mettre en valeur|vendre|promouvoir|attirer|faire connaitre/.test(positive))add('chatgpt');
  if(/preparer les visuels|avec un visuel/.test(positive))add('gemini');
  if(f.item==='réservations'||f.item==='commandes'||f.capacity||f.grid)add('copilot');
  if(f.overflow)add('n8n');
  if(f.capacity&&!f.item)f.item='réservations';
  if(f.social&&f.item&&!['messages','publications','documents'].includes(f.item)){
    f.multi=true;
    if(state?.slot==='branch'||revised){
      if(/publi|insta|communication|contenu|reseaux|marketing/.test(positive))f.branch='social';
      else if(/suivi|gestion|trait|resa|client/.test(q)||q.includes(normalize(f.item)))f.branch='business';
    }
    if(f.branch)f.priority=f.branch==='social'?'chatgpt':'copilot';
  }
  if(!tasks.size&&f.source==='un tableur')add('copilot');
  if(!tasks.size&&f.item==='documents')add('claude');
  if(!tasks.size&&f.item)add('copilot');
  if(state?.slot==='priority'){
    const pick=[...mentions(positive),...list(catalog,positive)].find(k=>tasks.has(k));
    if(pick)f.priority=pick;
  }
  f.tasks=order.filter(k=>tasks.has(k)&&!ignored.has(k));
  f.excluded=[...ignored];
  if(!f.tasks.includes(f.priority))delete f.priority;
  return f;
}

function rhythm(f){
  if(f.delay)return 'après '+f.delay;
  if(f.instant)return 'à chaque arrivée';
  if(!f.frequency)return '';
  return (!f.count||/lundi|vendredi|matin|soir/.test(f.frequency)?'chaque ':'par ')+f.frequency;
}
export function labels(f){
  if(!f)return [];
  return unique([
    f.item&&(f.count?f.count+' ':'')+f.item+(f.frequency&&f.count?' '+rhythm({frequency:f.frequency,count:f.count}):''),
    f.source&&({'des PDF':'PDF','des e-mails':'E-mails','un formulaire':'Formulaire','un site':'Site web','un tableur':!f.grid&&'Tableur','un CRM':'CRM'}[f.source]),
    f.multi&&!f.channel&&'Publications',f.grid,f.channel,f.audience,(f.delay||f.instant||!f.item||!f.count)&&rhythm(f),f.capacity&&f.capacity+' places',f.overflow,f.priority&&'Priorité '+names[f.priority],
    f.draft?'Brouillon uniquement':f.review?'Validation humaine':f.review===false?'Automatique après test':'',...(f.checks||[f.check]),
    f.private?'Données anonymisées':'',
    ...f.excluded.map(k=>'Sans '+names[k])
  ]);
}
function build(f){
  if(!f.tasks.length)return null;
  const keys=[...f.tasks];
  if(f.priority&&keys.includes(f.priority)){
    keys.splice(keys.indexOf(f.priority),1);
    keys.unshift(f.priority);
  }
  return projectPlan(keys,{guided:true,brief:f,level:f.level,bill:f.item==='factures',
    visual:!f.oral,offers:f.compare&&f.item==='devis',meeting:f.meeting,summary:f.summary,
    follow:f.follow,mail:!f.social&&!f.oral,article:false});
}

// Les questions locales combinent l’objet, les contraintes connues et la décision à prendre.
function missing(f,asked,initial){
  const has=k=>f.tasks.includes(k);
  const subject=f.item?(f.count?`les ${f.count} ${f.item}`:'les '+f.item):'les données';
  const media=f.social&&(!f.multi||f.branch==='social'||f.distribute&&!f.follow);
  const channel=f.channel&&(media||!f.multi)?' '+(f.channel==='par e-mail'?f.channel:'sur '+f.channel):'';
  const unknown=slot=>!asked.includes(slot);
  const candidates=[];
  function option(slot,when,question,...options){
    if(when&&unknown(slot))candidates.push({slot,question,options});
  }
  const action=media?'la publication':f.follow?'la relance':f.item==='réservations'?'la confirmation':'l’envoi';
  const focus=initial.split(/[.!?,\n]/)[0].replace(/^.*?\b(?:je (?:souhaite|veux|voudrais|dois)|je cherche à|j’aimerais|nous voulons)\s+/i,'').trim();
  const subjectText=focus.replace(/^(?:je |nous |j[’'])[^ ]+ (?:un |une |le |la |mon |ma |des )/i,'').split(/ (?:pour |afin de |qui |et |avec |dans )/i)[0].slice(0,66);
  const topic=subjectText.length>5&&!/[\[\]@<>{}]/.test(subjectText)?'« '+subjectText+' »':'ce projet';
  option('goal',!f.tasks.length,`Pour ${topic}, quel résultat concret voulez-vous obtenir en premier ?`,'Organiser le suivi','Préparer un message','Comparer des solutions');
  option('branch',f.multi&&!f.branch,'Pour les '+f.item+' et les publications, quelle partie voulez-vous tester en premier ?','Traiter les '+f.item,'Préparer les publications');
  option('priority',f.tasks.length>3&&!f.priority&&!f.multi,`Votre projet mobilise ${f.tasks.length} outils. Quelle partie voulez-vous tester en premier ?`,
    ...f.tasks.filter(k=>k!=='n8n').slice(0,3).map(k=>names[k]));
  option('source',!media&&!f.oral&&!f.source&&(has('mistral')||has('n8n')||has('copilot')),
    f.item?`Comment recevez-vous ${subject} avant de les traiter${f.grid?' dans '+f.grid:''} ?`:'D’où partent les informations que vous voulez traiter'+channel+' ?',
    'Des PDF','Un formulaire','Des e-mails');
  option('capacity',!media&&f.capacity&&!f.overflow,
    `Une fois les ${f.capacity} places réservées, que doit-il se passer pour les demandes suivantes ?`,
    'Liste d’attente','Fermer les inscriptions','Prévenir l’équipe');
  option('block',!media&&!f.check&&!f.capacity&&has('n8n')&&(f.follow||f.item==='factures'||f.item==='réservations'),
    `Pour ${subject}, dans quel cas faut-il bloquer ${action}${channel}${f.delay?' après '+f.delay:''} ?`,
    f.item==='factures'?'Paiement reçu':'Champ manquant','Doublon',f.follow?'Réponse reçue':f.item==='réservations'?'Paiement reçu':'Montant incohérent');
  option('review',f.review===undefined&&!f.draft&&has('n8n'),
    `Avant ${action}${channel}, quel contrôle voulez-vous garder ?`,
    'Brouillon seulement','Validation humaine','Automatique après test');
  option('time',!f.delay&&!f.instant&&has('n8n')&&(!f.frequency||f.follow),
    f.follow?`Après quel délai voulez-vous préparer la relance pour ${subject} ?`:
    `Quand faut-il déclencher le traitement${f.source?' depuis '+f.source:''}${channel} ?`,
    ...(f.follow?['Après 2 jours','Après 7 jours','Après 15 jours']:['À chaque arrivée','Chaque matin','Chaque semaine']));
  option('audience',(!f.multi||media)&&!f.audience&&(has('chatgpt')||has('gemini')),
    `À qui s’adresse ${f.oral?'la présentation':f.social?'votre contenu':'le message'}${channel} ?`,
    'Mes clients','Mon équipe','Des élèves');
  option('format',media&&!f.textOnly&&has('chatgpt')&&!has('gemini')&&!f.excluded.includes('gemini'),
    `Pour votre publication${channel}${f.audience?' destinée à '+({ 'mon équipe':'votre équipe','les élèves':'des élèves','les clients':'vos clients','les prospects':'vos prospects','le public':'un large public','les adhérents':'vos adhérents','les parents':'des parents'}[f.audience]):''}, faut-il aussi créer un visuel ?`,
    'Texte seul','Avec un visuel');
  option('compare',has('claude')&&!f.compare&&!f.summary,
    `Que faut-il repérer dans ${subject} pour décider de la suite ?`,'Une synthèse','Les différences à comparer','Les anomalies');
  option('channel',media&&!f.channel,`Où souhaitez-vous diffuser ${has('gemini')?'le texte et le visuel':'vos publications'} ?`,
    'Instagram','LinkedIn','Facebook');
  option('destination',has('mistral')&&!has('copilot')&&!f.excluded.includes('copilot')&&!f.compare,
    `Où faut-il regrouper les informations extraites${f.item?' des '+f.item:''} ?`,'Dans Excel','Dans Google Sheets','Dans une synthèse');
  option('level',!f.level&&f.tasks.length>0,`Pour démarrer avec ${names[f.priority||f.tasks[0]]}, on avance pas à pas ou on essaie un cas plus difficile ?`,
    'Premier essai guidé','Défi avancé');
  return candidates[0];
}

function suggest(state,raw,skip){
  const facts=skip?state.facts:analyse(state,raw);
  const plan=build(facts);
  const turns=[...state?.turns||[],{q:state?.question||'',a:mask(raw)}].slice(-6);
  // Une correction hors sujet (le tableur, le volume…) ne répond pas à la question en cours.
  const slot=state?.slot;
  const previous=state?.asked||[];
  const choice=resolveChoice(quantified(raw),state);
  const known=state?.options?.some(label=>normalize(label)===choice);
  const pending=missing(facts,previous,turns[0].a);
  const answered=skip||known||pending?.slot!==slot;
  const asked=answered?unique([...previous,slot]):previous;
  const next=answered?missing(facts,asked,turns[0].a):pending;
  const aside=skip?'On pourra y revenir.':feedback(state?.facts,facts);
  if(plan&&(!next||asked.length>=4))return {id:'ready',facts,plan,aside};
  return {id:'free',facts,turns,asked,plan,aside,...(next||{
    slot:'clarify',question:'Quelle tâche vous prend le plus de temps aujourd’hui ?',
    options:['Analyser des documents','Écrire des contenus','Organiser un tableau']
  })};
}

function resolve(state,raw){
  return interpret(state,raw,state?.options||choices[state?.id]||[]);
}

export function previewPlan(state,raw){
  const {input,skip,hold}=resolve(state,raw);
  if(skip||hold)return state?.plan;
  if(state?.id==='free'||!choices[state?.id]&&isProject(input))return build(analyse(state,input));
  return answer(state,input)?.plan;
}

// Une action explicite (arrêt, retour au site, fin du parcours) ne dépend jamais du modèle.
export async function converse(state,raw,{signal=new AbortController().signal,generate=improvise,force=false}={}){
  const q=normalize(raw);
  if(/^(?:stop|arrete|arreter|coupe le micro|on arrete|annuler|fin de la conversation)$/.test(q))return {id:'stop'};
  if(/^(?:recommen\w*|autre projet|on recommence|nouveau projet)$/.test(q))return {id:'goal'};
  if(state?.plan&&control.test(q)&&!(state.recommend&&q==='ca me va'))return {id:'ready',plan:state.plan,facts:state.facts};
  const {input,skip,hold}=resolve(state,raw);
  if(hold)return hold;
  const started=state?.id==='free';
  const old=answer(started?null:state,skip?'je ne sais pas':input);
  if(direct.test(q)&&old.target)return old;
  const preset=choices[state?.id]?.some(option=>normalize(option)===normalize(input));
  const detailed=!preset&&isProject(input);
  if(preset&&!old.retry)return old;
  if(!started&&!force&&!detailed){
    if(old.target||old.id==='ready'||state&&state.id!=='goal'&&!old.retry)return old;
  }
  const prior=state?.plan;
  const seed=started?state:prior?{facts:prior.flags.brief||{
    tasks:prior.steps.map(s=>s.tool),social:prior.flags.visual,follow:prior.flags.follow,
    item:prior.flags.bill?'factures':undefined,level:prior.flags.level
  }}:null;
  const local=suggest(seed,input,started&&skip);
  if(local.id==='ready')return local;
  const generated=skip?null:await generate(local.turns,labels(local.facts),signal);
  signal.throwIfAborted();
  if(!generated){
    if(!started&&!force&&!detailed&&old.id!=='clarify'&&!old.retry)return old;
    if(!started&&!force&&!detailed&&q.length<14&&!local.plan)return old;
    if(started&&!skip&&state.slot===local.slot&&JSON.stringify(state.facts)===JSON.stringify(local.facts)){
      return pause(state,state.detour?'Vous pouvez dire « passer » pour y revenir plus tard.':'Je ne suis pas sûr d’avoir compris. Un exemple ou un numéro de réponse suffit.');
    }
    return local;
  }
  const f=local.facts;
  if(mentions(normalize(generated.question)).some(k=>f.excluded.includes(k)))return local;
  // Le modèle ne peut ni annuler un refus ni inventer une URL ou un service.
  if(!f.tasks.length||local.turns.length===1||detailed){
    const additions=generated.route.filter(k=>!f.excluded.includes(k));
    f.tasks=order.filter(k=>f.tasks.includes(k)||additions.includes(k));
  }
  return {...local,generated:true,slot:'libre'+local.turns.length,question:generated.question,options:generated.options,plan:build(f)};
}

export function resumeBrief(plan){
  const facts=plan.flags.brief;
  if(!facts)return null;
  const next=missing(facts,[],labels(facts).join(', '));
  return {id:'free',plan,facts,asked:[],turns:[{q:'',a:labels(facts).join(', ')+' — '+plan.steps.map(s=>s.title).join(', ')}],
    ...(next||{slot:'adjust',question:'Quelle partie du parcours souhaitez-vous modifier ou approfondir ?',options:['Premier essai guidé','Défi avancé']})};
}
