import {names,outline,normalize,mentions,card,quote} from './mica-answers.js?v=conversation-1';
// Une consigne pratique s'appuie sur le besoin du visiteur. La vérification
// finale reste celle du formateur, même quand le modèle improvise un exemple.
export const checks={
  chatgpt:'Comparez le brouillon avec vos notes et retirez les détails que vous n’avez pas fournis.',
  claude:'Pour chaque conclusion importante, retrouvez le passage qui la justifie dans le document de départ.',
  gemini:'Relisez le résultat à voix haute et vérifiez les noms, les chiffres et les légendes sur vos supports d’origine.',
  mistral:'Comparez les noms et les chiffres avec le document original avant de réutiliser le texte.',
  perplexity:'Ouvrez les sources et contrôlez leur date ainsi que le passage qui appuie chaque affirmation.',
  copilot:'Testez le résultat sur une copie de votre fichier et vérifiez un cas dont vous connaissez déjà la réponse.',
  n8n:'Testez le scénario avec deux demandes fictives et vérifiez qu’une relance ne crée pas de doublon.'
};

const samples={
  chatgpt:'Indiquez le public, le ton et trois faits à respecter. Demandez deux versions et comparez-les.',
  claude:'Donnez deux extraits anonymisés. Demandez un tableau des différences avec la source de chaque point.',
  gemini:'Préparez une image et quelques notes. Demandez un plan en trois étapes et une phrase par étape.',
  mistral:'Faites extraire les informations utiles d’une page de test. Demandez que les valeurs manquantes restent vides.',
  perplexity:'Posez une question précise, fixez la période et demandez deux sources indépendantes qui se recoupent.',
  copilot:'Commencez sur un document fictif. Indiquez le résultat attendu et faites expliquer la méthode avant de la reproduire.',
  n8n:'Reliez le formulaire à un tableau de suivi. Faites préparer une réponse et gardez la validation avant envoi.'
};
const scenarios=[
  [['chatgpt','claude','copilot'],/offre d['’ ]emploi|recrut|fiche de poste|embauch/i,'Précisez le poste, les missions et les horaires confirmés. Demandez une annonce courte, puis une version pour les réseaux sociaux.','Vérifiez que le brouillon n’invente ni salaire, ni condition de travail.'],
  [['chatgpt','gemini','claude'],/instagram|publications?|réseaux sociaux|posts?\b/i,'Choisissez une photo et un produit. Faites rédiger deux légendes, une pour vos habitués et une pour les personnes qui vous découvrent.','Vérifiez chaque promesse et remplacez les expressions qui ne vous ressemblent pas.'],
  [['n8n'],/relanc|devis/i,'Déclenchez une vérification à l’échéance du devis. Si le client a déjà répondu, arrêtez le scénario. Sinon, préparez un brouillon à valider.','Refaites le test avec un devis accepté et vérifiez qu’aucune relance ne part.'],
  [['copilot','chatgpt','claude'],/réunion|compte rendu/i,'Partez de notes anonymisées. Faites séparer les décisions, les responsables et les échéances.','Retrouvez dans les notes la phrase qui justifie chaque attribution.'],
  [['gemini','chatgpt','copilot'],/présent|diaporama|oral/i,'Donnez le sujet et le public. Demandez une accroche, un exemple visuel et une question à poser à la fin.','Répétez sans lire les diapositives et repérez le premier passage difficile à expliquer.']
];

// Ces exemples d’activité sont fictifs. L’app ne demande ni identité ni coordonnées.
const sectors=[
  [/\b(resto|restau|restaur\w*|brasserie|pizzeria|traiteur)\b/,'votre restaurant','le plat du jour','Une pause déjeuner en terrasse ? Découvrez notre plat du jour et dites-nous avec qui vous aimeriez le partager.','les réservations'],
  [/\b(boulanger\w*|patisser\w*|boulange|patis[s]ier\w*)\b/,'votre boulangerie','la brioche du week-end','Plutôt nature ou pépites de chocolat ? Notre brioche du week-end arrive en vitrine. Quel parfum aimeriez-vous retrouver samedi ?','les précommandes'],
  [/\b(fleuriste\w*|fleurs|bouquets?)\b/,'votre boutique de fleurs','un bouquet de saison','Trois fleurs de saison, deux palettes de couleurs. Pour votre prochain bouquet, vous préférez les tons pastel ou les couleurs vives ?','les commandes de bouquets'],
  [/\b(coiff\w*|barbier\w*|salon de beaute)\b/,'votre salon','une nouvelle coupe','Envie de changer de coupe ? Montrez-nous une photo de ce qui vous plaît et parlons de ce qui conviendrait à vos cheveux.','les rendez-vous'],
  [/\b(garage|garagiste\w*|mecani\w*|carross\w*)\b/,'votre garage','un contrôle avant le départ','Vous préparez un long trajet ? Pensez à vérifier vos pneus et vos niveaux. Un doute avant de partir ? Parlons-en au garage.','les demandes de rendez-vous'],
  [/\b(association\w*|asso|club|benevol\w*)\b/,'votre association','le prochain atelier','Vous avez envie de participer à notre prochain atelier ? Dites-nous ce que vous aimeriez apprendre et venez avec une idée à partager.','les inscriptions'],
  [/\b(etudiant\w*|ecole|lycee\w*|bts|classe|professeur\w*|college)\b/,'votre classe','un projet de groupe','Notre classe prépare un nouveau projet. Quelle question aimeriez-vous nous poser avant la présentation ?','les candidatures'],
  [/\b(artisan\w*|electricien\w*|plombier\w*|menuis\w*|chantier\w*)\b/,'votre activité artisanale','les étapes d’un chantier','Du premier croquis aux finitions, voici les étapes de notre dernier chantier. Quelle partie voulez-vous découvrir en détail ?','les demandes de devis'],
  [/\b(immobili\w*|agence immo|agent immo)\b/,'votre agence immobilière','une visite de bien','Lors d’une visite, observez la lumière à différents moments de la journée. Quel est votre premier critère pour choisir un logement ?','les demandes de visite'],
  [/\b(commerc\w*|boutique|magasin)\b/,'votre boutique','la sélection du mois','Notre sélection du mois est en vitrine. Quel produit voudriez-vous voir en démonstration ?','les commandes']
];
const prompts={
  chatgpt:'Propose deux versions courtes pour [public]. Reprends uniquement les faits ci-dessous et termine par une question.',
  claude:'Fais un tableau des différences avec la page source de chaque point. Sépare les faits, les hypothèses et les informations manquantes.',
  gemini:'Prépare une accroche, trois idées illustrées et une question finale pour [public]. Explique chaque visuel en une phrase.',
  mistral:'Fais un tableau avec une ligne par document et la page source. Inscris « à vérifier » pour les valeurs illisibles.',
  perplexity:'Cherche deux sources indépendantes. Indique les dates, les liens d’origine, les extraits utiles et les désaccords.',
  copilot:'Donne la méthode étape par étape et un test sur trois lignes fictives avec le résultat attendu.',
  n8n:'À la réception, chercher la référence dans le tableau. Ignorer les doublons. Créer le brouillon et le faire valider avant tout envoi.'
};
const alternatives={
  chatgpt:'Proposez le même sujet à deux publics, un habitué et une personne qui vous découvre. Comparez les premières phrases.',
  claude:'Inversez l’ordre des documents et refaites la comparaison. Les conclusions tiennent-elles toujours ?',
  gemini:'Limitez votre support à une image. Essayez ensuite de résumer le message à voix haute en trente secondes.',
  mistral:'Essayez une deuxième page moins lisible. Vérifiez que les cases incertaines restent vides.',
  perplexity:'Demandez une source qui contredit la première. Comparez la période et le public étudiés.',
  copilot:'Ajoutez une ligne vide puis un doublon sur une copie. Le résultat varie-t-il comme prévu ?',
  n8n:'Simulez une réponse du client juste avant l’envoi. Le brouillon doit être écarté et le dossier marqué comme traité.'
};

function objective(input){
  if(/[@<>«»]|https?:|\d{6}|ignore|consigne système/i.test(input))return '';
  const text=input.trim().replace(/\s+/g,' ');
  const match=text.match(/(?:^|\b(?:pour|apprendre à|je veux|je voudrais|j’aimerais|j'aimerais|je dois|je souhaite|comment|aide-moi à)\s+)(?:apprendre à |pouvoir )?([\p{L}-]+(?:er|ir|re)\b\s+[^.?!"\n]{3,110})/iu);
  if(!match)return '';
  let goal=match[1].replace(/\s+(avec|sur|via|grâce à)\s+(?:chatgpt|perplexity|mistral|gemini|claude|copilot|n8n)\b.*/i,'').trim();
  goal=goal.replace(/^(?:utiliser|choisir|prendre en main|maîtriser)\s+.+?\bpour\s+/i,'');
  if(/^(?:voir|utiliser|choisir|prendre|faire (?:si|pour|avec|sans|quand|comment|ca|ça)|vous|votre|connaître|savoir|contacter|essayer|donner|montrer|comprendre|autre|notre|encore)\b/i.test(goal)||goal.length<10||goal.length>102)return '';
  return goal[0].toLowerCase()+goal.slice(1);
}
export function activity(input){
  const q=normalize(input);
  const sector=sectors.find(([re])=>re.test(q));
  return sector&&{label:sector[1],product:sector[2],post:sector[3],record:sector[4]};
}
export function introduce(sector){
  const school=sector.label==='votre classe';
  return {text:'Pour '+sector.label+', que voulez-vous apprendre à faire en premier ?',
    chips:school?['Préparer un oral','Vérifier mes sources','Comparer deux documents']:
      ['Écrire un post Instagram','Automatiser '+sector.record,'Créer un site vitrine'],
    context:{key:''},links:[]};
}
export function serviceIdea(q,key,sector){
  if(!sector||!['web','network','auto'].includes(key))return null;
  const topic=normalize(q);
  if(!/site|exemple|projet|conseil|propos|reseau|wifi|wi fi|comment|aider|automati|pour (?:mon|ma|un|une)|servi(?:ce|r)/.test(topic)||
     /boutique en ligne|e commerce|marchand|paiement|devis pour|audit|referencement|formation|apprendre|quels services/.test(topic))return null;
  const who=sector.label;
  const cases={
    web:{text:'Mehmet peut créer un site vitrine pour '+who+'. Par exemple, la page d’accueil pourrait présenter '+sector.product+' et un bouton de contact pour '+sector.record+'.',
      next:'Écrire un post Instagram'},
    network:{text:'Pour '+who+', Mehmet peut vérifier la connexion, les postes et le Wi-Fi. Une première question utile concerne la panne. Touche-t-elle un seul appareil ou tout le réseau ?',
      next:'Tester le réseau'},
    auto:{text:'Mehmet pourrait relier vos outils pour suivre '+sector.record+'. Par exemple, une demande alimente votre tableau de suivi et prépare une réponse à valider.',
      next:'Automatiser '+sector.record}
  };
  const entry=cases[key];
  return {text:entry.text,context:{key},links:[card(key),quote(key)],chips:[entry.next,'Quel tarif ?','Contacter Mehmet']};
}
const revise=/^(?:(?:et|oui|ok|plutot|alors|sinon|encore|en fait) )*(?:pour (?:mon|ma|un|une|mes|le|la|des)|plus court|plus simple|plus concret|fais plus|raccourcis|une? autre|une? variante|une? exemple|donne moi|le prompt|une? consigne|une? prompt|comment faire|adapte|montre moi|la suite|je debute|oui|ok|vas y|continue|en bref|autre exemple|encore|un exercice)\b/;
export function workshop(input,guide,previous,sector){
  const q=normalize(input);
  const hits=mentions(q);
  if(hits.length>1||/\b(?:services|formations disponibles|programme|prestations|parcours|a propos|quelles formations|combien|tarif|prix|agenda|reserver|inscription|rdv)\b/.test(q))return null;
  let key=guide.context?.key==='auto'?'n8n':guide.context?.key;
  let goal=objective(input);
  const follow=previous&&(!hits.length||hits[0]===previous.key)&&!goal&&
    (revise.test(q)||/prompt|consigne|que lui dire|voir le scenario/.test(q)||activity(input)&&q.length<48);
  if(follow){
    goal=previous.goal;key=previous.key;
    // Un changement de métier remplace le contexte précédent, sans le cumuler.
    const former=activity(goal);
    if(former&&sector&&former.label!==sector.label){
      goal=goal.replace(/\s+(?:pour|dans|de|chez)\s+(?:mon|ma|mes|notre|le|la|les|un|une|des)\s+.+$/i,tail=>activity(tail)?'':tail);
      if(activity(goal)){
        const generic={n8n:'automatiser '+sector.record,chatgpt:'préparer une publication',claude:'comparer deux documents',gemini:'préparer un support visuel',mistral:'extraire les informations utiles d’une facture',perplexity:'vérifier une source',copilot:'analyser un tableau'};
        goal=generic[key];
      }
    }
  }
  if(!Object.hasOwn(outline,key)||!goal)return null;
  const topic=goal+' '+input;
  const social=/instagram|insta\b|publier|publications?|réseaux sociaux|posts?\b/i.test(topic);
  const hiring=/offre d['’ ]emploi|recrut|fiche de poste|embauch/i.test(topic);
  const short=follow&&/court|simple|bref|raccourci|resume|debut/.test(q);
  const again=follow&&/variante|autre|encore|continue/.test(q);
  let action=samples[key],check=checks[key];
  const specific=scenarios.find(([keys,pattern])=>keys.includes(key)&&pattern.test(topic));
  if(specific)[,,action,check]=specific;
  if(sector&&social)action='Prenez une photo pour présenter '+sector.product+'. Demandez deux légendes, une pour vos habitués et une pour les personnes qui vous découvrent.';
  if(key==='n8n'&&sector&&!/relanc|devis/i.test(goal))action='Pour suivre '+sector.record+', reliez le formulaire à un tableau. Vérifiez la référence avant de créer une ligne, puis préparez une confirmation à valider.';
  if(again)action=alternatives[key];
  const prompt=/consigne|prompt|que lui dire|scenario|les etapes/.test(q);
  const sample=follow&&/exemple|concret|oui|montre moi|vas y|^ok$/.test(q);
  const visitor=goal.replace(/\b(?:mon|ma|notre)\b/gi,'votre').replace(/\b(?:mes|nos)\b/gi,'vos');
  const label=sector&&!activity(goal)?' pour '+sector.label:'';
  const subject=sector&&label?' Adapte le résultat à ce contexte : '+sector.label.slice(6)+'.':'';
  const task=hiring?'Écris une annonce courte pour [poste]. Reprends uniquement [missions et horaires]. N’invente ni salaire ni conditions.':
    social?'Rédige deux légendes de 40 mots sur '+(sector?.product||'[sujet]')+' pour [public]. Termine par une question. Ne crée ni offre ni tarif.':prompts[key];
  let text='Avec '+names[key]+', essayez de '+visitor+label+'.';
  text=text.replace(/essayez de ([aeiouyéèêàâîôù])/i,'essayez d’$1')+'\n\n'+action+' '+check;
  let example;
  if(prompt){
    text=key==='n8n'?'Voici le déroulé à tester avec des données fictives.':'Voici une consigne pour '+names[key]+'. Complétez les crochets avant de l’utiliser.';
    example=key==='n8n'?{title:'Scénario à tester',content:'Objectif : '+goal+'. '+prompts.n8n+' '+checks.n8n}:
      {title:'Prompt pour '+names[key],content:'Je souhaite '+goal+'.'+subject+' '+task+' Utilise ces informations [notes anonymisées]. Si un élément manque, demande-le avant de répondre.'};
  }else if(sample&&!again){
    if(social&&sector){
      text='Voici une légende fictive pour '+sector.label+'. Adaptez les détails avant de la publier.';
      example={title:'Exemple de publication',content:sector.post};
    }else if(key==='n8n'){
      text='Dans un atelier n8n, simulons deux envois du même formulaire'+label+'. Le premier crée le dossier A dans le tableau. Le second retrouve sa référence et s’arrête. Vous devez voir une seule ligne et un seul brouillon.';
    }else if(hiring){
      text='Voici un exemple à compléter avec les seules conditions confirmées.';
      example={title:'Exemple d’annonce',content:'Nous recherchons [poste] pour rejoindre notre équipe à [lieu]. Vos missions seront [missions]. Horaires prévus [horaires]. Pour postuler, envoyez votre candidature à [contact].'};
    }else text=action+' '+alternatives[key];
  }else if(short)text=action.split(/(?<=[.!?]) /)[0]+' '+check.split(/(?<=[.!?]) /)[0];
  const offer=key==='n8n'?'Voir le scénario':'Une consigne pour '+names[key]+' ?';
  const chips=prompt||sample?['Plus simple','Un autre exemple','Quel tarif ?']:[offer,'Un exemple concret ?','Quel tarif ?'];
  return {key,goal,text,example,chips,prompt,follow,links:example?[card(key)]:[card(key),quote(key)]};
}
