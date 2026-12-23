import {card,classify,mentions,names,normalize,tools} from './mica-answers.js?v=conversation-1';

// Un parcours ne contient que des identifiants du catalogue et un indice de lecture.
const start='Créer mon parcours',next='Étape suivante',recap='Mon récapitulatif',first='Par quoi commencer ?';
const presets=[
  'Extraire mes factures dans Excel et automatiser les relances',
  'Vérifier mes sources et préparer un oral',
  'Écrire un post Instagram et créer son visuel',
  'Comparer des devis et automatiser le suivi'
];
const signals={
  mistral:/\b(ocr|numeris\w*|scann?\w*|factures?|tickets? de caisse|extraction|extraire|ressais\w*|recopi\w*)\b/,
  perplexity:/\b(sources?|sourc\w*|bibliograph\w*|veille|fiabilite|infos? fiables?|recherches?|verifier (?:une |des |les |l )?(?:infos?|informations?|faits?|chiffres?))\b/,
  claude:/\b(contrats?|offres?|documents?|pdfs?|devis|rapports?|dossiers?|synthese|resumer|resume|synthetiser)\b/,
  copilot:/\b(excel|exel|tableurs?|tableaux?|tableau|colonnes?|feuilles? de calcul|microsoft 365)\b/,
  chatgpt:/\b(publications?|rediger|newsletter|story|stories|posts?|poster|legendes?|textes?|articles?|ecrire|insta(?:gram)?|linkedin|publier|contenus?|brouillons?)\b/,
  gemini:/\b(visuels?|affiches?|illustrations?|oral|diapo\w*|exposes?|presentations?|soutenance|images?|slides?)\b/,
  n8n:/\b(automat\w*|relanc\w*|workflows?|rappels?|sans ressaisie|sans intervention|suivi des? clients?)\b/
};
const order=Object.keys(signals);
function topics(input){
  const found=new Set(),excluded=new Set();
  // Séparer les intentions avant de consulter le même petit réseau que le guide.
  const chunks=normalize(input.replace(/[,;+.!?\n]/g,' et ')).split(/\b(?:et|puis|ensuite|enfin|mais|avant de|apres avoir|ainsi que|aussi|pour ensuite)\b/);
  for(const part of chunks){
    const q=part.trim();
    if(!q)continue;
    const skip=q.match(/\b(?:sans(?! ressaisie| intervention)|pas de|pas d|pas besoin de|(?:ne |n )?(?:veux|souhaite|utilise) (?:pas|plus)|eviter|sauf|retire|enleve|supprime)\b/);
    const yes=skip?q.slice(0,skip.index):q;
    if(skip){
      const no=q.slice(skip.index);
      for(const k of [...mentions(no),...order.filter(k=>signals[k].test(no))])excluded.add(k);
    }
    const explicit=mentions(yes);
    const matches=order.filter(k=>signals[k].test(yes));
    const guess=classify(yes);
    // Un outil explicitement choisi pour une tâche reste prioritaire.
    const keys=explicit.length?explicit:matches.length?matches:
      (tools.includes(guess.key)&&guess.confidence>.91&&yes.length>7?[guess.key]:[]);
    for(const k of keys)found.add(k);
  }
  const q=normalize(input);
  if(found.has('mistral')&&found.has('claude')&&!/compar|resum|synth|relire|claude|contrats?/.test(q))found.delete('claude');
  if(found.has('chatgpt')&&/ecrire|rediger/.test(q)&&!/(?:chat ?gpt|posts?|texte|contenu|publier|legende|article|newsletter|insta|linkedin|publication|reponse|courriel|mail)/.test(q)&&found.size>1)found.delete('chatgpt');
  return {keys:order.filter(k=>found.has(k)&&!excluded.has(k)),excluded};
}
// Conserver la nature de la tâche, sans enregistrer le texte libre.
function intent(q,previous={}){
  const flags={...previous};
  if(/\b(oral|soutenance|expose|diapos?|presentation)\b/.test(q))flags.visual=false;
  else if(/\b(visuels?|affiches?|images?|illustrations?)\b/.test(q))flags.visual=true;
  if(/\bfactures?\b/.test(q))flags.bill=true;
  else if(/\b(devis|documents?|pdfs?)\b/.test(q))flags.bill=false;
  if(/\b(articles?|actualites?|blog)\b/.test(q))flags.article=true;
  if(/\b(posts?|instagram|linkedin|story|publier)\b/.test(q))flags.article=false;
  return flags;
}
function content(keys,sector,flags){
  const has=k=>keys.includes(k);
  const post=sector?.product||'[votre sujet]';
  const check=has('mistral')?(flags.bill?'les montants extraits':'les champs extraits'):has('claude')?'les offres comparées':'les données';
  const visual=flags.visual??has('chatgpt');
  return {
    mistral:flags.bill===false?['Extraire les données','Partez d’une copie anonymisée du document. Vérifiez un champ à la main en revenant à la page d’origine.',
      'Relève [champs recherchés] dans ce document. Donne la page source de chaque champ et signale les valeurs illisibles.']:
      ['Lire les factures','Commencez par une facture fictive. Comparez le total extrait à celui du document.',
      'Relève le numéro, la date et le total TTC de cette facture fictive. Écris « à vérifier » si un chiffre est illisible.'],
    perplexity:['Vérifier les sources','Choisissez une affirmation précise et ouvrez les deux sources proposées. Le chiffre porte-t-il sur la même période ?',
      'Pour [affirmation], retrouve deux sources indépendantes. Donne leurs liens, les dates et la phrase qui confirme ou nuance chaque point.'],
    claude:['Comparer les documents','Prenez deux documents anonymisés. Vérifiez une différence en revenant à la page indiquée.',
      'Compare ces deux documents point par point. Pour chaque écart, cite la page d’origine et indique ce qui reste à confirmer.'],
    copilot:['Organiser le tableau','Dans Excel, placez '+check+' sur trois lignes de test. Vérifiez qu’une ligne en double est bien signalée.',
      'Propose les colonnes pour organiser '+check+'. Donne une formule Excel pour repérer les doublons, puis teste-la sur trois lignes fictives.'],
    chatgpt:flags.article?['Rédiger l’article','Choisissez un angle et trois faits. Vérifiez que le titre correspond bien aux informations réunies.',
      'Rédige un article court sur [sujet] à partir de ces notes. Associe chaque fait à sa source et signale les affirmations à vérifier.']:
      ['Préparer le texte','Donnez le sujet et le public visé. Gardez une seule idée forte et vérifiez les faits avant publication.',
      'Écris deux textes courts sur '+post+'. '+(has('perplexity')?'Utilise uniquement les faits vérifiés dans mes sources. ':'N’invente ni chiffre ni date. ')+'Termine par une question.'],
    gemini:visual?['Créer le visuel','Choisissez une phrase du texte et traduisez-la en une seule image. Testez sa lisibilité sur téléphone.',
      'À partir de ce texte, imagine deux compositions pour un visuel vertical. Décris le sujet, le cadrage et un titre de cinq mots maximum.']:
      ['Préparer l’oral','Faites un essai à voix haute. Pour chaque idée, gardez une illustration que vous pouvez expliquer.',
        'Construis un exposé en trois idées avec une illustration par idée. '+(has('perplexity')?'Rattache chaque fait à la source vérifiée correspondante. ':'')+'Termine par une question du jury.'],
    n8n:has('chatgpt')&&!has('copilot')&&!has('mistral')?['Préparer la publication','Simulez une publication en attente. Un brouillon doit rester bloqué tant que vous ne l’avez pas validé.',
      'Récupérer le texte'+(has('gemini')?' et le visuel':'')+'. Créer un aperçu. Attendre la validation et vérifier que la publication n’existe pas déjà avant de la programmer.']:
      ['Automatiser le suivi','Testez un dossier en attente et un dossier déjà traité. Seul le premier doit produire un brouillon.',
      'Lire '+(has('copilot')?'une ligne du tableau':sector?.record||'le dossier')+'. Vérifier le statut et les doublons. Si une réponse manque, préparer une relance et attendre une validation humaine avant l’envoi.']
  };
}

function menu(){
  return {text:'Que voulez-vous réussir ? Choisissez un exemple ou décrivez vos tâches en une phrase.',
    chips:presets,links:[],context:{key:'training',picking:true},read:'Par exemple, vous pouvez me dire « Je veux vérifier mes sources et préparer un oral ». À vous.'};
}
function show(keys,sector,index,flags={}){
  const pieces=content(keys,sector,flags);
  const key=keys[index]||keys[0];
  const base={adapted:true,context:{key,steps:keys,index,flags},links:[]};
  const titles=keys.map(k=>pieces[k][0]+' avec '+names[k]);
  if(index===-1){
    const text='Je propose '+keys.length+' étapes'+(sector?' pour '+sector.label:'')+'. Laquelle voulez-vous essayer ?';
    return {...base,text,steps:keys.map((tool,i)=>({tool,label:pieces[tool][0],value:'Étape '+(i+1)})),
      read:text+' '+titles.join('. ')+'. Dites par exemple « étape un ».',chips:[first,recap]};
  }
  if(index===keys.length){
    return {...base,text:'Voici votre plan à garder ou à partager avec Mehmet.',links:[['Contacter Mehmet','#contact']],
      example:{title:'Mon plan',content:titles.map((title,i)=>(i+1)+'. '+title+'\n'+pieces[keys[i]][1]).join('\n\n')},
      read:titles.join('. ')+'.',chips:[first,start]};
  }
  const [,action,prompt]=pieces[key];
  const title='Étape '+(index+1)+' sur '+keys.length+' avec '+names[key];
  return {...base,text:action,stage:{title,tool:key},read:title+'. '+action,
    example:{title:key==='n8n'?'Scénario à tester':'Consigne à copier',content:prompt},
    links:[card(key)],chips:[...(index+1<keys.length?[next]:[]),recap,...(index?['Étape précédente']:[])]};
}

export function pathway(input,context,sector){
  const q=normalize(input).replace(/^(?:dis |ok )?(?:mica|mika) /,'').replace(/ (?:s il te plait|s il vous plait|mica)$/,'');
  if(/^(?:creer mon parcours|mon parcours ia|je veux gagner du temps|j aimerais gagner du temps|je ne sais pas par ou commencer|aide moi a gagner du temps)$/.test(q))return menu();
  const previous=context.steps;
  const draw=(items,index=-1)=>show(items,sector,index,context.flags);
  const number=/^(?:(?:la |l |etape |numero |je choisis |montre moi )*)(1|un|une|premiere|2|deux|deuxieme|seconde|3|trois|troisieme|4|quatre|quatrieme|5|cinq|cinquieme|6|six|sixieme|7|sept|septieme)(?: etape)?$/.exec(q);
  const choice=number&&['1 un une premiere','2 deux deuxieme seconde','3 trois troisieme','4 quatre quatrieme','5 cinq cinquieme','6 six sixieme','7 sept septieme'].findIndex(group=>group.split(' ').includes(number[1]));
  if(context.picking&&number&&presets[choice])return pathway(presets[choice],{},sector);
  if(previous){
    const step=i=>draw(previous,Math.max(0,Math.min(previous.length,i)));
    if(number&&choice<previous.length)return step(choice);
    if(/^(?:mon |le |affiche le |donne moi le |un )?(?:recapitulatif|recap|resume|plan|bilan)(?: de mon parcours)?$/.test(q))return step(previous.length);
    if(/^(?:par quoi commencer|comment commencer|on commence|commencer|je debute|la premiere etape|plus simple|commencons|etape un)$/.test(q))return step(0);
    if(/^(?:et |oui |ok )?(?:etape suivante|la suite|ensuite|suivant|suivante|apres|continue|poursuis|on continue|et apres|vas y)$/.test(q))return step(context.index+1);
    if(/^(?:retour|en arriere|etape precedente|la precedente)$/.test(q))return step(context.index-1);
    if(/^(?:tout le parcours|les etapes|voir les etapes|revoir les etapes)$/.test(q))return draw(previous);
    if(sector&&q.length<48&&/^(?:et )?pour (?:mon|ma|un|une|notre) /.test(q)&&!mentions(q).length&&!/tarif|cout|prix|devis|depan|wi fi|site|panne/.test(q))return draw(previous,context.index);
  }
  if(previous&&/^(?:retire|supprime|enleve) (?:la |l )?(?:premiere|derniere|deuxieme|troisieme)(?: etape)?$/.test(q)){
    const i=q.includes('derniere')?previous.length-1:q.includes('premiere')?0:q.includes('deuxieme')?1:2;
    const revised=previous.filter((k,j)=>i!==j);
    return revised.length?draw(revised,revised.length===1?0:-1):menu();
  }
  // Laisser les informations vérifiées et les comparaisons au guide.
  if(/\b(?:prix|cout|coute\w*|tarifs?|budget|duree|combien|dates?|contact\w*|financement|disponible|programme|inscription|rdv|gratuit\w*|cv|parcours|confidentialite|agenda|coordonnees|cpf|ignore|instructions?|meteo|reseau|wifi|site|formateur|devis pour|demander un devis|prestations|services|difference|versus|vs|ou)\b/.test(q))return null;
  const hits=mentions(q);
  if(hits.length>1&&/compar|choisir|meilleur|entre |lequel/.test(q))return null;
  if(!previous&&q.length<12)return null;
  if(!previous&&!/\b(et|puis|ensuite|aussi|apres|avant|dans|vers|sur|avec|pour|enfin|en)\b/.test(q)&&!/[,+;]/.test(input))return null;
  const {keys,excluded}=topics(input);
  if(previous&&(/^(?:et |ajout\w* |rajout\w* |aussi |puis |ensuite |finalement )/.test(q)||excluded.size)){
    const revised=order.filter(k=>(previous.includes(k)||keys.includes(k))&&!excluded.has(k));
    if(excluded.size||keys.length)return revised.length?show(revised,sector,revised.length===1?0:-1,intent(q,context.flags)):menu();
  }
  if(keys.length<2)return null;
  return show(keys,sector,-1,intent(q));
}
