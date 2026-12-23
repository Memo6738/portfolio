import {normalize} from './mica-answers.js?v=conversation-1';

// Un brouillon est un ensemble de paramètres de rédaction. Il ne contient
// ni destinataire réel ni adresse et ne déclenche jamais d'envoi.
const days='aujourd hui|demain|ce soir|ce week end|(?:ce |le )?(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain)?';
function dateOf(q){
  const found=q.match(new RegExp('\\b('+days+')\\b','g'));
  return found?.at(-1)?.replace('aujourd hui','aujourd’hui').replace('week end','week-end');
}
const titleCase=s=>s[0].toLocaleUpperCase('fr')+s.slice(1);
function product(input){
  const result=input.match(/(?:présenter|annoncer|montrer|promouvoir|mettre en avant|parler de|vendre)\s+([\p{L}][\p{L}’' -]{1,68})/iu)||
    input.match(/(?:sur|pour|plut[oô]t)\s+([\p{L}][\p{L}’' -]{1,68})/iu);
  if(!result)return '';
  const subject=result[1].split(/\s+(?:demain|aujourd.hui|ce (?:soir|week|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|avec|pour|sur|en mode|stp|s.il te pla[iî]t|sans|et je|dans (?:mon|ma))\b/i)[0].trim();
  if(!subject||subject.split(/\s+/).length>7||/\b(insta(?:gram)?|linkedin|facebook|post|boutique|boulangerie|restaurant|garage|salon|magasin|entreprise|reseaux|ignore|prompt|systeme|client|clients|formation|attirer|annoncer|vendre|presenter|montrer|demain|moi)\b/.test(normalize(subject)))return '';
  if(/^(?:nos|notre|mes|ma|mon)$/i.test(subject))return '';
  return subject.replace(/^mes /i,'nos ').replace(/^(mon|ma) /i,'notre ');
}
function email(d){
  const what={invoice:'la facture',offer:'le devis',message:'mon dernier message'}[d.item];
  const which={invoice:'de la facture',offer:'du devis',message:'de mon message'}[d.item];
  const about={invoice:'la facture',offer:'votre projet',message:'ma demande'}[d.item];
  const sent=d.age?' envoyé'+(d.item==='invoice'?'e':'')+' il y a '+d.age:'';
  const when=d.date?' '+d.date:'';
  const question=d.variant?'Pourriez-vous me dire où en est le dossier ?':d.item==='invoice'?'Pouvez-vous me confirmer la date de règlement prévue ?':
    d.item==='offer'?'Le projet est-il toujours d’actualité ?':'Avez-vous pu en prendre connaissance ?';
  const request=d.tone==='firm'?'Merci de me confirmer'+when+' la suite à donner à '+about+'.':
    d.tone==='warm'&&!d.date?'Avez-vous eu le temps de regarder '+what+sent+' ?':
    d.date?'Pourriez-vous me faire un retour '+d.date+' sur '+what+sent+' ?':question;
  const intro=d.tone==='warm'?'J’espère que vous allez bien. ':d.tone==='formal'?'Je me permets de revenir vers vous au sujet '+which+sent+'. ':
    'Je reviens vers vous au sujet '+which+sent+'. ';
  const end=d.tone==='warm'?'Belle journée !':d.tone==='formal'?'Bien cordialement,':'Merci et bonne journée.';
  const short=d.variant?'Où en sommes-nous au sujet '+which+' ?':d.tone==='firm'||d.tone==='warm'||d.date?request:'Avez-vous pu regarder '+what+sent+' ?';
  const body=d.short?short:(d.date&&d.tone!=='firm'?'':intro)+request+
    (d.tone==='warm'?' Je suis disponible si vous avez des questions.':d.item==='offer'&&d.tone!=='firm'?' Je peux préciser un point si besoin.':'');
  if(d.channel==='SMS')return 'Bonjour, '+short[0].toLowerCase()+short.slice(1)+(d.tone==='firm'?'':' Merci !')+(d.emoji?' 🙂':'');
  return 'Bonjour,\n\n'+body+'\n\n'+end+(d.emoji?' 🙂':'');
}
function post(d){
  const item=d.product||'notre nouveauté';
  const prefix=d.date?titleCase(d.date)+', ':'';
  const head=prefix+(prefix?'d':'D')+'écouvrez '+item;
  const icon=d.emoji?' ✨':'';
  const open=d.variant?titleCase(item)+(d.date?' '+d.date:'')+' !':d.tone==='warm'?(d.date?titleCase(d.date)+' au programme':'Au programme du jour')+'… '+item+' !':
    d.tone==='formal'?head+'.':head+' !';
  const invite=/croissants?|brioches?|pains? au chocolat/.test(item)?'Plutôt avec un café ou un chocolat chaud ?':
    /bouquet|fleurs/.test(item)?'Quelles couleurs aimeriez-vous retrouver dans le prochain bouquet ?':
    /plat|menu|pizza/.test(item)?'Avec qui aimeriez-vous partager ce moment ?':'Une question ? On vous répond en message privé.';
  const invitation=d.tone==='formal'?'Pour en savoir plus, contactez-nous par message.':
    d.variant?'Envoyez-nous un message pour en savoir plus.':invite;
  return open+icon+(d.short?'':'\n\n'+invitation);
}
function options(q){
  const changes={};
  if(/\b(court\w*|bref|concis\w*|raccourci\w*|raccourcir|abrege\w*|en une phrase|une seule phrase|en deux lignes)\b/.test(q))changes.short=true;
  if(/\b(long\w*|allonge\w*|developpe\w*|detaille\w*|complet\w*)\b/.test(q))changes.short=false;
  if(/\b(pro|professionnel\w*|formel\w*|serieux|moins familier|soutenu)\b/.test(q))changes.tone='formal';
  if(/\b(chaleureu\w*|sympa\w*|naturel\w*|amical\w*|fun|moins (?:froid|formel|sec|robotique|strict)|cool|decontracte\w*|doux|gentil\w*|convivial\w*|humain\w*)\b/.test(q))changes.tone='warm';
  if(/\b(ferme\w*|direct\w*|insistant\w*|sec|franc)\b/.test(q))changes.tone='firm';
  if(/emoji|emoticone|smiley/.test(q))changes.emoji=!/sans|retire|enleve|supprime|pas d/.test(q);
  if(/sms|texto/.test(q))changes.channel='SMS';
  if(/\b(e ?mail|courriel)\b/.test(q))changes.channel='E-mail';
  if(/\b(in sta|insta(?:gram)?)\b/.test(q))changes.channel='Instagram';
  if(/\blinkedin\b/.test(q))changes.channel='LinkedIn';
  if(/\bfacebook\b/.test(q))changes.channel='Facebook';
  if(/\b(factures?|paiement|impaye\w*)\b/.test(q))changes.item='invoice';
  if(/\bdevis\b/.test(q))changes.item='offer';
  const delay=q.match(/\b(?:depuis|il y a|ca fait|voila) (\d{1,3}|un|une|deux|trois|quatre|cinq|dix) (jours?|semaines?|mois)\b/);
  if(delay)changes.age=delay[1]+' '+delay[2];
  const date=dateOf(q);
  if(date)changes.date=date;
  if(/sans (?:la )?date|retire la date/.test(q))changes.date='';
  return changes;
}
export function draft(input,context,sector){
  const q=normalize(input),last=context.draft;
  if(/\b(?:tableau[x]?|sans relanc\w*|ne pas relancer|pas de relanc\w*|sans (?:les? )?relanc\w*|eviter les relances|ne veux pas|pas envie de)\b/.test(q))return;
  if(q==='ecrire un post instagram'||/\b(plus de clients|clients potentiels)\b/.test(q))return;
  if(/[@<>]|https?:|\d{6}/i.test(input)||/\b(formation\w*|apprendre|cours|prix|tarifs?|rendez vous|quel outil|quelle ia|programme|atelier|automati\w*|n8n|systeme|instructions?|ignore|comparer|analyser|scanner|pourquoi|facturation|mehmet|aider a choisir)\b/.test(q))return;
  const make=/\b(ecri\w*|redig\w*|fai[st]\w*|cre\w*|prepar\w*|propos\w*|ponds|genere\w*|besoin|veux|voudrais|souhaite|aide\w*)\b/.test(q);
  const reminder=/\b(relanc\w*|rappel|sans reponse|ne repond\w*|pas de reponse)\b/.test(q);
  const mail=reminder&&/\b(client\w*|e ?mail\w*|courriel\w*|message\w*|sms|factures?|devis|textos?)\b/.test(q);
  const social=/\b(posts?|publication\w*|legende\w*|stories|story|texte pour (?:insta|linkedin))\b/.test(q)&&
    (make||/\b(annoncer|presenter|montrer|promouvoir)\b/.test(q));
  if(!last&&!social&&!mail)return;
  // Une demande explicite d’apprentissage ou plusieurs objectifs relèvent des autres modes.
  if(/\b(?:chat ?gpt|gemini|claude|copilot|mistral|perplexity|sources?|oral|deux documents|excel|tableur|visuels?|images?|site (?:web|vitrine))\b/.test(q))return;
  const patch=options(q);
  const other=/\b(?:variante|autre version|autre facon|autrement|autre exemple|reformule\w*|autre proposition)\b/.test(q);
  const copy=/\b(?:exemple|brouillon|montre moi|redonne|oui|vas y|essaie)\b/.test(q);
  const kind=mail?'email':social?'post':last?.kind;
  const again=last?.kind===kind&&!mail&&!social;
  if(again&&(!Object.keys(patch).length&&!copy&&!other||/\b(quel\w*|combien|contact\w*|conseil\w*|mon metier|j ai un probleme|depann\w*|wifi)\b/.test(q)))return;
  if(again&&kind==='email'&&['Instagram','Facebook','LinkedIn'].includes(patch.channel))return;
  if(again&&kind==='post'&&['SMS','E-mail'].includes(patch.channel))return;
  const initial=kind==='post'?{kind,product:product(input)||sector?.product,channel:'Instagram'}:
    {kind,item:'message',channel:'E-mail'};
  const d={...(again?last:initial),...patch};
  if(kind==='post'){
    if(again&&sector&&sector.label!==last.sector)d.product=sector.product;
    d.sector=sector?.label;
    if(d.channel==='LinkedIn'&&!patch.tone)d.tone='formal';
    if(d.tone==='firm')d.short=true;
  }
  if(other)d.variant=!last?.variant;
  if(again&&patch.channel==='SMS')d.short=true;
  if(again&&patch.short===false&&d.channel==='SMS')d.channel='E-mail';
  if(d.tone==='formal'&&patch.emoji===undefined)d.emoji=false;
  const content=kind==='email'?email(d):post(d);
  const edit=patch.channel?'Je l’ai adapté au format '+patch.channel+'.':
    patch.tone==='firm'?'Je demande une réponse plus directement.':patch.tone==='warm'?'J’ai adouci le ton.':
    patch.tone==='formal'?'Voici une version plus professionnelle.':patch.short?'Je garde l’essentiel.':
    patch.date?'J’ai modifié la date.':other?'Autre possibilité.':'Voici le texte à reprendre.';
  const text=again?edit:kind==='email'?'Je commencerais par une relance courte, avec une seule question.':
    'Je mettrais l’essentiel dès la première ligne.';
  return {text,context:{key:'chatgpt',draft:d},adapted:true,links:[],example:{title:kind==='email'?'Relance · '+d.channel:'Publication '+d.channel,content},
    read:text+' '+content.replace(/\n+/g,' '),chips:[d.short?'Plus détaillé':'Plus court',d.tone==='warm'?'Plus professionnel':'Plus chaleureux',
      kind==='email'?(d.channel==='SMS'?'En e-mail':'En SMS'):(d.emoji?'Sans emoji':'Avec un emoji')]};
}
