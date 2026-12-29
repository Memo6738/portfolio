import {normalize} from './mica-answers.js?v=conversation-1';
import {projectPlan,radarPlan} from './mica-pathway.js?v=ecoute-2';

// Les mots dictés ou saisis ne sont pas conservés dans le parcours.
export const lines={
  "clarify": "Vous voulez plutôt créer du contenu, travailler sur des documents, ou automatiser une tâche ?",
  "social": "Pour votre publication, vous voulez juste le texte, un visuel aussi, ou même programmer la diffusion ?",
  "bills": "Pour vos factures, on s’arrête à la lecture, on les classe dans Excel, ou on prépare aussi les relances ?",
  "oral": "Pour votre présentation, vous avez déjà vos sources ou on les vérifie ensemble ?",
  "documents": "Vous voulez résumer un document, comparer plusieurs offres, ou extraire des données ?",
  "automation": "Qu’est-ce que vous voulez automatiser ? Des relances, des publications ou le traitement de factures ?",
  "follow": "Vos demandes sont déjà dans un tableau, ou il faut aussi préparer le suivi ?",
  "data": "Pour le tableau, vous partez de données déjà saisies, de factures ou de notes de réunion ?",
  "text": "Vous souhaitez écrire un mail, préparer une publication ou rédiger un article ?",
  "level": "Vous préférez un premier essai guidé, ou un défi plus avancé ?",
  "retry": "Je n’ai pas bien saisi. Vous pouvez préciser, ou choisir une des réponses à l’écran ?",
  "ready": "Votre parcours est prêt. Vous pouvez essayer la première étape ou télécharger votre fiche.",
  "service": "Pour cette demande, je vous propose de voir directement avec Mehmet."
};
export const choices={
  clarify:['Créer du contenu','Traiter des documents','Automatiser'],
  social:['Le texte seul','Ajouter un visuel','Programmer la diffusion'],
  bills:['Lire les factures','Les classer dans Excel','Ajouter les relances'],
  oral:['J’ai mes sources','Les vérifier ensemble'],
  documents:['Résumer','Comparer des offres','Extraire des données'],
  automation:['Les relances','Les publications','Les factures'],
  follow:['Mon tableau est prêt','Préparer le suivi'],
  data:['Données déjà saisies','Des factures','Notes de réunion'],
  text:['Un e-mail','Une publication','Un article'],
  level:['Essai guidé','Défi avancé']
};
const patterns={
  clarify:[/contenu|redig|creer|texte|ecri/,/document|dossier|pdf|fichier/,/automati|routine/],
  social:[/texte|ecri|legende|redaction|seul|juste|non/,/visuel|photo|image|illustr|affiche|les deux/,/programm|planifi|automati|diffus|les trois|publicat\w* auto|tout|poster/],
  bills:[/lire|lectur|extraire|numeris|scan|juste|seul/,/excel|exel|table|class|rang|tri|organis/,/relanc|suivi|rappel|automati|tout/],
  oral:[/deja|j ai|oui|dispose|possede|prete?s?|trouve/,/verifi|ensemble|cherch|pas (?:encore|de)|non|aucune/],
  documents:[/resum|synth|recap/,/compar|offre|devis|ecart|differ/,/extrai|donnee|lire|chiffre|montant|champ/],
  automation:[/relanc|rappel|suivi|client/,/publ|post|reseau|insta|linkedin/,/factur|compta/],
  follow:[/deja|existe|pret|j ai|oui|dispos/,/prepar|pas|non|aucun|creer|construire|partir de zero|mettre en place/],
  data:[/saisi|deja|donnee|existant/,/factur|montant|achat/,/reunion|notes|compte rendu/],
  text:[/mail|courriel|lettre|message/,/publi|post|reseau|insta|linkedin/,/article|blog|actualite/],
  level:[/debut|premier|guid|apprendre|demarr|novice|facile|pas a pas|basique|simple|commenc|initia|jamais|pas encore/,/defi|avance|exper|autonom|confirm|complex|perfection|difficile|maitris|habitude|intermediaire/]
};
function match(id,q){
  const n=choices[id].findIndex(x=>normalize(x)===q);
  if(n>=0)return n;
  const number=/^(?:(?:le|la|numero|option|reponse|choix|je choisis) )*(1|un|une|premier|premiere|2|deux|deuxieme|second|seconde|3|trois|troisieme)(?: option| reponse| choix)?$/.exec(q);
  if(number){
    const i=/^(1|un|prem)/.test(number[1])?0:/^(2|deux|sec)/.test(number[1])?1:2;
    return i<choices[id].length?i:-1;
  }
  if(id==='oral'&&/sans verif|pas besoin|deja verifi/.test(q))return 0;
  if(id==='level'&&/pas (?:tres )?avance|pas d experience/.test(q))return 0;
  if(id==='social'&&/(sans|pas de) (?:visuel|photo|image)/.test(q))return 0;
  if(id==='bills'&&/(sans|pas de) relan/.test(q))return 1;
  if(['social','bills','oral','follow','data'].includes(id))return patterns[id].findLastIndex(re=>re.test(q));
  return patterns[id].findIndex(re=>re.test(q));
}

const make=(keys,flags={})=>projectPlan(keys.split(' '),{guided:true,...flags});
const ask=(id,plan=null)=>({id,plan});
const level=plan=>ask('level',plan);
const social=(i=1)=>make(['chatgpt','chatgpt gemini','chatgpt gemini n8n'][i],{visual:i>0});
const bills=(i=1)=>make(['mistral','mistral copilot','mistral copilot n8n'][i],{bill:true,follow:false});
const follow=()=>make('copilot n8n',{follow:true});
const finish=(plan,skill)=>ask('ready',skill?projectPlan(plan.steps.map(s=>s.tool),{...plan.flags,level:skill}):plan);

export function refine(plan,topic=''){
  const has=k=>plan.steps.some(s=>s.tool===k);
  if(plan.flags.bill)return ask('bills',plan);
  if(has('gemini')&&has('chatgpt')&&plan.flags.visual)return ask('social',plan);
  if(has('gemini')&&plan.flags.visual===false)return ask('oral',plan);
  if(has('n8n')&&has('copilot')&&!has('claude'))return ask('follow',plan);
  if(plan.steps.length===1){
    if(has('n8n'))return ask('automation',plan);
    if(has('chatgpt')&&!plan.flags.cv&&!plan.flags.mail&&!plan.flags.article)return ask('text',plan);
    if(has('copilot')&&!plan.flags.meeting)return ask('data',plan);
    if(has('claude')&&!plan.flags.summary&&!plan.flags.offers&&!/compar/.test(topic))return ask('documents',plan);
  }
  return level(plan);
}

function first(q){
  if(!q||/^(?:je veux |je souhaite |j aimerais )?(?:etre forme|me former|une formation|apprendre l ia)$/.test(q))return ask('clarify');
  const plan=radarPlan(q);
  if(plan?.target==='s1')return ask('clarify');
  if(plan?.target)return {id:'service',target:plan};
  if(plan?.many)return ask('clarify');
  if(!plan?.steps){
    if(/automatis|automatiq/.test(q))return ask('automation');
    if(/reseaux|insta|face ?book|tiktok|publication/.test(q))return ask('social',social());
    if(/oral|expose|diapositive/.test(q))return ask('oral',make('perplexity gemini',{visual:false}));
    if(/documents?|fichiers?/.test(q))return ask('documents');
    return ask('clarify');
  }
  const state=refine(plan,q);
  const known=match('level',q);
  // Respecter les précisions déjà données.
  const explicit=/\b(sans|sauf|uniquement|seulement|pas de|eviter)\b/.test(q)||
    (state.id==='social'&&/visuel|image|planifi|programm/.test(q))||
    (state.id==='bills'&&/relanc|suivi/.test(q))||
    (state.id==='oral'&&/sources?/.test(q));
  if(explicit||state.id==='level')return known<0?level(plan):finish(plan,known?'challenge':'start');
  return known<0?state:{...state,skill:known?'challenge':'start'};
}

function choose(id,i){
  switch(id){
    case 'clarify':return ask(['text','documents','automation'][i]);
    case 'social':return level(social(i));
    case 'bills':return level(bills(i));
    case 'oral':return level(make(i?'perplexity gemini':'gemini',{visual:false}));
    case 'documents':return level([make('claude',{summary:true}),make('claude copilot',{offers:true}),make('mistral copilot',{bill:false})][i]);
    case 'automation':return level([follow(),social(2),bills(2)][i]);
    case 'follow':return level(i?follow():make('n8n'));
    case 'data':return level([make('copilot'),bills(),make('copilot',{meeting:true})][i]);
    case 'text':return i===1?ask('social',social()):level(make('chatgpt',{mail:i===0,article:i===2}));
  }
}
export function answer(state,raw){
  const q=normalize(raw.slice(0,200)).replace(/^(?:mica |s il te plait )/,'');
  if(/^(?:stop|arrete|arreter|coupe le micro|annuler|on arrete|fin de la conversation)$/.test(q))return {id:'stop'};
  if(!state||state.id==='goal')return first(q);
  if(/^(?:recommen\w*|autre projet|on recommence)$/.test(q))return {id:'goal'};
  if(/^(?:en fait|finalement|plutot|je change d avis|je voulais dire|nouveau projet) /.test(q)){
    const changed=first(q);
    if(changed.plan||changed.target)return changed;
  }
  if(state.plan&&/^(?:ignorer|terminer|valider|ca me va|montre moi (?:le|mon) parcours|voir (?:le|mon) parcours|c est bon)$/.test(q))return finish(state.plan,state.skill);
  if(state.id==='clarify'){
    const specific=first(q);
    if(specific.plan||specific.target)return specific;
  }
  let i=match(state.id,q);
  if(i<0&&/^(?:je ne sais pas|je sais pas|peu importe|comme tu veux|a toi de choisir)$/.test(q)){
    if(state.plan)return finish(state.plan,'start');
    i=0;
  }
  if(i<0){
    const changed=first(q);
    if(changed.target||changed.plan&&changed.id!==state.id)return changed;
    return {...state,retry:true};
  }
  if(state.id==='level')return finish(state.plan,i?'challenge':'start');
  const next=choose(state.id,i);
  if(next.id==='level'&&state.skill)return finish(next.plan,state.skill);
  return {...next,skill:state.skill};
}
