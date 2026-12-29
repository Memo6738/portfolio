import {exceptions} from './mica-rebond.js?v=ecoute-2';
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
  const tasks={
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
  if(flags.cv){
    tasks.chatgpt=['Structurer le CV','Partez de vos missions réelles, sans coordonnées personnelles. Vérifiez chaque compétence indiquée.',
      'À partir de [mes missions], propose trois lignes pour un CV destiné à [poste]. Commence par un verbe d’action. N’ajoute ni diplôme ni résultat chiffré.'];
  }else if(flags.mail){
    tasks.chatgpt=['Rédiger le message','Remplacez les noms par des exemples fictifs. Relisez le ton, les dates et les engagements avant tout envoi.',
      'À partir de [mes notes], prépare un e-mail de 90 mots pour [destinataire]. Propose un objet et une prochaine action. Laisse les informations manquantes entre crochets.'];
  }
  if(flags.meeting){
    tasks.copilot=['Clarifier les décisions','Reprenez les notes de réunion. Confirmez chaque responsable et chaque échéance avec les personnes concernées.',
      'À partir de ces notes fictives, crée un tableau des décisions, des responsables et des dates. Note « à confirmer » pour les éléments absents.'];
  }else if(flags.offers){
    tasks.copilot=['Comparer à périmètre égal','Reportez les prestations communes dans Excel. Distinguez une option non chiffrée d’un montant nul.',
      'Organise les montants HT par prestation et par fournisseur. Sépare les options. Calcule le total des lignes comparables et liste les éléments à clarifier.'];
  }else if(flags.follow){
    tasks.copilot=['Préparer le suivi','Créez deux lignes fictives, une demande en attente et une demande traitée. Vérifiez le statut de chacune.',
      'Prépare un tableau de suivi avec un identifiant unique, une date, un statut et une date de relance. Donne deux exemples fictifs aux statuts différents.'];
  }
  if(flags.offers){
    tasks.claude=['Comparer deux devis','Utilisez deux devis anonymisés. Contrôlez les montants, les délais et les prestations exclues sur les documents originaux.',
      'Compare ces devis dans un tableau. Sépare les prix HT et TTC, les délais, les options et les exclusions. Cite la page de chaque montant et signale les informations manquantes.'];
  }else if(flags.summary){
    tasks.claude=['Résumer le document','Retirez les noms et coordonnées. Vérifiez chaque point du résumé en retrouvant le passage correspondant.',
      'Résume ce document en cinq points. Pour chacun, indique le passage qui le justifie. Sépare les faits établis des questions encore ouvertes.'];
  }
  // Le brief ne contient que des catégories reconnues. Le texte dicté reste hors de la fiche.
  if(flags.brief){
    const f=flags.brief;
    const items=f.item||'demandes';
    const batch=f.count?f.count+' '+items:'les '+items;
    const support=f.grid||'un tableau';
    const audience=f.audience?' pour '+f.audience:'';
    const channel=!f.channel?'':f.channel==='par e-mail'?' par e-mail':' sur '+f.channel;
    const cadence=f.delay?'après '+f.delay:f.instant?'à réception':f.frequency?'chaque '+f.frequency:'lors du test';
    if(f.item&&f.item!=='factures'){
      tasks.mistral=['Extraire les champs','Choisissez un exemple anonymisé et relevez à la main les valeurs de référence.',
        `À partir de ce document fictif, relève les champs utiles au suivi des ${items}. Pour chaque valeur, cite la page et signale les données illisibles.`];
    }
    if(!flags.meeting&&!flags.offers){
      tasks.copilot=['Organiser le suivi',`Testez le suivi des ${items} dans ${support} sur trois exemples fictifs, dont un doublon.`,
        `Prépare dans ${support} les colonnes pour suivre ${batch}. Prévois un identifiant, une date et un statut.${f.check?' Ajoute un contrôle en cas de '+(f.checks||[f.check]).join(' ou de ')+'.':' Propose une règle pour isoler les doublons.'}`];
    }
    if(!flags.summary&&!flags.offers&&!f.compare){
      tasks.claude=['Classer les informations','Comparez trois exemples anonymisés et vérifiez que les cas ambigus restent à traiter.',
        `Classe les exemples de ${items} par motif et priorité. Justifie chaque classement par un extrait et isole les cas où le contexte est insuffisant.`];
    }
    if(f.social){
      tasks.chatgpt=['Écrire la publication',`Comparez deux accroches${audience}. Lisez-les sur téléphone et vérifiez les informations annoncées.`,
        `À partir de [faits vérifiés], prépare deux variantes${audience}${channel}. Donne une accroche et une action concrète. N’ajoute ni prix ni date.`];
      if(!f.oral)tasks.gemini[2]=`À partir du texte validé, imagine deux compositions${channel}${audience}. Décris le cadrage et propose un titre lisible sur téléphone.`;
    }else if(!flags.cv){
      tasks.chatgpt=['Rédiger un brouillon','Utilisez des données fictives. Vérifiez le destinataire, les faits et la prochaine action avant validation.',
        `Rédige un brouillon${audience}${channel} à partir de [notes]${f.item?' sur les '+f.item:''}. Indique la prochaine action. Marque les informations manquantes sans les inventer.`];
    }
    const publishing=f.social&&(!f.multi||f.distribute||f.branch==='social'&&!f.follow);
    const target=publishing?'la publication':f.follow?'la relance':f.item==='réservations'?'la confirmation':'la notification';
    const stop=f.check?'Bloquer en cas de '+(f.checks||[f.check]).join(' ou de ')+'.':'Vérifier le statut et les doublons.';
    const verify=f.draft?'Garder le brouillon sans envoi.':f.review?'Attendre une validation humaine.':'Simuler sans envoi réel.';
    const via=publishing||!f.multi?channel:'';
    const record=publishing?'le contenu validé':f.item==='factures'?'une facture':f.item==='réservations'?'une réservation':'une demande';
    const from=f.grid&&!publishing?' dans '+f.grid:'';
    tasks.n8n=[publishing?'Programmer la diffusion':f.follow?'Préparer la relance':'Tester le déclenchement',
      'Simulez un cas valide et un cas bloqué. Assurez-vous qu’une nouvelle tentative ne crée aucun doublon.',
      `Reprendre ${record}${from} ${cadence}. ${stop} Préparer ${target}${via}. ${verify}`];
    if(f.multi&&f.distribute&&f.follow){
      tasks.n8n[0]='Séparer les deux circuits';
      tasks.n8n[2]=`Tester la relance ${cadence}. ${stop} Créer un second flux pour la publication${channel}. ${verify}`;
    }
    if(f.capacity){
      tasks.copilot=['Contrôler les places','Testez la dernière place, puis une demande supplémentaire. Vérifiez le total après une annulation.',
        `Crée un tableau de réservations limité à ${f.capacity} places. Repère les doublons et calcule le nombre de places disponibles sans compter les annulations.`];
      if(!publishing){
        const excess=({'Liste d’attente':'Placer la demande en liste d’attente.',
          'Clôture des inscriptions':'Fermer les inscriptions.','Alerte à l’équipe':'Alerter l’équipe.'})[f.overflow]||'Bloquer la confirmation.';
        tasks.n8n[2]=`Vérifier la capacité ${cadence}. À ${f.capacity} places occupées, suspendre la confirmation. ${excess} ${f.check?'Bloquer aussi '+exceptions(f)+'. ':''}${verify}`;
      }
    }
    if(f.private)for(const k of keys)tasks[k][2]='Sur des données fictives uniquement. '+tasks[k][2];
  }
  // Le niveau influe sur le geste à faire, y compris dans le PDF et les réponses de Mica.
  if(flags.level==='start'||flags.level==='challenge'){
    const exercises={
      chatgpt:['Commencez par trois phrases fictives. Relisez le résultat à voix haute.','Testez deux formulations. Écartez tout ajout sans source, puis justifiez le ton retenu.'],
      gemini:visual?['Créez un seul visuel. Vérifiez sur téléphone que le titre reste lisible.','Comparez deux cadrages sur téléphone. Gardez celui dont le message se comprend sans légende.']:
        ['Répétez la première minute à voix haute avec une seule diapositive.','Chronométrez une répétition, puis défendez votre point principal face à une objection.'],
      claude:['Masquez les noms et contrôlez un élément à la fois sur le document original.','Testez un document avec une exception en annexe. Vérifiez que la réponse en tient compte.'],
      mistral:['Sur une seule page fictive, comparez le premier champ extrait avec l’original.','Testez deux mises en page et un scan peu lisible. Isolez les erreurs avant tout import.'],
      copilot:['Saisissez deux lignes fictives dans Excel. Vérifiez le résultat à la main.','Testez trois cas dans Excel, dont une cellule vide et un doublon. Contrôlez chaque résultat.'],
      perplexity:['Choisissez un fait. Ouvrez le premier lien pour vérifier la date et le contexte.','Confrontez deux sources qui se contredisent. Vérifiez les dates et les méthodes de calcul.'],
      n8n:['Simulez une seule entrée fictive. Arrêtez le test avant tout envoi ou publication.','Rejouez deux fois la même entrée. Vérifiez que la validation reste obligatoire et qu’il n’y a aucun doublon.']
    };
    for(const k of keys)tasks[k][1]=exercises[k][Number(flags.level==='challenge')].replace('Excel',flags.brief?.grid||'Excel');
  }
  return tasks;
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
    if(context.flags?.guided&&/^(?:un )?(?:exemple concret|exemple|consigne|scenario)$/.test(q))return step(context.index);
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

// Même catalogue que le dialogue de Mica. Le radar ne conserve que les étapes
// reconnues, jamais le texte saisi. Les demandes commerciales restent séparées.
export function radarPlan(input) {
  const clean=normalize(input.slice(0,200));
  const cv=/\b(?:mon cv|un cv|ma candidature)\b/.test(clean);
  const comparison=/\b(?:compar\w*|analys\w*|choisir|deux|plusieurs|2|3)\b/.test(clean);
  if(!comparison&&/\b(?:un devis|devis pour|vos prix|vos tarifs|combien ca coute)\b/.test(clean)){
    return {target:'contact',label:'Demander un devis à Mehmet'};
  }
  const webAsset=/\b(?:visuels?|illustrations?|affiches?|images?|textes?|articles?) pour\b/.test(clean);
  const help=[
    [/\b(curriculum|recrut\w*|alternance|parcours professionnel)\b/,'apropos','Voir le parcours et le CV'],
    [/\b(contact\w*|tarifs?|budget|rendez vous|prix de la formation)\b/,'contact','Contacter Mehmet'],
    [/\b(agents? ia|chatbots?)\b/,'s2','Découvrir les automatisations'],
    [/\b(sauvegard\w*|ordinateur en panne|wi fi|wifi|connexion|reseau(?! social)|panne|serveurs?|depann\w*|cameras?|imprimante)\b/,'s3','Voir le dépannage et le réseau'],
    [/\b(portfolio|site (?:web|internet|vitrine)|creer un site|refaire mon site|referenc\w*|logo|identite visuelle)\b/,'s4','Découvrir le service web'],
    [/\b(prestataire|partenaire|mise en relation)\b/,'s5','Trouver un professionnel']
  ].find(([re,id])=>!(id==='s4'&&webAsset)&&re.test(clean));
  if(help)return {target:help[1],label:help[2]};
  if(!clean)return null;
  if(/\bcv\b/.test(clean)&&!cv)return {target:'apropos',label:'Voir le parcours et le CV'};
  const {keys,excluded}=topics(clean);
  const flags=intent(clean);
  const add=k=>{if(!excluded.has(k)&&!keys.includes(k))keys.push(k);};
  const wants=re=>re.test(clean)&&!/\b(sans|sauf|eviter|pas de|pas d|ne veux pas|non)\b/.test(clean);
  if(cv){add('chatgpt');flags.cv=true;}
  if(wants(/\b(etude de marche|concurrents?|benchmark)\b/))add('perplexity');
  if(wants(/\b(oral|soutenance|expose)\b/)){add('perplexity');add('gemini');}
  if(wants(/\b(insta|instagram|linkedin|reseaux sociaux|reseau social|posts?|publications?)\b/)){
    add('chatgpt');add('gemini');flags.visual=true;
    if(/planifi|programm/.test(clean))add('n8n');
  }
  if(wants(/\b(relanc\w*|suivi (?:de |des |de mes )?clients?)\b/)){
    add('copilot');add('n8n');
  }
  if(wants(/\b(factures?|notes de frais)\b/)){
    add('mistral');add('copilot');flags.bill=true;
  }
  if(wants(/\bdevis\b/)&&comparison){
    add('claude');add('copilot');flags.bill=false;
  }
  if(wants(/\b(compte rendu|reunion|planning|tableaux?)\b/))add('copilot');
  if(wants(/\b(courriels?|(?:e ?)?mails?|lettre|redaction)\b/))add('chatgpt');
  if(!keys.length&&/\b(formations?|former|debuter|apprendre|ateliers?)\b/.test(clean)){
    return {target:'s1',label:'Découvrir les formations IA'};
  }
  if(!keys.length)return null;
  const route=order.filter(k=>keys.includes(k)&&!excluded.has(k));
  if(route.length>3)return {many:true};
  if(!route.length)return null;
  flags.guided=true;
  flags.mail=/\b(courriels?|(?:e ?)?mails?|lettre)\b/.test(clean);
  flags.meeting=/\b(reunion|compte rendu)\b/.test(clean);
  flags.follow=route.includes('n8n')&&route.includes('copilot')&&!route.includes('mistral');
  flags.offers=/\bdevis\b/.test(clean);
  flags.summary=/\b(resum\w*|synthese|synthetis\w*|compte rendu|reunion)\b/.test(clean);
  return projectPlan(route,flags);
}

// Les choix du dialogue n'acceptent que des outils connus et des critères prédéfinis.
export function projectPlan(route,flags){
  const tasks=content(route,null,flags);
  const steps=route.map(tool=>{
    const [title,action,prompt]=tasks[tool];
    const lab=tool==='chatgpt'?'prompt':tool==='gemini'&&flags.visual?'marketing':tool==='n8n'?'workflow':'quiz';
    return {tool,name:names[tool],title,action,prompt,lab};
  });
  return {steps,flags};
}
