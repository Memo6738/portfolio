import {names,tools,normalize,mentions,card} from './mica-answers.js?v=conversation-1';

// Les situations sont fictives. On explique le raisonnement même en cas d'erreur.
const lessons={
  chatgpt:{
    title:'Écrire un bon prompt',color:'#69eed1',
    question:'Un café lance son brunch du dimanche. Quelle consigne donnera le texte le plus utile ?',
    answers:['Écris une super publicité qui donne faim.','Écris 40 mots pour nos habitués à partir du menu fourni, sans ajouter de prix.'],
    correct:1,
    why:'Le public, la longueur et le menu donnent un cadre précis. Une formule enthousiaste seule laisse le modèle inventer les détails.',
    take:'Rédige une publication de 40 mots pour présenter le brunch du dimanche aux habitués de mon café. Utilise uniquement ce menu [menu]. Termine par une invitation à réserver. Si une information manque, demande-la avant de rédiger.'
  },
  claude:{
    title:'Comparer deux devis',color:'#ffad85',
    question:'Deux devis anonymisés ont des prix différents. Comment savoir si les prestations sont vraiment comparables ?',
    answers:['Comparer chaque prestation avec le passage qui la justifie.','Choisir immédiatement le total le plus bas.'],
    correct:0,
    why:'La maintenance ou la livraison peuvent être facturées à part. Avec les extraits, vous pouvez contrôler chaque ligne et repérer les oublis.',
    take:'Compare ces deux devis anonymisés dans un tableau. Pour chaque prestation, indique ce qui est inclus, le prix et la page source. Écris « non précisé » en cas de doute. Termine par trois questions à poser aux prestataires.'
  },
  gemini:{
    title:'Préparer un oral',color:'#9cbcfe',
    question:'Vous devez présenter un graphique en une minute. Comment éviter une conclusion trompeuse ?',
    answers:['Demander une explication convaincante de la cause.','Faire relever les axes, les unités et les valeurs avant toute interprétation.'],
    correct:1,
    why:'Le graphique peut montrer une évolution sans en donner la cause. Comparez les valeurs relevées avec l’image avant de répéter votre oral.',
    take:'Lis ce graphique. Relève les axes, les unités et deux valeurs vérifiables. Signale les données illisibles. Propose un oral d’une minute en séparant les observations des hypothèses.'
  },
  mistral:{
    title:'Lire une facture',color:'#ffc373',
    question:'Le montant total d’une facture scannée est en partie effacé. Que demandez-vous à Mistral ?',
    answers:['Marquer la valeur comme illisible et la laisser à vérifier.','Compléter le chiffre manquant avec le montant le plus probable.'],
    correct:0,
    why:'Une estimation pourrait passer pour un montant réel dans le tableau. Gardez une colonne de contrôle et vérifiez le document original.',
    take:'Extrais de cette facture fictive la date, la référence et le montant TTC. Retourne un tableau. Pour toute valeur incertaine, écris « à vérifier » et précise la zone à relire. Ne déduis aucun chiffre absent.'
  },
  perplexity:{
    title:'Vérifier une source',color:'#7adce9',
    question:'Trois articles citent le même chiffre. Que faut-il faire avant de le reprendre dans un dossier ?',
    answers:['Le garder puisque trois articles sont d’accord.','Remonter à l’étude originale et contrôler sa date et son périmètre.'],
    correct:1,
    why:'Plusieurs articles peuvent reprendre une seule étude. Ouvrez la publication d’origine et vérifiez à quel public le chiffre s’applique.',
    take:'Retrouve la source primaire de cette affirmation [texte]. Donne sa date, la population étudiée, le lien et le passage pertinent. Signale les limites et cherche une autre source indépendante.'
  },
  copilot:{
    title:'Contrôler un tableau',color:'#c3aeff',
    question:'Copilot propose une formule Excel pour compter les commandes livrées. Comment la valider ?',
    answers:['Essayer une livraison, une annulation et une cellule vide sur une copie.','L’appliquer à tout le fichier si le résultat paraît plausible.'],
    correct:0,
    why:'Avec ces trois lignes, le résultat attendu est un. Vous repérez ainsi une formule qui compte aussi les annulations ou les cellules vides.',
    take:'Dans un tableau Excel, la colonne B contient le statut de la commande. Propose une formule en français qui compte seulement les commandes au statut « Livrée ». Explique comment la vérifier avec une livraison, une annulation et une cellule vide.'
  },
  n8n:{
    title:'Éviter une double relance',color:'#ff98ac',
    question:'Une demande arrive deux fois dans n8n. Comment éviter de relancer deux fois le même client ?',
    answers:['Attendre cinq minutes entre les deux relances.','Vérifier la référence du dossier et son statut avant de créer le brouillon.'],
    correct:1,
    why:'Attendre ne permet pas de détecter un doublon. Une référence stable permet de retrouver la demande et de vérifier si elle a déjà été traitée.',
    take:'À la réception du formulaire, chercher la référence dans le tableau de suivi. Arrêter si le dossier est traité ou déjà en attente de validation. Sinon, enregistrer son statut et préparer un brouillon à valider. Tester avec deux demandes fictives identiques.'
  }
};

export const lessonTitle='Essayer un atelier';
const choose='Tous les ateliers';
const ordinals=[['a','1','un','une','premier','premiere','une premiere'],['b','2','deux','deuxieme','seconde','second']];
const openLesson=key=>'Mini-atelier '+names[key];
const options=key=>lessons[key].answers.map((text,i)=>({text,value:text,letter:i?'B':'A'}));
const isRequest=q=>/^(?:mini atelier|essayer un atelier|tester un atelier|tous les ateliers|les mini ateliers|choisir un atelier|faire un atelier|lancer un atelier|un defi|faire un exercice|je veux essayer un atelier|atelier express)$/.test(q);

export function tutor(input,context,completed){
  const q=normalize(input);
  let key=context.key;
  const hit=mentions(q)[0];
  const lesson=lessons[key];
  if(isRequest(q)){
    return {
      text:'Quel défi voulez-vous relever ?',
      read:'Choisissez un outil. '+tools.map(k=>names[k]).join(', ')+'.',
      choices:tools.map(k=>({tool:k,color:lessons[k].color,text:lessons[k].title,value:openLesson(k),done:completed.has(k)})),
      progress:completed.size,context:{key,choosing:true},links:[],chips:[]
    };
  }
  if(context.choosing){
    const number=['un','deux','trois','quatre','cinq','six','sept'].indexOf(q);
    const selected=tools.find(k=>normalize(lessons[k].title)===q)||tools[number]||tools[Number(q)-1];
    if(selected)key=selected;
    else if(hit&&q.split(' ').length<=4&&!/tarif|prix|devis|programme|duree|contact/.test(q))key=hit;
    else return null;
  }else if(hit&&/^(?:mini atelier|defi|tester un atelier|atelier express)\b/.test(q)){
    key=hit;
  }else if(context.quiz&&lesson){
    const short=q.replace(/^(?:(?:je choisis|je dirais|je pense que c est|la|le|reponse|option|choix|numero|lettre) )+/,'');
    const index=lesson.answers.findIndex((a,i)=>normalize(a)===q||ordinals[i].includes(short));
    if(index<0){
      if(!/je ne sais pas|aucune idee|un indice|je sais pas|aide moi/.test(q))return null;
      return {text:'Cherchez la réponse qui vous permet de vérifier le résultat. '+lesson.question,
        choices:options(key),context,links:[],chips:[],quiz:key};
    }
    const ok=index===lesson.correct;
    if(ok)completed.add(key);
    const next=tools.find(k=>k!==key&&!completed.has(k));
    return {
      text:lesson.why,
      verdict:ok?(completed.size===tools.length?'Bravo, 7 défis réussis !':'Bien vu !'):'La bonne réponse était '+(lesson.correct?'B':'A')+'.',
      read:(ok?'Bien vu ! ':'Je choisirais la réponse '+(lesson.correct?'B':'A')+'. ')+lesson.why,
      example:{title:key==='n8n'?'Scénario à tester':'Prompt à essayer',content:lesson.take},
      context:{key},links:[card(key)],
      chips:[...(next?[openLesson(next)]:[]),choose,'Quel tarif ?']
    };
  }else return null;

  const item=lessons[key];
  if(!item)return null;
  return {text:item.question,read:item.question+' Réponse A. '+item.answers[0]+' Réponse B. '+item.answers[1]+
    ' Dites la première ou la deuxième.',quiz:key,context:{key,quiz:true},choices:options(key),links:[],chips:[choose]};
}
