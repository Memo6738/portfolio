// Le contenu est fictif et calculé sur l’appareil. Aucune saisie personnelle.
export const cases = [
  {id:'prompt',label:'Écriture IA',short:'IA',color:'#76f5d6',service:1,key:'chatgpt',
    title:'Guidez l’IA.',lead:'Un artisan propose de façonner un bol. Ajoutez quatre précisions à sa consigne et observez ce qui change dans l’invitation.',
    tip:'Commencez par dire à qui vous écrivez. Un lecteur qui débute a besoin de savoir si l’atelier lui est accessible.',
    advice:'Travaillez une consigne sur un exemple réel, puis vérifiez chaque détail du texte obtenu.'},
  {id:'workflow',label:'Automatisation',short:'n8n',color:'#ff9fac',service:2,key:'n8n',
    title:'Reliez les étapes.',lead:'Deux inscriptions identiques arrivent. Assemblez un scénario n8n qui garde une seule fiche et laisse l’artisan valider la réponse.',
    tip:'Un formulaire déclenche le scénario. Vérifiez ensuite que la demande est nouvelle avant de créer une fiche.',
    advice:'Essayez un atelier n8n sur le filtrage des doublons et la validation humaine des réponses.'},
  {id:'network',label:'Réseau',short:'Réseau',color:'#89d5ff',service:3,key:'network',
    title:'Trouvez la panne.',lead:'La caméra de l’atelier ne répond plus. Le poste accède à Internet et le commutateur fonctionne. Isolez la panne sans interrompre les inscriptions.',
    tip:'Repérez ce qui fonctionne encore. Le seul trajet à examiner pour le moment relie la caméra au commutateur.',
    advice:'Entraînez-vous à isoler une panne sur le schéma réseau de Mehmet, puis à vérifier le retour du service.'},
  {id:'marketing',label:'Marketing',short:'Marketing',color:'#cfb6ff',service:4,key:'web',
    title:'Lancez l’invitation.',lead:'Préparez une publication pour remplir l’atelier. Choisissez votre public, le canal et l’action que vous attendez du lecteur.',
    tip:'Commencez par le public. Un débutant peut hésiter à se lancer, alors qu’un groupe cherche surtout une idée de sortie.',
    advice:'Construisez une campagne avec un message par public et un indicateur relié aux inscriptions.'},
  {id:'quiz',label:'Quiz IA',short:'Quiz',color:'#ffd088',service:1,key:'chatgpt',
    title:'Vérifiez les faits.',lead:'Avant la publication, relisez trois propositions de l’IA. Choisissez ce que vous feriez à la place de l’artisan.',
    tip:'Un texte convaincant peut contenir un détail inventé. Revenez aux informations que l’artisan a confirmées.',
    advice:'Reprenez la vérification des sources, la confidentialité et la relecture avant publication.'}
];

const parts = [
  ['Public','Des adultes débutants','Adresse-toi à des adultes qui n’ont jamais fait de poterie.'],
  ['Lieu et horaire','Haguenau, samedi à 14 h','Indique que l’atelier a lieu à Haguenau samedi à 14 h.'],
  ['Objectif','Une inscription par message','Invite les lecteurs à réserver par message privé.'],
  ['Limites','Aucun tarif à inventer','N’ajoute ni prix ni promotion. Demande-moi les précisions manquantes.']
];
const chain = ['Recevoir le formulaire','Écarter les doublons','Créer une fiche et un brouillon','Faire valider la réponse'];
const linkHints = [
  'Le scénario attend une demande. Quel événement fournit les données de départ ?',
  'Si vous créez déjà une fiche, la deuxième inscription passera aussi. Comparez les identifiants en premier.',
  'La demande est nouvelle. Préparez la fiche et le texte que l’artisan doit relire.',
  'Le brouillon est prêt. Laissez une personne le relire avant tout envoi.'
];
const network = [
  {question:'Quelle vérification faire en premier ?',answers:['Redémarrer le routeur','Vérifier le câble de la caméra','Remplacer le serveur'],
    good:1,why:['Internet fonctionne. Un redémarrage couperait aussi les inscriptions. Examinez la liaison de la caméra.',
    'Le voyant est éteint. La prise du câble est mal enclenchée côté caméra.',
    'Le serveur fonctionne pour les autres appareils. Examinez d’abord la liaison de la caméra.']},
  {question:'La prise est mal enclenchée. Que faire ?',answers:['Rebrancher le câble et vérifier l’image en direct','Déplacer le poste de travail','Attendre le retour d’Internet'],
    good:0,why:['Le voyant se rallume et l’image en direct revient. La caméra est de nouveau accessible.',
    'Le poste est connecté. Intervenez uniquement sur le câble concerné, puis vérifiez l’image.',
    'La connexion Internet fonctionne déjà. Corrigez la liaison locale et testez la caméra.']}
];
const quiz = [
  {question:'Le brouillon annonce « Entrée gratuite ». Le tarif ne figure pas dans le programme. Que garder ?',
    answers:['La gratuité, pour attirer des visiteurs','Le tarif d’un atelier voisin','L’invitation sans mention du prix'],good:2,
    lesson:'Un tarif absent reste inconnu. Retirez la mention et demandez le prix à l’artisan.',topic:'le prix annoncé'},
  {question:'Vous voulez tester une relance. Quelles données utiliser pour cette simulation ?',
    answers:['Un exemple inventé de toutes pièces','Le fichier des participants','Une capture des réservations réelles'],good:0,
    lesson:'Une fiche fictive suffit pour tester la forme du message. Les coordonnées des participants restent privées.',topic:'la confidentialité'},
  {question:'L’IA indique 15 h, mais le programme signé précise 14 h. Quelle est la dernière étape ?',
    answers:['Garder 15 h et programmer la publication','Corriger à 14 h et relire le texte avec le programme','Demander à l’IA de voter entre 14 h et 15 h'],good:1,
    lesson:'Le programme confirmé fait foi. Vérifiez aussi le lieu et la réservation avant de publier.',topic:'l’heure de l’atelier'}
];
const groups = [
  ['Public','Débutants','Groupes d’amis'],
  ['Canal','Instagram','E-mail'],
  ['Objectif','Recevoir un message','Obtenir une inscription']
];

export function start(){
  return {picked:[],step:0,misses:[],wrong:-1,note:'',done:false,before:false,review:false};
}
export function act(id,s,key){
  if(key==='compare'){s.before=!s.before;return;}
  if(id==='workflow'&&key==='test'&&s.done){
    s.test=simulate(!s.test.duplicate);
    s.note=s.test.duplicate?'Le filtre repère la répétition du même numéro. Une seule fiche suffit.':'Cette fois, les numéros sont distincts. Les deux inscriptions doivent être conservées.';
    return;}
  if(s.done && id!=='prompt' && id!=='marketing')return;
  s.wrong=-1;
  if(id==='prompt'){
    if(s.picked.includes(key))s.picked=s.picked.filter(k=>k!==key);
    else s.picked.push(key);
    s.before=false;
    s.done=s.picked.length===4;
    s.note=s.done?'Comparez les deux versions. Le lieu, l’heure et la réservation sont vérifiables. Vous pouvez réutiliser cette consigne.':
      ['Ajoutez le public pour ajuster le niveau de langage.','Précisez le lieu et l’heure pour permettre au lecteur de s’organiser.','Que faut-il faire pour réserver ? Ajoutez une action précise.','Le brouillon invente la gratuité. Indiquez à l’IA de ne proposer aucun prix.'][parts.findIndex((_,i)=>!s.picked.includes(i))];
  }else if(id==='workflow'){
    if(key==='run'){
      if(s.step!==4)return;
      s.done=true;
      s.test=simulate(true);
      s.note='Une seule fiche a été créée. Sans le filtre, l’artisan aurait préparé deux réponses pour la même demande.';
    }else if(key===s.step){
      s.picked.push(key);s.step++;
      s.note=linkHints[s.step]||'Les quatre étapes sont reliées. Lancez le test pour voir comment le scénario traite la deuxième inscription.';
    }else{
      s.wrong=key;s.misses.push(s.step);s.note=linkHints[s.step];
    }
  }else if(id==='marketing'){
    const i=Math.floor(key/2);
    s.picked[i]=key%2;
    s.done=groups.every((_,j)=>s.picked[j]!=null);
    s.note=s.done?(s.picked[2]?'Suivez les inscriptions confirmées. Vérifiez le lien et le formulaire avant de diffuser le message.':'Comptez les demandes reçues, puis les réservations confirmées. Prévoyez une réponse pour les personnes intéressées.'):
      ['Choisissez un public pour adapter la première phrase.','Choisissez un canal pour adapter le format.','Quelle action permettra de mesurer la campagne ?'][groups.findIndex((_,j)=>s.picked[j]==null)];
  }else{
    const isQuiz=id==='quiz',list=isQuiz?quiz:network,q=list[s.step];
    if(key==='advance'){
      if(!s.review)return;
      s.review=false;s.step++;
      s.note=isQuiz?['','Pour un test, choisissez des données que vous pouvez utiliser sans exposer de vraies personnes.','Cherchez la source qui fait autorité pour vérifier une heure.'][s.step]:'Le voyant restera éteint tant que le câble sera mal enclenché.';return;
    }
    if(s.review)return;
    if(key!==q.good){
      s.wrong=key;s.misses.push(s.step);
      s.note=(isQuiz?q.lesson:q.why[key])+' Réessayez.';
    }else{
      s.picked.push(key);
      s.done=s.step===list.length-1;
      s.review=!s.done;
      s.note=isQuiz?q.lesson:q.why[key];
    }
  }
}

function writing(s){
  const has=i=>s.picked.includes(i);
  const draft=(has(0)?'Premiers pas en poterie ? Venez façonner votre premier bol':'Venez à notre atelier de poterie')+
    (has(1)?' samedi à 14 h à Haguenau.':'.')+(has(3)?'':' L’entrée est gratuite !')+(has(2)?' Réservez par message privé.':'');
  const prompt=['Rédige une invitation courte pour un atelier de poterie où chacun façonne un bol.',...parts.filter((_,i)=>has(i)).map(p=>p[2])].join(' ');
  return {question:'Que doit savoir l’IA ?',items:parts.map(([name,detail],key)=>({key,name,detail,on:has(key)})),
    progress:s.picked.length,total:4,heading:s.before?'Version initiale':'Invitation simulée',
    output:s.before?'Venez à notre atelier de poterie. L’entrée est gratuite !':draft,
    flag:s.before||!has(3)?'La gratuité n’est pas confirmée.':'Aucun tarif ajouté.',
    copy:prompt,copyLabel:'Copier la consigne',compare:s.picked.length>0};
}
// Deux entrées en mémoire, une fiche par identifiant et aucun envoi.
function simulate(duplicate){
  const submissions=['A17',duplicate?'A17':'B22'];
  const records=new Map();
  for(const id of submissions){
    if(records.has(id))continue;
    records.set(id,{id,draft:'Bonjour, votre demande pour samedi à 14 h a bien été reçue.'});
  }
  return {duplicate,submissions,records:[...records.values()]};
}
function workflow(s){
  const items=(s.step===4?[0,1,2,3]:[2,0,3,1]).map(key=>({key,name:chain[key],on:s.picked.includes(key),locked:key<s.step,order:key<s.step?key+1:0}));
  return {question:s.step<4?'Quelle est l’étape '+(s.step+1)+' sur 4 ?':'Les quatre étapes sont prêtes.',items,progress:s.step,total:4,
    heading:s.done?'Résultat du test':'Scénario n8n simulé',
    output:s.done?'Demandes '+s.test.submissions.join(' et ')+'. '+(s.test.duplicate?'Le filtre a arrêté le doublon.':'Les deux numéros sont différents.')+' '+s.test.records.length+(s.test.records.length>1?' fiches créées.':' fiche créée.'):
      s.picked.map(i=>chain[i]).join(' → ')||'Deux formulaires arrivent avec le même numéro A17. Construisez le parcours dans l’ordre.',
    flag:s.done?(s.test.duplicate?'1 brouillon à valider.':'2 brouillons à valider.')+' Aucun envoi.':'Aucun service externe connecté.',
    test:s.done?(s.test.duplicate?'Tester deux numéros distincts':'Retester le doublon'):null,
    draft:s.test?.records[0].draft,
    primary:s.step===4&&!s.done?['run','Tester les deux inscriptions']:null};
}
function diagnosis(id,s){
  const isQuiz=id==='quiz',list=isQuiz?quiz:network,q=list[s.step];
  const corrected=new Set(s.misses);
  const missed=[...corrected].map(i=>list[i].topic).join(', ');
  const caption=isQuiz?(s.done?'Bilan du quiz':'Question '+(s.step+1)+' sur 3'):'Diagnostic simulé';
  const notes=isQuiz?['Le programme confirme le lieu et l’heure. Aucun prix n’est indiqué.','Vous testez le texte d’une relance avant de l’utiliser avec de vrais clients.','Le programme indique samedi à 14 h à Haguenau.']:
    ['Le poste et Internet répondent. La caméra reste inaccessible.','Le voyant de la caméra est éteint. Le câble est mal enclenché.'];
  return {question:q.question,items:q.answers.map((name,key)=>({key,name,on:(s.review||s.done)&&q.good===key,locked:s.review||s.done})),
    progress:s.picked.length,total:list.length,heading:caption,output:s.done?(isQuiz?
      (3-corrected.size)+' sur 3 au premier essai. '+(missed?'Reprenez avec Mica les points à vérifier, notamment '+missed+'.':'Vous avez repéré les trois pièges dès le premier essai.'):'L’image en direct est revenue. Les inscriptions ont continué pendant le dépannage.'):
      notes[s.step],flag:isQuiz?'Exemples fictifs à vérifier.':s.done?'Caméra reconnectée.':'Caméra hors ligne.',
    primary:s.review?['advance',isQuiz?'Question suivante':'Réparer la liaison']:null};
}
function marketing(s){
  const [audience,channel,goal]=s.picked;
  const intro=audience==null?'Atelier de poterie':audience?'Une sortie entre amis ? Façonnez vos bols ensemble':'Votre premier bol en argile, même sans expérience';
  const text=intro+' samedi à 14 h à Haguenau.'+(goal==null?'':goal?' Réservez votre place via '+(channel===0?'le lien en bio.':'le formulaire d’inscription.'):(channel===0?' Envoyez-nous un message privé pour réserver.':' Répondez à ce message pour réserver.'));
  const output=channel===1?'Objet — Poterie à Haguenau ce samedi\nBonjour,\n'+text:channel===0?text+'\n#Poterie #Haguenau':text;
  return {question:'Composez votre campagne.',groups:groups.map(([label,...options],i)=>({label,items:options.map((name,k)=>({name,key:i*2+k,on:s.picked[i]===k}))})),
    progress:s.picked.filter(n=>n!=null).length,total:3,heading:channel===1?'Aperçu de l’e-mail':channel===0?'Aperçu Instagram':'Aperçu de la publication',
    output,flag:'Brouillon fictif. Aucune publication en ligne.',copy:s.done?output:null,copyLabel:'Copier le texte'};
}
export function describe(id,s){
  if(id==='prompt')return writing(s);
  if(id==='workflow')return workflow(s);
  if(id==='marketing')return marketing(s);
  return diagnosis(id,s);
}
