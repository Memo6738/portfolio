// Parenthèses de la conversation. Une explication ne vaut jamais acceptation.
import {normalize,names,mentions,outline} from './mica-answers.js?v=conversation-1';

const yes=/^(?:oui|ouais|ok|okay|d accord|ca marche|ca me va|vas y|exactement|oui volontiers|je veux bien|bonne idee|fais ca|oui merci|oui c est ca|bien sur|avec)$/;
const no=/^(?:non|nan|non merci|non pas ca|pas vraiment|autre chose|sans)$/;
const advice=/\b(?:jsp|je (?:ne )?sais pas|aucune idee|j hesite|(?:ton|votre) avis|un conseil|tu ferais quoi|a ma place|tu (?:me )?(?:conseilles|recommandes|proposes)|vous (?:me )?(?:conseillez|recommandez|proposez)|conseille\w* (?:tu|vous|moi)|a toi de (?:voir|choisir)|le mieux|qu est ce que tu ferais|comme tu veux|aide moi a choisir|que choisir)\b/;
const why=/^(?:et |mais |attends? |dis moi |mica )*(?:pk|pq|pourquoi|a quoi (?:ca |cela )?sert|quel (?:interet|rapport)|ca change quoi|qu est ce que ca change)\b/;
const explain=/\b(?:j ?ai (?:pas|rien) (?:compris|pige)|je (?:ne )?(?:comprends|vois) pas|jcomprends pas|c est a dire|ca veut dire quoi|qu est ce que (?:c est|ca veut dire)|comment ca|en clair|plus simplement|plus simple|reformul\w*|expliqu\w*|quelle difference|un exemple|par exemple|concretement|c est quoi)\b/;
const recap=/\b(?:recap\w*|fais (?:moi )?(?:le point|un resume)|resum\w* (?:mon projet|ma demande|ce qu on|ce que|ou on)|(?:tu|vous) (?:as|avez|a|avais) (?:compris quoi|retenu quoi|note quoi)|(?:ce que|qu est ce que|qu est ce qu) (?:tu as|vous avez|t as) (?:compris|retenu|note)|on en (?:est|etait) ou|qu est ce qu on a (?:dit|decide)|tu te souviens|(?:tu peux |peux tu |tu veux bien )?(?:me )?resumer(?: tout ca)?$|ce que tu sais deja)\b/;
const skip=/^(?:(?:on |je |tu peux )?(?:passe|passer|passez|ignore|saute)(?: a)?(?: la| cette)?(?: question| etape| suite| suivante)*|plus tard|peu importe|on verra|suivante?|on passe a la suite)$/;

export const wantsRecap=q=>recap.test(q);
export const wantsAdvice=q=>advice.test(q);

function guidance(slot,f,options){
  const first=options[0],second=options[1];
  const invoice=f.item==='factures';
  const social=f.social&&(!f.multi||f.branch==='social');
  const paid=options.includes('Paiement reçu')&&invoice;
  const full=f.capacity?('Les '+f.capacity+' places sont prises. '):'';
  const ideas={
    block:paid?['Un client règle sa facture entre deux contrôles. Vérifier le paiement juste avant la relance évite de le déranger.','Paiement reçu']:
      ['Si deux lignes portent la même référence, un seul message doit partir. Le contrôle évite un deuxième envoi.','Doublon'],
    review:[social?'Vous voyez la publication avant sa diffusion et pouvez encore la corriger ou l’annuler.':'La validation humaine vous laisse relire et corriger le message avant de donner le feu vert. Un simple brouillon reste en attente.','Validation humaine'],
    capacity:[full+'Une liste d’attente permet de proposer la prochaine place qui se libère, sans confirmer une place de trop.',first],
    source:[invoice?'Le point de départ change la méthode. On doit lire le montant sur un PDF, alors qu’un formulaire le fournit déjà.':
      'Imaginez la dernière demande reçue. Est-elle arrivée dans votre boîte mail, sur un formulaire ou dans un fichier ?'],
    time:[f.follow?'Le délai fixe le moment où vérifier le dossier. Pour un essai, on peut simuler une semaine et vérifier le statut avant toute relance.':
      'Un contrôle chaque matin regroupe les demandes de la veille. À réception, chaque demande est traitée séparément.',second],
    format:['Avec le texte seul, on peut déjà tester si le message est clair. Un visuel peut venir ensuite.',first],
    audience:['Un client a besoin de savoir comment répondre. Un collègue a plutôt besoin de savoir quoi faire. Qui lira le message ?'],
    destination:['En regroupant les valeurs dans un tableau, vous pouvez les vérifier ligne par ligne avant de les utiliser.',first],
    branch:['Je commencerais par le suivi des '+f.item+'. Vous pourrez vérifier que chaque demande est traitée avant de communiquer dessus.',first],
    level:['Avec un essai guidé, on vérifie ensemble chaque geste. Dans le défi, il faut aussi repérer une erreur cachée.',first],
    compare:['Une synthèse fait ressortir les points essentiels. Une comparaison aide à trancher entre plusieurs possibilités.',first],
    channel:['Le bon canal dépend de votre public. Où vos lecteurs réagissent-ils déjà à vos messages ?'],
    priority:['On peut tester une seule étape avant de relier les outils. '+(f.tasks?.length&&first?'Avec '+first+', on commence par '+outline[f.tasks[0]]+'.':''),first],
    clarify:['Pour choisir, repensez à votre dernière journée de travail. Avez-vous passé plus de temps à écrire, à lire ou à recopier des informations ?'],
    goal:['Pensez à la dernière tâche que vous avez dû refaire à la main. Quel résultat auriez-vous voulu obtenir ?'],
    bills:['En repérant la date et le total sur une seule facture, on vérifie la lecture avant de remplir tout le tableau.',first],
    social:['Un texte court permet déjà de vérifier que le lecteur comprend le message. On pourra illustrer ensuite.',first],
    oral:['Un chiffre peut être repris partout et venir d’une seule étude. Remonter aux sources aide à le défendre devant un jury.',second],
    follow:['Avec un statut par demande, vous voyez tout de suite qui a déjà répondu.',second],
    data:['Une ligne de tableau peut venir d’une facture ou de notes prises en réunion. Ce point de départ change la méthode.'],
    documents:['Pour une première lecture, cherchez les idées clés. Si vous devez choisir entre deux documents, comparez les écarts.',first],
    automation:['Prenons une tâche répétitive. À quel moment aimeriez-vous que le travail se fasse tout seul ?'],
    text:['Imaginez le support sur lequel votre lecteur verra le texte. Est-ce un mail, une publication ou un article ?']
  };
  return ideas[slot]||['Ce détail sert à choisir le premier exercice. Vous pouvez aussi dire « passer » pour y revenir plus tard.'];
}

const stops={
  'paiement reçu':'si la facture est réglée','doublon':'en cas de doublon','champ manquant':'si un champ manque',
  'montant incohérent':'si le montant est incohérent','réponse reçue':'si une réponse est arrivée','refus':'en cas de refus'
};
export const exceptions=f=>(f.checks||[f.check]).map(key=>stops[key]).filter(Boolean).join(' ou ');
const audience={'les élèves':'des élèves','mon équipe':'votre équipe','les clients':'vos clients','les prospects':'vos prospects',
  'les parents':'des parents','le public':'le grand public','les adhérents':'vos adhérents'};
const channel=f=>!f.channel?'':f.channel==='par e-mail'?' par e-mail':' sur '+f.channel;

// Les phrases ne reprennent que les paramètres structurés, jamais le texte libre du visiteur.
export function feedback(old,f){
  if(!old)return '';
  if(old.grid&&old.grid!==f.grid&&f.grid)return 'Je remplace '+old.grid+' par '+f.grid+'.';
  if(f.capacity&&f.capacity!==old.capacity)return 'Je corrige la capacité à '+f.capacity+' places.';
  if(f.item&&f.count&&old.count&&f.count!==old.count)return 'Je corrige le volume à '+f.count+' '+f.item+'.';
  if(f.delay&&old.delay!==f.delay)return old.delay?'On passe de '+old.delay+' à '+f.delay+'.':'On attend '+f.delay+' avant de continuer.';
  if(f.check&&(f.check!==old.check||exceptions(f)!==exceptions(old)))return 'On bloque '+(f.follow?'la relance':'l’envoi')+' '+exceptions(f)+'.';
  if(f.capacity&&f.overflow&&f.overflow!==old.overflow)return ({
    'Liste d’attente':'Au-delà de '+f.capacity+' places, on passe sur liste d’attente.',
    'Clôture des inscriptions':'À '+f.capacity+' places, les inscriptions ferment.',
    'Alerte à l’équipe':'Quand c’est complet, votre équipe est prévenue.'
  })[f.overflow];
  if(f.draft&&!old.draft)return 'Seul le brouillon sera préparé.';
  if(f.review===true&&!old.review)return 'Vous gardez le dernier mot avant '+(f.social?'la publication.':'l’envoi.');
  if(f.channel&&f.channel!==old.channel)return 'La diffusion se fera'+channel(f)+'.';
  if(f.audience&&f.tasks.includes('chatgpt')&&old.audience!==f.audience)return 'On adapte le ton pour '+audience[f.audience]+'.';
  if(old.branch!==f.branch&&f.branch)return 'On commence par les '+(f.branch==='social'?'publications':f.item)+'.';
  const removed=f.excluded.filter(x=>!old.excluded?.includes(x));
  if(removed.length)return 'Je retire '+removed.map(x=>names[x]).join(' et ')+' du parcours.';
  return '';
}

function summary(state){
  const f=state.facts||{};
  const details=[];
  if(f.item){
    const quantity=f.count?f.count+' ':'vos ';
    const rhythm=f.frequency&&f.count?(/jour|semaine|mois/.test(f.frequency)?' par ':' chaque ')+f.frequency:'';
    details.push('On travaille sur '+quantity+f.item+rhythm+(f.grid?' dans '+f.grid:'')+'.');
  }else if(state.plan)details.push('Je vous propose de commencer par « '+state.plan.steps[0].title+' ».');
  if(f.capacity)details.push(f.capacity+' places sont prévues.'+(f.overflow?' Ensuite, '+f.overflow.toLowerCase()+'.':''));
  if(f.follow)details.push('On prépare une relance'+(f.delay?' après '+f.delay:'')+'.');
  if(f.social&&(f.channel||f.audience))details.push('Vous voulez publier'+channel(f)+(f.audience?' pour '+audience[f.audience]:'')+'.');
  if(f.check)details.push('On bloque '+(f.follow?'la relance':'l’envoi')+' '+exceptions(f)+'.');
  if(f.draft)details.push('On s’arrête au brouillon.');
  else if(f.review)details.push('Vous validez avant tout envoi.');
  if(f.excluded?.length)details.push('On laisse de côté '+f.excluded.map(k=>names[k]).join(' et ')+'.');
  return details.join(' ')||'Il me manque encore votre objectif. Une tâche du quotidien suffit pour démarrer.';
}

export function pause(state,aside,recommend=''){
  return {...state,detour:true,aside,recommend,retry:false};
}

// Conserver la question et ses choix pendant une parenthèse, y compris au micro.
export function interpret(state,raw,options){
  if(!state||state.id==='goal')return {input:raw};
  const q=normalize(raw).replace(/^(?:dis |hey )?mi[ck]a /,'').replace(/ (?:stp|svp|s il te plait|s il vous plait)$/,'');
  const slot=state.slot||state.id;
  const aside=(text,choice)=>({hold:pause(state,text,choice)});
  if(options.some(label=>normalize(label)===q))return {input:raw};
  if(recap.test(q))return aside(summary(state));
  if(/^(?:repete|redis|encore une fois|tu peux repeter|reprendre mon projet|on reprend|reprenons)$/.test(q))return {hold:{...state,detour:true}};
  if(skip.test(q))return {skip:true,input:'Passer'};
  if(slot==='format'&&/^(?:les deux|pourquoi pas)$/.test(q))return {input:'Avec un visuel'};
  if(yes.test(q)||no.test(q)){
    if(state.recommend)return yes.test(q)?{input:state.recommend}:aside('On laisse cette idée de côté. Vous pouvez choisir une autre réponse.');
    if(slot==='format')return {input:options[Number(yes.test(q))]};
    if(slot!=='oral'&&options.length>1){
      return aside('Pour être sûr de vous suivre, dites par exemple « la première » ou « la deuxième ».');
    }
  }
  if(advice.test(q)||why.test(q)||explain.test(q)||slot==='capacity'&&/^et si .*complet/.test(q)){
    const tool=mentions(q)[0];
    if(tool&&(why.test(q)||explain.test(q))){
      const step=state.plan?.steps.find(s=>s.tool===tool);
      return aside(names[tool]+' peut vous aider à '+outline[tool]+'.'+(step?' '+step.action:''));
    }
    if(/validation humaine|valider a la main/.test(q)&&explain.test(q))return aside(guidance('review',state.facts||{},[])[0]);
    if(/brouillon/.test(q)&&explain.test(q))return aside('Le message est préparé pour que vous puissiez le relire. Rien ne part automatiquement.');
    const [reason,choice]=guidance(slot,state.facts||{},options);
    if(advice.test(q)&&choice&&options.includes(choice)){
      if(reason===state.aside)return aside('',choice);
      return aside(reason,choice);
    }
    if(reason===state.aside&&slot==='block'&&state.facts?.item==='factures'){
      return aside('Essayez avec deux factures, dont une déjà réglée. Seule la facture en attente devrait produire un brouillon.');
    }
    return aside(reason);
  }
  return {input:raw};
}

export function followUp(state,defaultQuestion=''){
  if(state.recommend)return ({
    capacity:state.recommend==='Liste d’attente'?'On ouvre une liste d’attente ?':'',
    block:state.recommend==='Paiement reçu'?'On vérifie le paiement avant de relancer ?':'On bloque les doublons ?',
    review:'Vous voulez valider chaque envoi ?',
    time:state.facts?.follow?'On essaie avec un délai de sept jours ?':'On fait le point chaque matin ?',
    social:'On commence par le texte seul ?',
    format:'On commence par le texte seul ?',
    bills:'On essaie de lire une première facture ?',
    oral:'On vérifie les sources ensemble ?',
    documents:'On commence par un résumé ?',
    follow:'On prépare le tableau de suivi ?',
    level:'On commence par un essai guidé ?'
  })[state.slot||state.id]||'On part sur «\u00a0'+state.recommend+'\u00a0» ?';
  if(state.detour&&state.aside?.endsWith('?'))return '';
  if(state.detour&&state.aside&&!state.generated){
    const short={capacity:'Que fait-on quand c’est complet ?',block:state.facts?.follow?'Quand faut-il éviter de relancer ?':'Quand faut-il bloquer l’envoi ?',review:'Quel contrôle préférez-vous ?',time:state.facts?.follow?'Quel délai vous conviendrait ?':'Quand faut-il démarrer ?',level:'Un premier essai ou un défi ?',format:'On ajoute une image ?',audience:'À qui est-ce destiné ?'};
    if(short[state.slot])return short[state.slot];
  }
  return state.question||defaultQuestion;
}

export function asSpeech(state,defaultQuestion){
  const parts=[state.aside,followUp(state,defaultQuestion)];
  return parts.filter(Boolean).join(' ');
}
