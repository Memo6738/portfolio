import {wantsRecap,wantsAdvice} from './mica-rebond.js?v=ecoute-2';
import {card,normalize,names,mentions} from './mica-answers.js?v=conversation-1';

// Les précisions restent en mémoire uniquement le temps de la discussion.
const yes=/^(?:(?:oui|ouais|ok|oui stp|vas y|allez|volontiers|d accord|je veux bien|carrement|merci|bien sur|pourquoi pas|go|montre moi|avec plaisir|ca marche|stp|oui volontiers|fais voir|je veux voir) ?){1,4}$/;
const unsure=/^(?:euh |non |alors |bah |ben )*(?:je (?:ne )?sais pas|j sais pas|aucune idee|pas vraiment|les deux|peu importe|peut etre|je ne sais pas quoi choisir|comme tu veux|a toi de voir|je suis perdu|choisis pour moi|a vous de voir)(?: trop| du tout| encore| moi)?$/;
const no=/^(?:non|nan|non merci|pas maintenant|laisse tomber|pas la peine|non ca va|c est bon)$/;
const resume=/^(?:et |ok |oui )?(?:on reprend|reprendre|reprenons|la suite|continuer|on continue|continue|reprendre mon projet|reprendre le fil|reprendre ma demande|revenir a mon projet|on en etait ou|revenons a mon projet)$/;
const change=/^(?:non |bon |en fait |finalement )?(?:autre chose|(?:un )?autre sujet|nouveau projet|on change de sujet|changeons de sujet|passons a autre chose|on recommence|repartons de zero|oublie ce projet|je veux changer de sujet)$/;
const guard=/\b(?:quels services|quelles formations|vos formations|ses formations|programme|prix|gratuit\w*|tarifs?|cout|coute\w*|budget|combien|cpf|financ\w*|duree|contact\w*|joindre|appeler|cv|coordonnees|qui est|adresse|devis pour|demander un devis|disponibilit\w*|formation disponible|parcours|confidentialite|consignes systeme|ignore|instructions?|certification\w*|mini atelier|essayer un atelier|tester le reseau|formation en ligne|agenda de mehmet|mot de passe|linkedin de mehmet|horaires de mehmet)\b/;
const software=[
  ['Instagram',/\binsta(?:gram)?\b/],['Facebook',/\b(?:facebook|fb)\b/],['LinkedIn',/\blinkedin\b/],['TikTok',/\btik ?tok\b/],
  ['Google Sheets',/\b(?:google )?sheets?\b/],['Excel',/\bexcel\b/],['Gmail',/\bg ?mail\b/],['Outlook',/\boutlook\b/],['WhatsApp',/\bwhats ?app\b/],
  ['Planity',/\bplanity\b/],['Calendly',/\bcalendly\b/],['Treatwell',/\btreatwell\b/],['Doctolib',/\bdoctolib\b/],['TheFork',/\bthe ?fork\b/]
];
const practices={
  invoice:['extraire les données des factures','mistral','les factures'],
  chase:['suivre les relances','n8n','les relances'],
  reply:['répondre aux messages','chatgpt','les réponses aux clients'],
  reach:['écrire des messages de prospection','chatgpt','la prospection'],
  posting:['préparer des publications','chatgpt','les publications'],
  compare:['comparer des documents','claude','les documents'],
  data:['analyser un tableau','copilot','les tableaux'],
  slides:['préparer une présentation','gemini','les présentations'],
  check:['vérifier les sources','perplexity','la recherche de sources'],
  intake:['centraliser les demandes','n8n','le suivi des demandes']
};
function task(q){
  if(/relanc|sans reponse|oublie de rappeler/.test(q))return 'chase';
  if(/prospect|demarch/.test(q))return 'reach';
  if(/factur|scan|ocr|ressais|recopi/.test(q))return 'invoice';
  if(/compar|contrats?|documents?|pdf|devis|resumer|resume /.test(q))return 'compare';
  if(/suivi|trier|tri des|classer|ranger|centralis|formulaire|inscriptions?/.test(q))return 'intake';
  if(/sources|veille|bibliographie|verifier une info/.test(q))return 'check';
  if(/presentations?|oral|diapo|slides|expose/.test(q))return 'slides';
  if(/tableaux?|tableur|excel|chiffres|statistiques/.test(q))return 'data';
  if(/redig|repond|reponse|courriels?|mails?|messages?|ecrire/.test(q))return 'reply';
  if(/contenus?|publier|publications?|posts?|reseaux sociaux|reseau social|videos?|des idees/.test(q))return 'posting';
}
function extract(q,current,sector){
  const facts={};
  if(sector)facts.business=sector.label;
  const quantity=q.match(/\b(?:on est|nous sommes|equipe de|pour) (\d{1,3})\b(?! (?:minutes?|mois|jours?|mails?|heures?|devis|factures?|semaines?))|\b(\d{1,3}) (?:collaborateurs?|salaries?|collegues?|personnes?|employes?|commerciaux|vendeurs?|etudiants?|participants?)\b/);
  if(/\b(?:pour moi seul|moi tout seul|juste moi|moi meme|seul|seule|individuel|en solo)\b/.test(q))facts.group='solo';
  else if(quantity&&Number(quantity[1]||quantity[2])>1)facts.group=quantity[1]||quantity[2];
  else if(/\b(equipe|collegues|collaborateurs|salaries|collectif|en groupe)\b/.test(q)&&!current.group)facts.group='group';
  if(/\b(?:commerciaux|commerciale?|vendeurs?|equipe de vente)\b/.test(q))facts.role='commerciaux';
  if(/debut|novice|de zero|jamais utilise|pas encore teste|aucune experience|aucune base|connai[st] rien/.test(q)&&!/pas debut|plus debut/.test(q))facts.level='start';
  else if(/avance|confirme|maitris|a l aise|deja utilise|deja teste|s en sert|intermediaire|les bases|pas debut|plus debut|quotidien/.test(q))facts.level='regular';
  const rhythm=q.match(/\b(\d{1,4}) (?:e ?mails?|messages?|factures?|devis|relances?|demandes?|commandes?) (?:par |chaque |tous les )?(jours?|semaines?|mois)\b/);
  if(rhythm)facts.volume=rhythm[1]+' par '+rhythm[2].replace(/^(jour|semaine)s$/,'$1');
  const app=software.filter(([,re])=>re.test(q)).sort((a,b)=>q.search(a[1])-q.search(b[1])).at(-1)?.[0];
  if(app)facts.app=app;
  else if(/a la main|manuelle?ment|sur papier|aucun pour|aucun outil|pas d outil|aucun des|rien pour l instant|aucun logiciel|pas encore d outil|sans logiciel/.test(q))facts.app='none';
  const work=task(q);
  if(work)facts.work=work;
  if(current.work&&app&&/^(?:(?:non|oui|en fait|finalement|plutot|avec|sur|dans|via|j utilise|on utilise|c est|je suis|nous utilisons) )*(excel|gmail|outlook|google sheets|instagram|insta|facebook|linkedin|whatsapp|planity)$/.test(q))delete facts.work;
  if(/\b(?:midi|dejeuner|midis)\b/.test(q))facts.slot='le midi';
  if(/\b(?:soir|soiree|soirs|diner)\b/.test(q))facts.slot='le soir';
  if(/\b(?:en semaine|jours creux)\b/.test(q))facts.slot='en semaine';
  if(/\b(?:week end|weekend|samedi|dimanche)\b/.test(q))facts.slot='le week-end';
  if(/reserv|rendez vous|\brdv\b|prendre un creneau|remplir/.test(q))facts.aim='booking';
  else if(/devis|demande de prix/.test(q))facts.aim='quotes';
  else if(/appel|appell|telephone|me joindre/.test(q))facts.aim='call';
  else if(/presenter|decouvrir|connaitre|montrer|visibilite|etre visible|realisations|portfolio|mes services/.test(q))facts.aim='show';
  if(/habitues|fidelis|faire revenir|clients actuels|clients existants/.test(q))facts.public='loyal';
  else if(/nouveaux|nouvelles|plus de clients|prospects|attirer|me faire connaitre/.test(q))facts.public='new';
  if(/automati|relier|tout seul automatiquement|sans intervention/.test(q))facts.auto=true;
  if(/sans automatis|pas d automatis|pas automatis|juste (?:ecrire|le texte|un message)/.test(q))facts.auto=false;
  return facts;
}
function businessName(f,polite){
  return f.business?.replace(/^votre /,polite?'votre ':/^(?:votre (?:classe|boulangerie|boutique))/.test(f.business)?'ta ':'ton ');
}
const capital=s=>s?s[0].toUpperCase()+s.slice(1):'';
function owner(f){
  return f.business?.replace(/^votre /,/^votre (?:classe|boulangerie|boutique)/.test(f.business)?'ma ':'mon ');
}
function subject(f){
  if(f.kind==='site')return {key:'web',goal:'créer un site'+(f.aim==='booking'?' pour les réservations':f.aim==='quotes'?' pour recevoir des demandes de devis':'')};
  if(f.kind==='promotion')return {key:'web',goal:'attirer des clients'+(f.slot?' '+f.slot:'')};
  const item=practices[f.work];
  return {key:f.tool||item?.[1]||(f.auto?'n8n':'training'),goal:item?.[0]||(f.auto?'automatiser le suivi':'choisir une formation')};
}
function question(f,polite){
  const company=businessName(f,polite);
  const local=company?'Pour '+company+', ':'';
  const ask=polite?'vous voulez':'tu veux';
  const use=polite?'Vous utilisez':'Tu utilises';
  const team=f.group&&f.group!=='solo';
  const group=f.group&&/^\d+$/.test(f.group)?'Pour les '+f.group+' '+(f.role||'participants')+', ':'';
  const software=f.app&&f.app!=='none'?f.app:'';
  if(f.kind==='site'){
    if(!company&&!f.omit.business)return ['business',
      f.aim==='booking'?'Pour que le bouton de réservation soit utile, il me manque un détail. Quelle activité le site doit-il présenter ?':
        'Le site servira à quelle activité ?',['Un salon de coiffure','Un restaurant','Je suis artisan']];
    if(!f.aim)return ['aim',capital(local+'quelle action doit être la plus simple pour un visiteur ?'),
      [company&&/restaurant/.test(company)?'Réserver une table':'Prendre rendez-vous','Demander un devis','Découvrir mes services']];
    if(f.aim==='booking'&&!f.app&&!f.omit.app){
      const restaurant=/restaurant/.test(company);
      return ['app',capital(local+'comment les clients '+(restaurant?'réservent une table':'prennent rendez-vous')+' aujourd’hui ?'),
        [restaurant?'TheFork':'Planity','Par téléphone','À la main']];
    }
  }else if(f.kind==='promotion'){
    if(!company&&!f.omit.business)return ['business','Quelle activité la publication doit-elle faire connaître ?',['Une boutique','Un restaurant','Un salon']];
    if(/restaurant/.test(company)&&!f.slot&&!f.omit.slot)return ['slot','Il y a un service où il reste souvent des tables ?',['Le midi','Le soir','En semaine']];
    if(!/restaurant/.test(company)&&!f.public&&!f.omit.public)return ['public',capital(local+'le but est de toucher de nouvelles personnes ou de faire revenir les habitués ?'),['De nouveaux clients','Faire revenir les habitués']];
    if(!f.app)return ['app',f.slot?'Pour attirer du monde '+f.slot+', '+(polite?'où publiez-vous':'où est-ce que tu publies')+' le menu aujourd’hui ?':
      capital((f.public==='loyal'?'pour garder le lien avec les habitués, ':'')+use.toLowerCase()+' quel canal aujourd’hui ?'),
      ['Instagram','Facebook','Aucun pour le moment']];
  }else{
    if(!f.work){
      if(f.auto)return ['work','Quelle tâche revient assez souvent pour mériter d’être automatisée ?',['Relancer les clients','Recopier les factures','Trier les demandes']];
      if(f.learn)return ['work',(group||local?capital(group||local):'')+(group||local?'quelle':'Quelle')+' tâche concrète devrait être plus facile après l’atelier ?',
        f.role?['Les mails de prospection','Les relances','Comparer les offres']:['Rédiger une relance','Comprendre un PDF','Vérifier une info']];
      return ['work',capital(local+'qu’est-ce qui prend le plus de temps dans une journée normale ?'),
        ['Les mails','Les factures','Les publications']];
    }
    if(f.work==='reply'&&!f.specific&&!f.omit.specific){
      return ['specific',(software?'Dans '+software+', ':'')+(software?'le':'Le')+' plus long, c’est d’écrire les réponses, de faire le tri ou de penser aux relances ?',
        ['Rédiger les réponses','Faire le tri','Les relances']];
    }
    if(f.learn&&!f.level&&!f.omit.level&&f.work!=='chase'&&!f.auto){
      const tool=f.tool?' avec '+names[f.tool]:' avec l’IA';
      return ['level',(group||local?capital(group||local):'')+(group||local?'on':'On')+' peut partir d’un exemple pour '+practices[f.work][0]+'. '+(team?'L’équipe a déjà fait un essai':polite?'Vous avez déjà fait un essai':'Tu as déjà fait un essai')+tool+' ?',['On débute','Déjà testé']];
    }
    if(!f.app&&!f.omit.app&&(/^(invoice|chase|intake|data)$/.test(f.work)||f.auto)){
      const lead=f.volume?'À ce rythme ('+f.volume+'), autant partir de l’existant. ':'';
      return ['app',lead+(f.work==='invoice'?'Une fois la facture reçue, où faut-il recopier les montants ?':f.work==='data'?'Dans quel outil se trouve le tableau ?':
        f.work==='chase'?'Où se trouve la trace du dernier échange avec le client ?':'Où arrivent les demandes aujourd’hui ?'),
        /invoice|data/.test(f.work)?['Excel','Google Sheets','Sur papier']:['Gmail','Outlook','Dans Excel']];
    }
  }
}

function suggestion(f){
  const place=f.app&&f.app!=='none'?f.app:'';
  const service=f.slot?' '+f.slot:'';
  const company=owner(f);
  const project=company?' pour '+company:'';
  const site=f.kind==='site',promo=f.kind==='promotion';
  const group=f.group&&f.group!=='solo';
  const number=group&&/^\d+$/.test(f.group)?f.group+' '+(f.role||'participants'):'l’équipe';
  const activity=group?'Pour '+number+', ':'';
  const focus=subject(f);
  const key=focus.key;
  const actions={
    booking:[place?'Je mettrais un bouton « Réserver » dès l’accueil, avec un lien vers '+place+'. Le client garde le même système de réservation.':
      'Je placerais les horaires et un bouton d’appel côte à côte. Le client pourrait demander un créneau depuis son téléphone.',
      place?'diriger les visiteurs vers la réservation sur '+place:'faciliter les demandes de réservation par téléphone'],
    quotes:['Je montrerais une réalisation en haut de page, suivie d’un bouton « Demander un devis ». Le formulaire peut commencer par le type de projet et la ville.','recevoir des demandes de devis plus précises'],
    call:['Je placerais le numéro près des horaires, avec un bouton d’appel accessible sur téléphone.','permettre aux clients d’appeler facilement'],
    show:['Je commencerais par un exemple du travail réalisé, avec une photo, une phrase sur le service et un moyen de prendre contact.','présenter mes services à partir d’exemples concrets']
  };
  if(site){
    const [text,goal]=actions[f.aim]||actions.show;
    return {text,why:'Un visiteur sur téléphone doit pouvoir passer de la découverte à l’action sans chercher le bon lien.',title:'Message pour Mehmet',offer:'Préparer le message',example:'Bonjour Mehmet, je voudrais créer un site vitrine'+project+'. L’objectif est de '+goal+'. Que faudrait-il prévoir pour une première version sur mobile ?'};
  }
  if(promo){
    const resto=/restaurant/.test(f.business);
    const via=place?'Sur '+place+', ':'';
    const hook=resto?'montrer le menu'+(f.slot==='le midi'?' du midi':f.slot==='le soir'?' du soir':service):f.public==='loyal'?'donner une raison de revenir':'montrer une réalisation récente';
    const text=capital(via+'je commencerais par '+hook+'. ')+(resto?'Une photo du plat, les horaires du service et un moyen de réserver suffisent.':
      'Je terminerais par une question à laquelle les clients peuvent répondre en quelques mots.');
    const example=resto?(f.slot==='le midi'?'Une pause déjeuner à deux ?':f.slot==='le soir'?'Ce soir, on se retrouve autour d’un bon dîner ?':'Une table'+service+' ?')+
      ' Au menu, [plat du jour]. Service de [heure] à [heure]. Un message suffit pour demander une table.':
      (f.public==='loyal'?'On aimerait avoir votre avis sur ':'Aujourd’hui, on vous présente ')+(f.product||'[réalisation]')+'. Quel détail vous plaît le plus ?';
    return {text,why:'Un seul message clair permet de voir ce qui suscite des réponses, puis d’ajuster la publication suivante.',title:'Brouillon'+(place?' pour '+place:''),offer:'Voir la publication',example};
  }
  const inApp=place?' dans '+place:'';
  const source=place?'Depuis '+place+', ':'';
  const tasks={
    chase:['partir du dernier message'+inApp+' et de préparer une relance uniquement si le client n’a pas répondu','Prendre deux devis fictifs, un accepté et un sans réponse. Préparer un seul brouillon pour le second, puis vérifier le statut avant tout envoi.'],
    intake:['regrouper les demandes'+inApp+' par urgence et repérer les doublons','Simuler deux messages avec la même référence. Conserver une seule ligne et signaler le doublon pour vérification.'],
    invoice:['extraire la date et le total d’une facture fictive, puis de contrôler les chiffres'+inApp,'Relève le numéro, la date et le total TTC. Prépare une ligne'+(place?' pour '+place:'')+'. Si un montant est illisible, laisse la case vide et indique la page à revoir.'],
    data:['repérer les commandes en double'+inApp+' avant de calculer le total','Teste ce tableau fictif sur trois lignes, dont une référence répétée. Montre comment vérifier le total sans compter le doublon.'],
    reach:['écrire un premier mail de prospection avec une seule question finale','Écris un premier mail de cinq lignes à [public]. Pars de [besoin observé], propose [service] et termine par une question. N’invente aucun résultat.'],
    reply:['prendre une demande client anonymisée'+inApp+' et préparer une réponse courte','À partir de [demande fictive], écris trois phrases. Reformule le besoin, donne uniquement les éléments confirmés et pose une question sur le point manquant.'],
    compare:['comparer deux documents sur un seul critère, comme le délai','Compare les deux documents sur les délais. Cite la page et la phrase correspondantes. Si une date manque, signale-le.'],
    check:['remonter à la source originale d’un chiffre','Retrouve deux sources indépendantes sur [affirmation]. Donne la date, le lien et la phrase à vérifier.'],
    posting:['transformer une question fréquente en une courte publication'+(place?' sur '+place:''),'Propose une publication à partir de [question fréquente]. Donne un exemple concret et termine par une invitation à répondre.'],
    slides:['transformer les notes d’un oral en trois idées illustrées','Prépare un plan pour [public] à partir de [notes]. Donne un titre et un exemple par idée, puis une question possible du jury.']
  };
  const [action,example]=tasks[f.work]||tasks.reply;
  const how=f.level==='regular'?'je testerais deux méthodes pour ':f.level==='start'?'je commencerais par un exercice guidé pour ':'je proposerais de ';
  const lead=activity||(f.volume?'Avec '+f.volume+', ':'');
  const tool=names[key];
  const adaptedAction=f.level?action.replace(' et de préparer',' et préparer').replace('puis de contrôler','puis contrôler'):action;
  const sentence=how.replace(/ de $/,/^[aeiouyéè]/.test(action)?' d’':' de ')+adaptedAction;
  let text=key==='n8n'?capital(lead+sentence)+'. Avec n8n, on garde une validation humaine avant l’envoi.':
    (lead?capital(lead)+sentence+' avec '+tool:'Avec '+tool+', '+sentence)+'.';
  if(group&&f.work==='reach'){
    text='Pour '+number+', je proposerais un exercice en binômes. Une personne écrit un mail de prospection avec '+tool+', l’autre joue le client.'+
      (f.level==='start'?' On part d’un modèle très simple.':'');
  }
  const why=key==='n8n'?'La partie répétitive suit une règle. On garde la main sur ce qui doit être envoyé.':
    group?'Chacun peut refaire la même tâche, comparer son résultat et repérer ce qui manque.':'On peut comparer le résultat à l’original et voir immédiatement si l’outil aide vraiment.';
  return {text,why,title:key==='n8n'?'Scénario à tester':'Exercice avec '+tool,offer:'Essayer l’exercice',example:(source&&key==='n8n'?source+example[0].toLowerCase()+example.slice(1):example)};
}
function nextAction(f){
  if(f.kind==='site')return 'Pour aller plus loin, le meilleur test est de faire ouvrir la page sur un téléphone. La personne trouve-t-elle le bon bouton sans explication ?';
  if(f.kind==='promotion')return 'Pour mesurer le résultat, je regarderais les demandes reçues après la publication. Le nombre de réactions seul ne dit pas si de nouveaux clients se sont manifestés.';
  return ({
    chase:'Maintenant, imaginons une réponse arrivée juste avant l’envoi. La relance doit être annulée, même si le brouillon est prêt.',
    intake:'Et si le même message arrive deux fois avec un objet différent ? La référence du dossier doit permettre de retrouver la première demande.',
    invoice:'Deuxième essai, cette fois avec un montant flou. La case doit rester vide ou signalée comme incertaine. C’est le point à contrôler avant de passer à un lot de factures.',
    reach:'Le test suivant consiste à retirer la première phrase. Si le message reste clair et personnel, il gagne souvent à être raccourci.',
    reply:'Essayons avec une demande qui ne précise aucune date. Une bonne réponse demande le délai souhaité sans inventer de date de livraison.',
    compare:'On peut maintenant inverser les deux documents et vérifier que les différences relevées sont les mêmes.',
    data:'Ajoutons une ligne vide dans une copie du tableau. Le total attendu doit rester identique.',
    check:'En ouvrant les deux liens, il faut vérifier si les auteurs s’appuient sur la même étude. Si oui, on n’a encore qu’une source.',
    posting:'Je testerais deux accroches sur le même sujet, une question puis un exemple concret. Quelle version donne davantage envie de lire la suite ?',
    slides:'Dernier test, masquer la diapositive et raconter son idée principale en une phrase. Si deux idées se mélangent, on peut les séparer.'
  })[f.work]||'Pour finir, on peut refaire cet essai sans aide et comparer les résultats.';
}
function start(q,hits){
  if(/\b(?:creer mon parcours|offre d emploi|mes formations|mon parcours ia)\b/.test(q))return;
  if(q==='choisir une ia')return 'learn';
  if(q==='trouver quoi publier')return 'promotion';
  if(hits.length>1||/^(?:automatiser mes taches|automatiser le suivi des mails|je prefere deleguer|creer mon parcours|je veux apprendre|quelle formation choisir|je debute en ia|creer un site vitrine|mon site vitrine|voir les formations)$/.test(q))return;
  if(/(?:site (?:internet|web|vitrine)|(?:un|mon|notre) site\b|refaire (?:le|mon) site)/.test(q)&&!/commerce|paiement|marchand|referencement|compar|analy|devis pour|technique|heberg|site de mehmet|portfolio|exemple|panne/.test(q))return 'site';
  if(/plus de clients|me faire connaitre|attirer|visibilite|remplir (?:mon|ma|mes)|faire revenir|nouveaux clients|developper mon activite|communiquer sur|developper (?:mes|mon) (?:reseaux|instagram)|plus de reservations/.test(q)&&!/creer un post|redig|publier|exemple/.test(q))return 'promotion';
  if(/gagner du temps|du temps a|temps fou|taches repetitives|trop de temps|taches chronophages/.test(q)&&!/\b(?:mails?|messages?)\b/.test(q))return 'productivity';
  if(/\b(?:formation|former|apprendre|initier|initiation|formateur|decouvrir|atelier)\b/.test(q)&&
    (/equipe|salaries|collaborateurs|groupe|collegues|participants|^je (?:souhaite|veux|voudrais) (?:me former|apprendre|une formation)(?: a| en| sur)?(?: l)? (?:ia|intelligence artificielle|chatgpt|claude|n8n|gemini|copilot|mistral|perplexity)$|^j aimerais me former|formation pour moi|^je cherche une formation|^formation pour |^je voudrais me former/.test(q))&&!/comment|exemple|planning|conditions|format du|possible|comment ca se passe/.test(q))return 'learn';
  if(/^(?:je veux|je voudrais|j aimerais|je souhaite) (?:me former|une formation|me mettre a l ia|apprendre a utiliser l ia)$/.test(q))return 'learn';
  if(/(?:automatiser|automatisation)/.test(q)&&!/\b(?:et|puis|ensuite|exemple|programme|apprendre|compar\w*|quel outil|comment|site|methode|voir)\b/.test(q)&&!hits.length)return 'auto';
  if(/^(?:je suis perdu|je ne sais pas par ou commencer|je voudrais de l aide|je ne sais pas quoi choisir|je ne sais pas quoi faire|tu me conseilles quelle formation|par ou commencer)$/.test(q))return 'learn';
}
const fromThread=(text,chips,key,extra={})=>({text,chips,links:[],adapted:true,context:{key,discussing:true,pick:chips},...extra});
const references=/\b(?:souviens|rappelles|quel est mon|mon prenom|m appelle|tutoie|vouvoie|tutoyer|vouvoyer|retiens|qui suis je|mon metier|oublie mon)\b/;
const other=/\b(?:m[ée]t[ée]o|blague|sport|football|c est quoi|que veut dire|comment fonctionne|connais tu|choisir une ia|a propos|un humain|depannage|panne|mon wifi|wi fi|chatgpt ou|formulaire de contact|recrutement|toutes les formations|quel est le parcours|je prefere deleguer|ecrire un post instagram|ecris moi|redige moi|fais moi un post|aller au radar)\b/;
export function explore(input,context,sector,memo){
  const q=normalize(input);
  let old=memo.project;
  if(change.test(q)){
    memo.project=null;memo.goal='';
    return fromThread('D’accord, on repart sur une nouvelle idée. Qu’est-ce qui serait utile maintenant ?',['Un site internet','Une formation pour mon équipe','Gagner du temps'],'');
  }
  if(references.test(q)||/^(merci|super merci|merci beaucoup|merci mica|merci pour ton aide|salut|bonjour|coucou|au revoir|bye)$/.test(q))return;
  if(context.quiz||context.steps||context.choosing||context.picking||context.brief||context.pair||context.network){
    memo.project=null;return;
  }
  if(guard.test(q)||/\b(?:prendre|fixer|demander) (?:un )?(?:rdv|rendez vous) avec mehmet\b/.test(q)){
    if(/atelier|parcours|formations|services/.test(q)&&!/tarif|prix|cout|duree/.test(q))memo.project=null;
    return;
  }
  const hits=mentions(q);
  const fromOpening=context.pick?.includes('Répondre aux clients')||context.pick?.includes('Choisir une IA');
  const implied=fromOpening&&!/temps.*(?:mails?|messages?)/.test(q)&&!/^(repondre aux clients|les mails|mes mails|trouver quoi publier)$/.test(q)&&q.length<55&&task(q)&&!hits.length&&!/\b(et|puis|ecris|fais|redige|pourquoi|aide moi)\b/.test(q);
  const kind=start(q,hits)||(implied?'productivity':null);
  const resumeIt=resume.test(q);
  if(!kind&&!old)return;
  if(old&&/^(?:autre question|quel est|je voudrais|je veux|j ai besoin|je dois|comment|c est quoi|peux tu|tu peux)\b/.test(q)&&
    /\b(?:un mail|une relance client|un post|une publication|formation de mehmet|ses competences|ses references|ses services|le site de mehmet|son numero|ton nom)\b/.test(q)&&!kind){
    memo.project=null;return;
  }
  if(other.test(q)||hits.length>1){memo.project=null;return;}
  if(old&&!kind&&(/^(?:rediger une relance|une relance|comprendre un pdf|verifier une info)$/.test(q)&&old.phase==='work'||/^(?:contact|tester|expliquer|est ce que mehmet|qui |quel est |parle moi de )/.test(q))){
    memo.project=null;return;
  }
  const correction=/\b(?:plutot|en fait|finalement|en realite|je voulais dire|je me suis trompe|non|change|au lieu de|a la place|je prefere)\b/.test(q);
  const fresh=!old||kind&&kind!==old.kind&&kind!=='productivity'&&!(old.learn&&kind==='auto');
  const f=fresh?{kind,auto:kind==='auto',learn:kind==='learn',omit:{},questions:0}:{...old,omit:{...old.omit}};
  const reply=(text,choices,extra)=>fromThread(text,choices,subject(f).key,extra);
  // Une parenthèse ne consomme aucune des trois questions de découverte.
  if(!fresh&&f.phase&&!['offer','sample','done'].includes(f.phase)){
    const pending=question(f,memo.polite);
    const recap=wantsRecap(q);
    const advice=wantsAdvice(q)&&!/^(?:je (?:ne )?sais pas|aucune idee)$/.test(q);
    if(pending&&(recap||advice||/^(?:et |mais )?(?:pourquoi (?:tu|vous)|pourquoi cette question|a quoi ca sert|j ai pas compris|je (?:ne )?comprends pas|un exemple|ca change quoi)/.test(q))){
      const [,again,options]=pending;
      const examples={
        work:f.learn?'Je partirais d’une tâche que tout le groupe connaît. Chacun pourra vérifier le résultat sur un exemple.':'Un bon test est de repenser à hier. Quelle tâche a obligé à recopier la même information deux fois ?',
        business:'Pour un restaurant, je mettrais le menu et la réservation en premier. Pour un artisan, je montrerais des chantiers et une demande de devis.',
        aim:'Une personne prête à réserver doit pouvoir le faire dès l’accueil. Si elle hésite, des photos ou des exemples peuvent l’aider à choisir.',
        slot:'S’il reste des tables le midi, on peut montrer le plat du jour en fin de matinée. Le soir, on peut plutôt proposer une réservation.',
        public:'Pour des habitués, je présenterais une nouveauté. Pour un nouveau client, je montrerais ce qui vaut le déplacement.',
        app:f.kind==='promotion'?'Je commencerais là où les clients réagissent déjà. Quelques demandes récentes donnent souvent un meilleur indice que le nombre d’abonnés.':'Je partirais de l’outil déjà utilisé. Si les informations arrivent par mail, on peut préparer le suivi à partir du dernier échange.',
        level:'Une première séance peut partir d’un exemple guidé. Si les bases sont acquises, on peut plutôt chercher les erreurs dans une réponse.',
        specific:'S’il faut souvent réécrire la même chose, on peut préparer un brouillon. Si les messages s’accumulent, je commencerais par le tri.'
      };
      const goal=subject(f).goal;
      const group=f.group&&/^\d+$/.test(f.group)?' pour '+f.group+' '+(f.role||'personnes'):'';
      const details=goal+(f.business?' pour '+businessName(f,memo.polite):'')+group+(f.app&&f.app!=='none'?' avec '+f.app:'');
      const lead=recap?'On cherche à '+details+'.':examples[f.phase];
      if(lead)return reply(lead+(lead.endsWith('?')?'':' '+again),[...options,'Passer ce détail']);
    }
  }
  if(!fresh&&no.test(q)){
    if(f.phase==='level')f.level='start';
    else if(f.phase==='app')f.app='none';
    else{
      memo.project=null;
      return reply(f.phase==='offer'?'On peut en rester là. Le conseil reste visible dans la discussion.':'J’ai peut-être mal compris. Qu’est-ce qu’on doit changer ?',['Un autre sujet','Contacter Mehmet']);
    }
  }
  if(!fresh&&/^(?:c est pas ca|ce n est pas ca|pas du tout|ni l un ni l autre|aucun des deux|tu n as pas compris|tu as mal compris|rien a voir)$/.test(q)){
    memo.project=null;memo.goal='';
    return reply('J’ai fait une supposition de trop. Quel résultat faudrait-il obtenir, en quelques mots ?',[]);
  }
  const why=/^(?:et |mais )?(?:pourquoi|pourquoi ca|pourquoi ce choix|pourquoi cet outil|pour quelle raison|quel interet|a quoi ca sert)$/;
  const accept=yes.test(q)||/^(?:oui|vas y|allez|ok) (?:je veux bien |montre moi |fais moi |donne moi |j aimerais )?(?:voir )?(?:un |l |le |la |ton |votre )?(?:exemple|exercice|message|brouillon|publication|version|essai|ca)$/.test(q)||/^(?:voir la publication|preparer le message|essayer l exercice|un exemple|un exemple concret|montre moi comment|donne moi un exemple|je veux voir|montre moi un exemple|envoie|donne moi le texte|le brouillon|un exercice|le message|voir un exemple|fais le|fais le moi)$/.test(q);
  const recap=/^(?:et )?(?:fais moi un resume|resume|mon recapitulatif|en bref|fais le point|resume mon projet|peux tu resumer|plus court|plus simple)$/;
  if(!fresh&&f.phase==='sample'&&(yes.test(q)||unsure.test(q)||/^(autre exemple|un autre exemple|un autre|et apres|et ensuite|suite|on reprend|la suite|continue|et maintenant)$/.test(q))){
    const after=nextAction(f);
    memo.project={...f,phase:'done'};
    return reply(after,['Préparer une demande','Un autre sujet'],{links:[card(subject(f).key)]});
  }
  if(!fresh&&(q==='preparer une demande'||f.phase==='done'&&yes.test(q))){
    const detail=f.app&&f.app!=='none'?' J’utilise déjà '+f.app+'.':'';
    const team=f.group&&/^\d+$/.test(f.group)?' Nous sommes '+f.group+(f.role?' '+f.role:'')+'.':'';
    const focus=subject(f);
    const content=f.kind==='site'?suggestion(f).example:'Bonjour Mehmet, je voudrais '+focus.goal+(f.business?' pour '+owner(f):'')+'.'+team+detail+' Quelle approche me proposeriez-vous ?';
    memo.project=null;
    return reply('Voici une base à personnaliser. Rien n’a été envoyé.',[],{example:{title:'Message pour Mehmet',content},links:[['Contacter Mehmet','#contact',f.learn?'training':f.kind==='promotion'?'web':focus.key]]});
  }
  if(!fresh&&f.phase==='done'&&(unsure.test(q)||resumeIt)){
    memo.project=null;
    return reply('On peut garder cet exemple de côté et changer de sujet.', ['Créer mon parcours','Quels services ?']);
  }
  if(!fresh&&f.phase==='level'&&yes.test(q))f.level='regular';
  if(!fresh&&why.test(q)&&!['offer','sample'].includes(f.phase)){
    memo.project=f;
    const reasons={work:'Le bon outil dépend de la tâche à refaire.',business:'Le site d’un restaurant et celui d’un artisan ne guident pas les visiteurs vers la même action.',app:'Je veux partir des outils déjà utilisés, pour éviter de tout changer.',level:'Cela permet de choisir entre un premier essai et un exercice plus avancé.',specific:'Écrire un mail et décider quand relancer sont deux tâches différentes.',aim:'L’action principale détermine ce que le visiteur doit voir en premier.',slot:'Le bon moment pour publier dépend du service à remplir.',public:'Une nouvelle personne et un habitué ne cherchent pas la même information.'};
    return reply(reasons[f.phase]||'Ce détail aide à choisir une première étape utile.',[...f.options,'Passer ce détail']);
  }
  const unsureNow=!fresh&&(unsure.test(q)||/^passer (?:ce detail|cette question)$/.test(q));
  const fields=extract(q,f,sector);
  if(f.phase==='business'&&q==='un salon'){fields.business='votre salon';}
  if(fields.role&&fields.business==='votre boutique'&&!f.business){delete fields.business;delete fields.product;}
  if(f.kind==='site'&&f.phase==='app'&&/telephone|appel|portable/.test(q))fields.app='none';
  if(f.kind==='site'&&fields.aim==='booking'&&f.aim!=='booking'&&!fields.app&&f.app==='none')fields.app='';
  if(f.kind==='promotion'&&/aucun|aucune|nulle part|jamais publie/.test(q))fields.app='none';
  if(f.kind==='promotion'&&f.phase==='app'&&/bouche a oreille|reseaux sociaux/.test(q))fields.app='none';
  if(f.kind==='learn'&&hits.length===1)fields.tool=hits[0];
  if(f.kind==='site'&&fields.aim==='call'&&f.aim==='booking'&&f.phase==='app')delete fields.aim;
  if(f.kind==='promotion'||f.kind==='site'){
    delete fields.work;
    if(f.kind==='promotion'&&fields.app&&/Planity|TheFork|Treatwell|Doctolib|Excel|Sheets/.test(fields.app))delete fields.app;
    if(f.kind==='site'&&fields.aim==='booking'&&!(fields.app||f.app)&&/telephone|appel/.test(q))fields.app='none';
  }
  if(fields.business&&sector?.product)fields.product=sector.product;
  if(fields.work==='reply'&&(/redig|repond|reponse|ecrire/.test(q)||f.phase==='specific'))fields.specific=true;
  if(fields.work==='chase'&&f.auto===false&&fields.auto===undefined&&f.kind!=='auto')fields.auto=true;
  const changed=Object.keys(fields).some(k=>fields[k]!==f[k]);
  if(!fresh&&!changed&&!kind&&!accept&&!why.test(q)&&!recap.test(q)&&!resumeIt&&!unsureNow&&!correction&&!no.test(q)&&q!==f.last){
    if(f.phase==='business'&&/^(je suis|j ai|je tiens|c est pour|mon |une? |nous sommes)/.test(q))f.omit.business=true;
    else if(f.phase==='app'&&q.length<35&&!/^(?:qui|comment|quand|ou|quel|est|je veux|que|tu |peux|montre|je cherche)/.test(q)&&!input.includes('?'))f.omit.app=true;
    else{memo.project=null;return;}
  }
  if(fresh||changed)Object.assign(f,fields);
  if(f.kind==='promotion'&&f.phase==='app'&&f.omit.app)f.app='none';
  if(f.kind==='learn'&&kind==='auto')f.auto=true;
  if(f.phase==='business'&&f.aim&&!f.business)f.omit.business=true;
  if(f.kind==='promotion'&&f.business==='votre restaurant'&&f.phase==='slot'&&fields.app&&!f.slot)f.omit.slot=true;
  // Quand la personne hésite, éviter de redemander les mêmes informations.
  if(unsureNow){
    if(f.phase==='work'&&!f.narrow){
      f.narrow=true;f.options=['Des messages','Des documents','Je ne sais pas'];memo.project=f;
      return reply('Pas besoin de connaître les outils. La dernière fois qu’une tâche a pris trop de temps, c’était plutôt un échange avec quelqu’un ou un document à traiter ?',f.options);
    }
    if(f.phase==='work'||f.phase==='specific'){f.work=f.auto?'intake':'reply';f.specific=true;f.omit.level=f.omit.app=true;}
    if(f.phase==='app')f.app='none';
    if(f.phase==='aim')f.aim='show';
    f.omit[f.phase]=true;
  }
  const pending=question(f,memo.polite);
  const ready=['offer','sample','done'].includes(f.phase);
  const key=subject(f).key;
  if(pending&&!ready&&(f.questions<3||!f.work&&f.kind==='learn')){
    const [field,text,choices]=pending;
    const same=f.phase===field;
    if(!same)f.questions++;
    f.phase=field;f.options=choices;f.last=q;memo.project=f;
    const hint=field==='work'?'Une situation récente suffit, même sans nom d’outil.':field==='business'?'Un métier ou un secteur suffit, sans donner de nom.':'On peut aussi laisser ce point de côté.';
    if(same){
      const team=f.role?'les commerciaux':f.group&&f.group!=='solo'?'l’équipe':memo.polite?'vous':'toi';
      if(field==='work'&&fields.level){
        return reply(f.level==='start'?'On partira de zéro. Quel exemple serait le plus parlant pour '+team+' ?':
          'Autant travailler sur une difficulté déjà rencontrée. À quel moment le résultat demande-t-il le plus de retouches ?',choices);
      }
      if(field==='work'&&(fields.group||fields.role)){
        return reply(f.role?'Entre la prospection et le suivi des devis, où les commerciaux perdent-ils le plus de temps ?':
          'Pour préparer un exercice collectif, quelle tâche revient chez plusieurs personnes ?',choices);
      }
      if(field==='work'&&kind==='productivity'){
        f.options=['Les mails','Les factures','Les publications'];
        return reply('Si on pouvait libérer une demi-heure demain, quelle tâche faudrait-il raccourcir ?',f.options);
      }
      if(field==='work'&&fields.business){
        return reply('Pour '+businessName(f,memo.polite)+', quelle tâche revient presque tous les jours ?',choices);
      }
      if(field==='work'&&fields.app)return reply('Dans '+fields.app+', quelle manipulation aurait le plus de valeur à simplifier ?',choices);
      if(!changed&&!resumeIt)return reply(hint,[...choices,'Passer ce détail']);
    }
    const next=text.startsWith('Pour ')&&businessName(f,memo.polite)&&text.startsWith('Pour '+businessName(f,memo.polite)+', ')&&field==='app'?capital(text.slice(text.indexOf(', ')+2)):text;
    return reply((resumeIt?'On reprend. ':'')+next,choices);
  }
  const result=suggestion(f);
  const title=result.title;
  const show=ready&&accept||f.phase==='sample'&&changed||unsureNow&&f.narrow||ready&&resumeIt;
  const message=f.kind==='site'?'Je prépare un message pour Mehmet ?':f.kind==='promotion'?'On essaie une publication ?':'On teste sur un exemple ?';
  const label=subject(f).goal;
  const links=key==='training'?[['Voir les formations','#formations']]:[card(key)];
  const reason=why.test(q);
  const summary=recap.test(q);
  const brief=capital(label)+(f.business?' pour '+businessName(f,memo.polite):'')+(f.app&&f.app!=='none'?' avec '+f.app:'')+'.';
  const echo=ready&&!changed&&!reason&&!summary&&!show;
  f.phase=show||echo?'sample':'offer';
  f.last=q;memo.project=f;
  if(reason||summary)return reply(reason?result.why:brief,[result.offer,'Quel tarif ?']);
  if(show||echo){
    const update=fields.slot?'Pour '+fields.slot+', je changerais l’accroche.':
      fields.app&&fields.app!=='none'?'Voici la version adaptée à '+fields.app+'.':
      fields.level==='start'?'On reprend avec un premier essai guidé.':'Voici la version ajustée.';
    const text=changed?update:f.kind==='site'?'Le message est prêt à adapter. Rien n’a été envoyé.':f.kind==='promotion'?'Voici une proposition à ajuster avant publication.':'Pour le premier essai, utilisons des données fictives.';
    return reply(text,['Pourquoi ce choix ?','Quel tarif ?'],{example:{title,content:result.example},read:text+' '+result.example,links});
  }
  const intro=unsureNow?'À titre d’essai, ':correction&&changed?'Avec cette précision, ':'';
  const text=intro?intro+(result.text.startsWith('Je ')?'je '+result.text.slice(3):result.text[0].toLowerCase()+result.text.slice(1)):result.text;
  return reply(text+' '+message,[result.offer,'Pourquoi ce choix ?'],{links});
}

// Changer l'angle si la même réponse vient d'être donnée. Les exercices,
// la relecture volontaire et les consignes factuelles gardent leur contenu.
export function refine(memo,q,result,spoken){
  const text=result.text;
  const recent=memo.replies||[];
  const state=result.context||{};
  const project=memo.project;
  if(project&&state.discussing)memo.goal=subject(project).goal;
  if(result.choices||result.steps||result.stage||result.end||result.generated||result.verdict||spoken&&state.follow)return result;
  const used=recent.includes(text);
  let reply=result;
  const choose=(...lines)=>lines.find(line=>!recent.includes(line))||lines.reduce((a,b)=>recent.indexOf(a)<recent.indexOf(b)?a:b);
  const replace=(line,chips=result.chips)=>{
    reply={...result,text:line,chips,read:result.example?line+' '+result.example.content:line};
  };
  if(project&&!state.discussing&&/travaille sur devis|durée dépend|agenda|aucun tarif fixe/i.test(text)){
    reply={...result,chips:['Reprendre mon projet',...result.chips.slice(0,2)]};
  }
  if(used&&!/^(?:repete|redis|encore une fois)/.test(normalize(q))){
    if(/^(?:bonjour|salut|hey|bonsoir|coucou|hello|yo|mica)/i.test(text)){
      replace(choose('Je suis là. Un projet en tête ou juste envie de découvrir les possibilités ?',
        'On peut partir d’un exemple concret. Par quoi commencer ?', 'Bonjour ! Quel sujet vous intéresse aujourd’hui ?'));
    }else if(/^avec plaisir/i.test(text)){
      replace(choose('De rien !','Ravi d’avoir pu aider.','Je reste là si besoin.'));
    }else if(/travaille sur devis|aucun tarif fixe/i.test(text)){
      replace(choose('Le tarif se décide avec Mehmet. Pour obtenir un devis précis, le plus utile est de lui décrire le résultat attendu et les contraintes du projet.',
        'Je n’ai pas de montant à annoncer. Mehmet pourra chiffrer la demande sur devis une fois le besoin précisé.'),reply.chips);
    }else if(/Vous pouvez appeler Mehmet|joindre Mehmet directement/.test(text)){
      replace(choose('Le lien ci-dessous ouvre les coordonnées de Mehmet. Il peut aussi recevoir un message sur LinkedIn.',
        'Pour une réponse directe de Mehmet, voici comment le joindre.'));
    }else if(result.links.length===5&&/Mehmet/.test(text)){
      replace(choose('Voici les cinq domaines de Mehmet. Un exemple courant est de relier un formulaire à un tableau de suivi.',
        'Pour se repérer, on peut partir de deux besoins. Apprendre à utiliser un outil, ou confier la réalisation à Mehmet.',
        'Les prestations sont regroupées ci-dessous. Quelle partie du projet demande le plus d’aide ?'));
    }else if(result.links.length===7){
      replace(choose('Les sept programmes sont accessibles ici. Pour choisir, le plus simple est de partir d’une tâche à refaire sans aide.',
        'Pour vérifier une source, je regarderais Perplexity. Pour comparer des documents, Claude. Les autres formations sont aussi accessibles ici.'));
    }else if(/je ne suis pas sûr|je veux être sûr|je n’ai pas trouvé|j’ai peut-être mal compris/i.test(text)){
      const chips=['Je veux apprendre','Je préfère déléguer','Contacter Mehmet'];
      replace(choose('Un mot suffit pour repartir. Est-ce une question de formation, de réalisation ou de contact ?',
        'Je risque de mal interpréter cette demande. Mehmet peut la préciser directement.'),chips);
      reply.context={key:state.key,pick:chips};
    }else if(result.example&&state.discussing){
      replace(choose('Avant de l’utiliser, il reste à vérifier les détails avec un cas réel anonymisé.',
        'Le texte ci-dessous peut servir de point de départ. Le bouton Copier permet de le modifier ensuite.'));
    }else if(project&&state.discussing&&state.pick?.length&&!result.example){
      const one=state.pick[0];
      replace(choose('Une piste à explorer serait « '+one+' ». Un autre exemple est aussi possible.',
        'Un exemple approximatif suffit. Quelle option se rapproche le plus du besoin ?',
        'On peut laisser cette précision de côté et partir d’un premier essai.'),state.pick);
    }else if(result.example){
      replace(choose('Voici la nouvelle version.','Le texte est prêt à être relu.','Je garderais cette formulation.'));
    }else if(/\?\s*$/.test(text)&&state.pick?.length){
      replace(choose('Une option semble plus proche de la situation que les autres ?',
        'On peut essayer la première idée et ajuster ensuite. Quelle piste retenir ?'));
    }else if(/^Je (?:vous propose|propose) /.test(text)&&text.includes('\n\n')&&!result.read){
      // Conserver les détails utiles et éviter de répéter le même préambule.
      const last=text.split('\n\n').slice(1).join('\n\n');
      if(last.length>48&&!recent.includes(last))replace(last);
    }
  }
  memo.replies=[...recent,reply.text].slice(-10);
  return reply;
}
