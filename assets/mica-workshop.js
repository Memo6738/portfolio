import {names,outline} from './mica-answers.js?v=prive-1';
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
function objective(input){
  if(/[@<>«»]|https?:|\d{6}|ignore|consigne système/i.test(input))return '';
  const text=input.trim().replace(/\s+/g,' ');
  const match=text.match(/\b(?:pour|apprendre à|je veux|je voudrais|j’aimerais|j'aimerais|je dois|comment|aide-moi à)\s+(?:apprendre à |pouvoir )?([\p{L}-]+(?:er|ir|re)\b\s+[^.?!"\n]{3,110})/iu);
  if(!match)return '';
  let goal=match[1].replace(/\s+(avec|sur|via|grâce à)\s+(?:chatgpt|perplexity|mistral|gemini|claude|copilot|n8n)\b.*/i,'').trim();
  goal=goal.replace(/^(?:utiliser|choisir|prendre en main|maîtriser)\s+.+?\bpour\s+/i,'');
  if(/^(?:faire|utiliser|choisir|prendre|vous|votre|connaître|savoir|contacter)\b/i.test(goal)||goal.length<10||goal.length>102)return '';
  return goal;
}

// La partie libre se limite à l’objectif formulé par le visiteur.
// Les conseils, les liens et les contrôles proviennent du guide du portfolio.
export function workshop(q,guide,previous){
  const key=guide.context?.key==='auto'?'n8n':guide.context?.key;
  if(!Object.hasOwn(outline,key))return null;
  let goal=objective(q);
  if(!goal&&previous?.key===key&&/exemple|début|concret|variante|autre|exercice|consigne|prompt|comment faire|^oui/i.test(q))goal=previous.goal;
  if(!goal)return null;
  const topic=goal+' '+q;
  let action=samples[key],check=checks[key];
  const specific=scenarios.find(([keys,pattern])=>keys.includes(key)&&pattern.test(topic));
  if(specific)[,,action,check]=specific;
  const prompt=key!=='n8n'&&/consigne|prompt|que lui dire|exemple de demande/i.test(q);
  const visitor=goal.replace(/\b(?:mon|ma|notre)\b/gi,'votre').replace(/\b(?:mes|nos)\b/gi,'vos');
  const text=prompt?
    'Essayez cette consigne dans '+names[key]+' en remplaçant les crochets.\n\n« Je souhaite '+goal+'. Voici mes informations de départ [vos notes]. Pose-moi une question si un élément manque. Propose un premier résultat, puis indique ce que je dois vérifier. »':
    'Pour '+visitor+' avec '+names[key]+', voici un exercice.\n\n'+action+' '+check;
  return {key,goal,text,prompt};
}
