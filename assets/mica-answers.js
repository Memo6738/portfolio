import model from './mica-model.js';

export const tools=['chatgpt','claude','gemini','mistral','perplexity','copilot','n8n'];
export const names={chatgpt:'ChatGPT',claude:'Claude',gemini:'Gemini',mistral:'Mistral',perplexity:'Perplexity',copilot:'Microsoft Copilot',n8n:'n8n',network:'Informatique et réseau',web:'Web et marketing',business:'Apport d’affaires',training:'Formation IA',auto:'Automatisation'};
export const outline={
  chatgpt:'rédiger, structurer une idée, analyser un tableau et répéter un entretien',
  claude:'comparer des documents, retravailler un texte et comprendre du code',
  gemini:'combiner texte, images et son pour préparer un support visuel ou un oral',
  mistral:'extraire du texte de documents numérisés, le structurer et s’initier au code',
  perplexity:'faire une veille, comparer les sources et vérifier les informations',
  copilot:'travailler sur les documents, les tableaux, les présentations et les comptes rendus de réunion',
  n8n:'relier des applications, automatiser un suivi et garder la main sur les validations'
};
export const descriptions={
  training:'Mehmet part d’une tâche que vous voulez maîtriser. Vous la réalisez ensemble, puis vous la refaites avec vos propres exemples.',
  auto:'Mehmet relie vos outils avec n8n. Une nouvelle demande peut par exemple alimenter votre tableau de suivi et préparer une réponse que vous validez avant l’envoi.',
  network:'Mehmet dépanne les postes informatiques et installe des serveurs, des réseaux Wi-Fi et des caméras IP. Il peut aussi vous apprendre à isoler une panne.',
  web:'Mehmet crée des sites vitrines et des identités visuelles. Il peut aussi vous accompagner sur les contenus et la gestion de vos réseaux sociaux.',
  business:'Mehmet clarifie votre besoin et vous met en relation avec un professionnel de son réseau lorsque son expertise correspond à votre projet.'
};
const services=Object.keys(descriptions);
export const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const stop=new Set([...model.stop,...'rendez vous gratuit gratuite combien coute cout tarifs budget formation formations atelier ateliers dure duree voir notre nos cette renseignement comment interessant interessent informations votre ses tes ses son fait fait fait proposent propose t il conseiller donner exemple concret propose proposes activite specialite cree voudrais peux connais conseillez pose oui peu pour demande compte dis lieu donne moi propre quand faire connaitre temps choix bonjour merci tarif prestation parcours fait vie reste travaille nom position contacter appeler numero renseignements' .split(' ')]);
const dict=new Map(model.keys.map((f,i)=>[f,i]));
function weights([scale,data]){
  return Float32Array.from(new Int8Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer),w=>w*scale);
}
const W=weights(model.a),V=weights(model.b);
const tokens=text=>normalize(text).split(' ').filter(z=>z.length>1&&!stop.has(z));
function fragments(word){
  const z='^'+word+'$';
  return Array.from({length:word.length},(_,i)=>z.slice(i,i+3));
}
// Inférence locale sur les mots et les groupes de trois caractères appris.
export function classify(input){
  const vector=new Map();
  let total=0,known=0;
  for(const w of tokens(input)){
    const parts=fragments(w);
    total+=parts.length;
    const matches=parts.filter(s=>dict.has(s));
    if(!dict.has('='+w)&&matches.length<Math.max(4,.81*parts.length))continue;
    known+=matches.length;
    for(const f of matches)vector.set(dict.get(f),1);
    if(dict.has('='+w))vector.set(dict.get('='+w),1.8);
  }
  const neurons=new Float32Array(model.hidden);
  let length=0;
  for(const [i,value] of vector){
    length+=value*value;
    for(let k=0;k<neurons.length;k++)neurons[k]+=W[i*neurons.length+k]*value;
  }
  const result=model.topics.map((key,i)=>{
    let score=0;
    for(let j=0;j<neurons.length;j++)score+=Math.tanh(neurons[j]/Math.sqrt(length||1))*V[j*model.topics.length+i];
    return {key,score};
  }).sort((a,b)=>b.score-a.score);
  const confidence=1/result.reduce((sum,o)=>sum+Math.exp(o.score-result[0].score),0);
  const ok=known>=3&&confidence>.64&&result[0].key!=='general'&&(known/total>.27||confidence>.94);
  return {key:ok?result[0].key:'',confidence};
}
export function mentions(q){
  const variants={
    chatgpt:/\b(chat ?gpt|gpt|chat ?gtp|chagpt|chatgbt|chatgpt[0-9]+|open ?ai)\b/,
    claude:/\b(claude?|anthropic)\b/,gemini:/\bg[eai]mini\b/,
    mistral:/\bmistral\b/,perplexity:/\bperplexit[ye]|perplexitiy\b/,
    copilot:/\b(co ?pilote?|microsoft 365)\b/,n8n:/\bn ?8 ?n\b/
  };
  return tools.filter(k=>variants[k].test(q)).sort((a,b)=>q.search(variants[a])-q.search(variants[b]));
}
const route=(key)=>tools.includes(key)?'formations/'+key+'/':('#s'+(1+services.indexOf(key)));
export const card=key=>[tools.includes(key)?'Formation '+names[key]:names[key],route(key)];
const contact=['Contacter Mehmet','#contact'];
export const quote=k=>['Demander un devis',tools.includes(k)?route(k)+'#demande':'#contact',k];
const ask=['Quelle formation choisir ?','Quels services ?','Comment le contacter ?'];
const next=['Un exemple concret ?','Quel tarif ?','Quelles autres formations ?'];
const displayName=k=>tools.includes(k)?'la formation '+names[k]:names[k]?'la prestation « '+names[k]+' »':'votre projet';
const topicChoices=['Automatiser mes tâches','Écrire de meilleurs textes','Analyser un tableau','Vérifier des sources'];
function courseMatch(key,q,previous){
  const info=model.catalogue[key];
  const options=info.uses.concat(info.audiences.map(a=>[a[1],a[2]]));
  const terms=tokens(q).filter(s=>!mentions(s).length&&s.length>2);
  const scores=options.map(([title,text],i)=>{
    const a=normalize(title),b=normalize(text);
    const score=terms.reduce((s,w)=>{
      const x=w.replace(/s$/,'');
      return s+(a.includes(x)?3:b.includes(x)?1:0);
    },0);
    return {i,score};
  }).sort((a,b)=>b.score-a.score);
  return scores[0].score?scores[0].i:previous;
}


// Le classifieur choisit le sujet. Les faits et les liens viennent exclusivement du portfolio.
export function answer(input,context={}){
  const q=normalize(input);
  const hits=mentions(q);
  const match=classify(q).key;
  const wantsLesson=/\b(apprendre|formation[s]?|former|formateur|apprend|apprends|enseigne|cours|ateliers?|tuto|initiation|debuter|apprentissage|outil|quelle ia)\b/.test(q);
  const automatic=/automati|relance|workflow|sans ressaisie|relier mes outils/.test(q);
  const practical=/\b(exemple|exemples|exercice|exercices|cas pratique|concret|concretement|demo|pratique|montre moi|mise en situation)\b/.test(q);
  const price=/\b(prix|tarif\w*|tari[fv]|coute\w*|cout|combien|budget|gratuit\w*|payant\w*|financement|cher|chere|euros?)\b/.test(q);
  const length=/\b(duree|dure|durent|combien de (temps|jours|seances|heures|minutes)|temps faut|delais?|en combien de temps)\b/.test(q);
  const prev=Object.hasOwn(names,context.key)?context.key:'';
  const comparing=/compar|analys|verifi|relire|resum|extraire/.test(q);
  const documents=comparing&&/\b(devis|offres|factures?|contrats?|documents?)\b/.test(q);
  let key=hits[0]||match;
  if(!hits.length){
    if(/\b(reseaux? sociaux|reseau social|(?:mon |notre |un )?site(?: (internet|vitrine|web))?|marketing|instagram|tiktok|site pour|logo)\b/.test(q))key='web';
    else if(/\b(wifi|wi fi|depann\w*|cameras?|ordinateurs?|pc|reseau local|serveurs?|panne|routeur)\b/.test(q))key='network';
    else if(/apporteur|apport d affaire|mise en relation|prestataire/.test(q))key='business';
    else if(automatic)key='n8n';
    else if(/\b(excel|outlook|microsoft|word|powerpoint|bureautique)\b/.test(q))key='copilot';
    else if(/\b(veille|sources?|bibliographie)\b/.test(q))key='perplexity';
    else if(/\b(prompts?|prompting)\b/.test(q))key='chatgpt';
    if(documents&&!automatic)key=/facture|scann|numeris/.test(q)?'mistral':'claude';
    if(/\b(oral|diaporama|expose|soutenance)\b/.test(q)&&!/powerpoint/.test(q))key='gemini';
    if(!automatic&&/\b(embauche|fiche de poste|offre d emploi|annonce de recrutement)\b/.test(q))key='chatgpt';
    if(!automatic&&/\b(publier|publication|contenu|post[s]?|publication[s]?|legendes?|newsletter|insta|reel|story)\b/.test(q)&&/\b(faire|publier|ecrire|preparer|creer|rediger|composer|apprendre|generer|brouillon|exemple|prompt|ia|atelier)\b/.test(q))key='chatgpt';
    if(key==='n8n'&&context.key!=='training'&&!wantsLesson&&!/quel (outil|logiciel)/.test(q))key='auto';
    if(key==='web'&&wantsLesson&&/publier|posts?|publications?|ecrire|rediger|contenus?/.test(q))key='chatgpt';
  }
  if(!hits.length&&/\b(meteo|blague|capitales?|recette|sport|football|temperature)\b|quel temps|ignore (toutes|les)|prompt systeme/.test(q))key='';
  if(!hits.length&&/^(quelle (ia|formation)|quel outil|aide moi a choisir|comment choisir)( me| tu| je| un| une| l| ia| d| conseilles| conseillez| recommandes| recommandez| conseille| choisir| formation| pour moi| utiliser)*$/.test(q))key='';
  if(!hits.length&&/^(un |quel |un autre )?(exemple|exemples|programme|tarif|prix|devis|cas pratique|exercice|duree|detail|autre exemple)( concret| concrets)?$/.test(q))key='';
  if(!hits.length&&/\b(visuels?|affiches?|photo|images?)\b/.test(q)&&/ia|formation|appren/.test(q))key='gemini';
  if(!hits.length&&/^(les |vos |tes |et pour les )?reseaux?$/.test(q))key='';
  if(!hits.length&&/^(voir |toutes |les |vos |tes |autres )?formations?( ia)?$/.test(q))key='';
  if(!hits.length&&/^(un |quel |le |la |ton |son |tes |les )?(parcours|experience|rendez vous|activite|contact|service|services|specialite|formation|horaire|nom|numero|email)$/.test(q))key='';
  if(!hits.length&&/\b(rendez vous|rdv|gratuit|disponibilite|tarif|prix|devis|duree|combien|dispo)\b/.test(q)&&!automatic&&!/\b(site|web|reseau|wifi|pc|depannage|serveur|informatique|marketing|camera|affaires|logo|prestataire|instagram)\b/.test(q))key='';
  if(!hits.length&&/^(je suis |pour |et pour )?(un |une |les |des )?(restaurateur|restauratrice|commercant|artisan|artisanat|etudiant|etudiante|professionnel|particulier|entreprise|independant|lyceen|lyceenne|professionnels|particuliers|commercants|etudiants)$/.test(q))key='';
  if(!hits.length&&prev&&/^(?:(?:et |oui |plutot |alors |sinon )*)(?:un autre|un exemple|plus court|plus simple|plus concret|une variante|une autre|encore|le prompt|donne moi le prompt|pour mon |pour ma |pour un |pour une |pour mes )/.test(q)&&!/site web|wifi|automati|tableau|ordinateur/.test(q))key=prev;
  const specific=key;
  if(!key)key=prev;
  const respond=(text,links=[],chips=ask,focus=key,extra={})=>({text,links,chips,context:{key:focus,...extra}});
  const action=key?[card(key),quote(key)]:[contact];
  const courseList=()=>respond('Mehmet propose sept formations personnalisées. Sélectionnez un outil pour voir le programme, ou dites-moi ce que vous souhaitez faire au quotidien.',tools.map(card),['Quelle formation choisir ?','Je débute en IA','Quel tarif ?'],'training');
  if(/\b(meteo|football|sport|recette|temperature|politique|bitcoin|blague)\b|quel temps|ignore (toutes|les)|prompt systeme/.test(q))
    return respond('Je réponds aux questions sur le travail de Mehmet. Si vous avez un projet, dites-moi ce que vous souhaitez faire.',[],ask,prev);
  if(!hits.length&&/\b(photoshop|illustrator|canva|midjourney|deepseek|grok|make|zapier|stable diffusion|notion|wordpress|chatbot|flux|power bi)\b/.test(q)&&wantsLesson)
    return respond('Je ne trouve pas de formation dédiée à cet outil dans le catalogue. Décrivez votre besoin à Mehmet pour savoir s’il peut adapter un atelier.',[contact],['Voir les formations','Quelle formation choisir ?'],prev);
  if(!hits.length&&/\b(e commerce|boutique en ligne|vente en ligne|site marchand|paiement en ligne|referencement|seo)\b/.test(q))
    return respond('Mehmet réalise des sites vitrines et accompagne la communication digitale. Pour une boutique en ligne ou une demande plus spécifique, il pourra confirmer ce qui est possible après avoir étudié votre projet.',[card('web'),quote('web')],['Quels services ?','Contacter Mehmet'],'web');
  if(!hits.length&&/^(les |vos |tes |et pour les )?reseaux?$/.test(q))return respond('Vous parlez du réseau informatique ou des réseaux sociaux ?',[],['Réseau informatique','Réseaux sociaux'],prev);
  if(!q||/^(salut|bonjour|bonsoir|hello|coucou|hey|bonjour mica|salut mica|bonjour mehmet|ca va|salut ca va)$/.test(q))
    return respond('Bonjour ! Je suis Mica, l’assistant de Mehmet. Quel projet ou quelle compétence avez-vous en tête ?');
  if(/^(merci|super merci|merci beaucoup|merci mica|top|cool|parfait|genial|ok merci|au revoir|bye)( .*)?$/.test(q)&&q.split(' ').length<=4)
    return respond('Avec plaisir ! Vous pouvez aussi décrire votre objectif directement à Mehmet.',[contact],['Une autre formation','Voir les services']);
  if(/ton prenom|ton nom|tu t appelles|qui (es tu|etes vous|t es)|comment tu t appelles|tu es (un robot|une ia|qui)|tes capacites|qui est mica|comment tu fonctionnes|que peux tu faire|tu sais faire quoi/.test(q)&&!q.includes('mehmet'))
    return respond('Je suis Mica, l’assistant IA du portfolio. Je peux comparer les formations, illustrer un service et vous orienter vers Mehmet. Je travaille ici, dans votre navigateur, à partir de ses pages.');
  if(/confidentialite|donnees personnelles|conserves tu|gardes tu|historique|conversation privee/.test(q))
    return respond('Les questions restent dans votre navigateur. Seul le sujet de la discussion peut suivre votre visite dans cet onglet. Le formulaire de contact est séparé et vous choisissez ce que vous y envoyez.',[],ask);
  if(/\b(cpf|diplom\w*|certifi\w*|opco|rembours\w*|eligib\w*)\b/.test(q))
    return respond('Le portfolio ne précise pas les certifications délivrées ni les modalités de financement. Demandez confirmation à Mehmet avant de vous inscrire.',[quote(key)],['Quel tarif ?','Quelles formations ?']);
  if(/\b(cv|curriculum|recrut\w*|parcours|experience|diplomes|alternance|etudes)\b/.test(q)&&!(/offre d emploi|annonce|fiche de poste|embauch/.test(q)&&/rediger|ecrire|preparer|creer/.test(q)))
    return respond('Mehmet est freelance depuis 2022 et technicien informatique chez Netz Informatique à Haguenau. Après un BTS SIO, il a poursuivi en licence AIS en alternance.',[['Voir son parcours','#apropos'],['Consulter le CV','cv.pdf']],['Quels services ?','Contacter Mehmet']);
  if(/^(?:il est formateur|est ce qu il est formateur|mehmet est (?:il )?formateur|c est un formateur|il donne des cours|il forme a quoi)$/.test(q))
    return respond('Oui, Mehmet forme à l’intelligence artificielle. Il vous montre une tâche, vous la reproduisez avec vos propres exemples et vous vérifiez ensemble le résultat.',[['Voir les formations','#formations']],['Essayer un atelier','Quelle formation choisir ?','Quel tarif ?'],'training');
  if(/\b(qui est|presente moi|parle moi de) (mehmet|aslan|le formateur)|\bprofil de mehmet\b/.test(q))
    return respond('Mehmet Can Aslan est formateur en IA et technicien informatique en Alsace. Il accompagne ses clients sur leurs outils, de la création d’un site au dépannage d’un réseau.',[['Son parcours','#apropos'],contact]);
  if(/\b(langues?|turc|turque|anglais|parle t il)\b/.test(q)&&!hits.length&&!/tradu|redig|apprendre/.test(q))
    return respond('Mehmet parle français et turc. Son niveau d’anglais est B1. Pour un atelier dans une langue précise, confirmez-la avec lui.',[contact]);
  if(/quel endroit|presentiel|a distance|distanciel|visio|formation\w* en ligne|cours en ligne|deplac|domicile|localis|ou (etes|est|se trouve|travaille|intervient|habite|sont|se passe|se deroule)|ville|adresse physique|alsace|strasbourg|haguenau|bischwiller/.test(q)&&!automatic&&!/site|inscription|ou est (le|la) (cv|radar|formulaire)/.test(q))
    return respond('Mehmet est basé à Bischwiller, en Alsace. Pour savoir si un déplacement ou une séance à distance est possible, indiquez-lui votre ville et le format souhaité.',[contact],['Quel tarif ?','Comment se déroule un atelier ?']);
  if(/\b(disponib\w*|dispo\w*|reserver|inscrire|inscription|date[s]?|quand|agenda|creneau\w*|rendez vous|rdv|horaires?)\b/.test(q)&&!automatic&&!/inscriptions|gerer|publication/.test(q))
    return respond('Je n’ai pas accès à son agenda. Envoyez à Mehmet votre objectif et vos créneaux préférés. Il vous répondra pour convenir des détails.',[quote(key)],['Quelle durée ?','Quel tarif ?']);
  if(length||price||(!documents&&!automatic&&!hits.includes('n8n')&&/\b(devis|estimation|chiffrage)\b/.test(q))||/^((un|le|demander un) )?devis$/.test(q)){
    let subject=specific||prev;
    if(specific&&services.includes(specific))subject=specific;
    if(!specific&&/formation/.test(q)&&!tools.includes(prev))subject='training';
    const intro=length?'La durée dépend de votre objectif et de votre niveau.':'Mehmet travaille sur devis. Aucun tarif fixe n’est affiché.';
    const detail=tools.includes(subject)||subject==='training'?'Pour '+displayName(subject)+', indiquez ce que vous voulez apprendre et votre expérience. Mehmet vous proposera un contenu, une durée et un tarif avant toute réservation.':'Pour '+displayName(subject)+', précisez votre besoin, ce qui existe déjà et le délai souhaité. Mehmet pourra vous proposer un chiffrage.';
    return respond(intro+' '+detail,[quote(subject)],['Contacter Mehmet','Quelles formations ?'],subject);
  }
  if(/\b(contact\w*|joindre|numero|telephone|appeler|mail de mehmet|adresse (?:e )?mail|son mail|ton mail|ton email|son email|coordonnees|ecrire a mehmet|linkedin de mehmet|contacter)\b/.test(q)&&!automatic&&!/gestion de contacts|mes contacts|mise en contact/.test(q))
    return respond('Vous pouvez appeler Mehmet ou lui écrire. Je vous ai mis le lien vers ses coordonnées juste ici.',[contact,['Son profil','#apropos']],['Demander un devis','Voir ses services']);
  if(hits.length>=2){
    const comparison=hits.slice(0,3);
    return respond(comparison.map(k=>names[k]+' pour '+outline[k]+'.').join('\n\n'),comparison.map(card),['Quel tarif ?',...comparison.slice(0,2).map(k=>'Un exemple avec '+names[k]+' ?')],comparison[0]);
  }
  if(!hits.length&&!specific&&/^(qui|comment|qu est ce que|que|quoi|tu|elle|il|quelle|votre|ton|son|tes|ses).*(sp[eé]cialit|activite|tu fais|fais quoi|il fait|proposez vous|tu proposes|proposes tu|service tu)/.test(q)&&!wantsLesson)
    return respond('Mehmet est formateur IA et technicien informatique freelance. Il peut vous former ou réaliser une prestation avec vous.',services.map(card),['Voir les formations','Demander un devis'],'');
  if(!hits.length&&/\b(service|quels services|quels sont (tes|ses|vos) services|prestations|services|offres|domaines|metiers)\b|propos\w* quoi|que (fait|propose) mehmet|tu fais quoi|ton activite|votre activite|que fais tu|quoi comme service/.test(q)&&(!specific||q.split(' ').length<=4)&&!wantsLesson)
    return respond('Mehmet forme à l’IA, automatise des tâches, dépanne et installe des réseaux, crée des sites et accompagne la communication digitale. Il peut aussi vous mettre en relation avec un prestataire.',services.map(card),['Voir les formations','Demander un devis'],'');
  if(!hits.length&&/\b(autre formation|autres formations|quelles formations|vos formations|tes formations|ses formations|les formations|liste des formations|toutes les formations|voir les formations|formations|outils disponibles|quels outils|catalogue)\b/.test(q)&&!specific&&!/choisir|debut|conseil|recommand|exemple|deroul/.test(q))return courseList();
  if(!hits.length&&/\b(realisations?|projets? precedents|portfolio|clients precedents)\b/.test(q)&&!wantsLesson)
    return respond('Vous pouvez essayer le simulateur réseau et manipuler les objets 3D de ce portfolio. Pour des références de projets clients, le plus simple est de les demander directement à Mehmet.',[['Essayer le simulateur','#reseau'],contact],ask,prev);
  if(!hits.length&&/radar/.test(q))return respond('Le radar donne accès aux sept formations. Sélectionnez un logo pour découvrir l’outil et ouvrir sa fiche.',[['Explorer le radar','#formations']],['Voir les formations','Quelle formation choisir ?']);
  if(!hits.length&&/diagnostic|simulateur|simulation|essayer le reseau|tester le reseau/.test(q))
    return respond('Dans le simulateur, ouvrez un site, coupez Internet, puis essayez le fichier partagé. Vous verrez pourquoi le réseau local peut encore fonctionner.',[['Essayer le simulateur','#reseau'],card('network')],['Dépannage informatique','Demander un devis'],'network');
  if(!specific&&/comment se (passe|deroule)|deroulement|pedagogie|methode de formation|format des ateliers/.test(q))
    return respond(descriptions.training+' Le contenu et la durée sont convenus avec vous.',action,['Un exemple concret ?','Je débute','Quel tarif ?'],key||'training');
  if(!hits.length&&/meilleure formation|formation (?:adaptee |faite )?pour moi|quelle formation me|quel outil me/.test(q))
    return respond('Qu’aimeriez-vous réussir à faire seul après l’atelier ?',[],topicChoices,'training');
  if(!specific&&/quelle (formation|ia)|choisir|conseill\w*|recommand\w*|je sais pas|aide moi a choisir|aide moi a decider|orienter|quel outil/.test(q))
    return respond('Partons d’une tâche que vous voulez savoir faire seul. Par exemple, voulez-vous rédiger plus vite, comparer des documents ou relier plusieurs applications ?',[],topicChoices,'training');
  if(!specific&&/^(formation|formation ia|cours|cours ia|atelier ia|apprendre l ia|formations ia|les cours)$/.test(q))return courseList();

  if(!hits.length&&/\b(par ou commencer|je commence|debuter en ia)\b/.test(q)&&!specific)
    return respond('Pour une première séance, prenez une tâche simple, comme rédiger un e-mail. Avec ChatGPT, vous pouvez travailler la consigne puis vérifier et améliorer la réponse avec Mehmet.',[card('chatgpt')],['Un exemple concret ?','Quelle formation choisir ?'],'chatgpt');
  const level=/debut|prerequis|niveau|sans experience|jamais utilise|novice|pour tous|premiers pas|rien en ia|part\w* de zero/.test(q);
  if(level||/je ne connais pas/.test(q)){
    const course=tools.includes(key)?key:'chatgpt';
    return respond('Mehmet adapte l’atelier à votre niveau. Pour débuter avec '+names[course]+', on peut partir de cet exercice.\n\n'+model.catalogue[course].uses[0][1],[card(course),quote(course)],next,course);
  }
  if(/\b(entreprise|equipe|groupe|particuliers?|ecole|association)\b/.test(q)&&!specific&&!practical)
    return respond('Pour adapter un atelier, précisez qui participera, le niveau de départ et une tâche que chacun doit savoir refaire. Mehmet pourra confirmer le format et le nombre de places.',[quote(key||'training')],['Quelle formation choisir ?','Quel tarif ?']);
  const continuation=practical||/^(et )?(oui|ok|ensuite|explique|explique moi|pour moi|comment|et apres|plus|continue|et sinon)$|dis m en plus|en savoir plus|ca consiste|en detail|programme|d autre|autre cas|autre usage|autre exemple|ca marche|plus de detail|que faire avec/.test(q);
  if(!specific&&!continuation){
    if(wantsLesson&&/formation|atelier|cours/.test(q))return courseList();
    return respond('Je n’ai pas trouvé de réponse fiable dans le portfolio. Je peux vous aider à choisir une formation ou un service. Quelle tâche aimeriez-vous réaliser ?',[contact],ask,prev);
  }
  if(!key&&!practical)return respond('Je peux vous donner des exemples concrets d’ateliers ou vous orienter vers un service. Par quoi aimeriez-vous commencer ?',[],ask,'');
  if(!key||key==='training')key='chatgpt';
  if(practical&&key==='auto')key='n8n';
  if(tools.includes(key)){
    const data=model.catalogue[key];
    let use=courseMatch(key,q,prev===key?(context.use??0):0);
    if(prev===key&&/autre|encore|sinon|continue/.test(q))use=((context.use??0)+1)%data.uses.length;
    const cases=data.uses.concat(data.audiences.map(a=>[a[1],a[2]]));
    const [label,example]=cases[use]||cases[0];
    const actions=[card(key),quote(key)];
    if(/programme|qu apprend|apprendre quoi|au menu|contenu de|objectifs|qu est ce (qu on|que je) (apprend|vais apprendre)|que vais je apprendre|plan de formation|qu aborde/.test(q)){
      return respond('Voici les thèmes proposés pour '+names[key]+'. Mehmet les adapte à votre objectif.\n\n'+data.uses.map(use=>'• '+use[0]).join('\n'),actions,next,key);
    }
    if(practical&&!/autre|encore/.test(q)&&(!context.sample||prev!==key)){
      const text='Exemple d’atelier '+names[key]+' — '+data.sample+'.\n\n'+data.steps.map(([_,s],i)=>(i+1)+'. '+s).join('\n')+'\n\n'+data.check;
      return respond(text,actions,['Un autre exemple','Quel tarif ?'],key,{sample:true,use});
    }
    const intro=prev===key&&continuation?label+'.':'Je vous propose '+names[key]+' pour '+outline[key]+'.';
    return respond(intro+'\n\n'+example,actions,next,key,{use});
  }
  if(key==='network')return respond(descriptions.network,[['Tester le réseau','#reseau'],card(key)],['Essayer un diagnostic','Demander un devis'],key);
  if(key==='auto')return respond(descriptions.auto,[card('auto'),card('n8n')],['Je veux apprendre n8n','Quel tarif ?'],key);
  return respond(descriptions[key],action,['Contacter Mehmet','Voir les formations'],key);
}
// Les tours oraux courts s'appuient sur les mêmes fiches et les mêmes liens.
export const conversationLines={
  chatgptDemo:'Imaginez que vous organisez un concert. Avec ChatGPT, vous préparez une invitation et un rappel. Ensuite, vous vérifiez ensemble les dates et le lieu.',
  claudeDemo:'Imaginez deux devis pour votre site. Vous demandez à Claude de comparer les délais et la maintenance. Et surtout, de vous montrer où il a trouvé chaque information.',
  geminiDemo:'Prenez une affiche de concert. Demandez à Gemini de préparer une annonce, puis de signaler les informations qui manquent. Vous vérifiez le résultat sur l’affiche.',
  mistralDemo:'Prenez la notice d’une imprimante. Avec Mistral, vous transformez les consignes en étapes simples, puis vous vérifiez qu’aucun avertissement n’a disparu.',
  perplexityDemo:'Imaginez que vous cherchez une salle pour douze personnes. Vous demandez à Perplexity de comparer deux lieux, puis vous vérifiez les capacités sur leurs sites.',
  copilotDemo:'Après une réunion, vous demandez à Copilot de résumer qui fait quoi, et pour quand. Puis vous vérifiez que les idées en discussion restent bien séparées des décisions.',
  n8nDemo:'Imaginez un formulaire d’inscription. Avec n8n, chaque réponse arrive dans votre tableau. Ensuite, vous testez deux fois la même inscription pour vérifier qu’elle ne crée pas de doublon.',
  hello:'Bonjour ! Je vous écoute. Qu’est-ce que vous aimeriez apprendre ou réaliser ?',
  hear:'Oui, je vous entends ! De quoi voulez-vous parler ?',
  thanks:'Avec plaisir ! Vous avez une autre question ?',
  bye:'À bientôt, et bonne visite !',
  choose:'Mehmet propose sept formations. Vous voudriez plutôt écrire, analyser des documents ou automatiser une tâche ?',
  clarify:'Prenons un exemple. Quelle tâche vous prend le plus de temps dans la journée ?',
  service:'Mehmet propose des formations, du dépannage informatique, de la création de sites et de l’automatisation. Qu’est-ce qui vous intéresse ?',
  price:'Mehmet travaille sur devis. Le tarif dépend de votre projet. Vous voulez savoir comment le contacter ?',
  contact:'Vous pouvez appeler Mehmet ou lui écrire. Je vous ai mis le lien vers ses coordonnées juste ici.',
  other:'D’accord. De quoi voulez-vous parler maintenant ?',
  retry:'Je n’ai pas bien saisi. Vous pouvez me le dire autrement ?',
  chatgpt:'Je vous conseille ChatGPT pour rédiger et retravailler vos textes. Vous voulez un exemple d’exercice ?',
  claude:'Pour comparer des documents, je vous conseille Claude. Vous voulez un exemple ?',
  gemini:'Avec Gemini, vous pouvez préparer une présentation à partir de textes et d’images. Je vous donne un exemple ?',
  mistral:'Mistral peut vous aider à récupérer le texte d’un document scanné. On prend un exemple ?',
  perplexity:'Pour faire une recherche et vérifier vos sources, je vous propose Perplexity. Vous voulez un exemple ?',
  copilot:'Si vous travaillez sur Word ou Excel, la formation Copilot peut vous intéresser. Vous voulez un exemple ?',
  n8n:'Pour relier vos outils et automatiser vos tâches, je vous propose n8n. Je vous donne un exemple ?',
  auto:'Mehmet peut créer une automatisation pour vous, ou vous apprendre à la faire avec n8n. Vous préférez apprendre ?'
};

export function conversationAnswer(input,context={},previous){
  const q=normalize(input).replace(/^(?:dis |ok |bonjour |salut |hey )?(?:mica|mika) /,'')
    .replace(/ (?:mica|mika|s il te plait|s il vous plait)$/,'');
  const line=(id,base,follow='')=>({...base,text:conversationLines[id],context:{...base.context,follow}});
  const same={context,links:[],chips:ask};
  if(/^(?:merci |ok |d accord |bon |tu peux )?(?:c est bon merci|stop|arret|arrete|arrete toi|arreter|coupe le (?:micro|son)|(?:arrete|termine|fin de|quitte|ferme|stoppe|stop) (?:la )?(?:conversation|discussion)|raccroche|au revoir|aurevoir|aux revoir|a bientot|a plus|bye(?: bye)?|c est tout)(?: merci| au revoir)?$/.test(q))
    return {...line('bye',same),end:true};
  if(previous&&/^(?:peux tu |tu peux |est ce que tu peux )?(?:repete|repeter|redis|redire|encore une fois|j ai pas entendu|je n ai pas entendu)(?: ca| ta reponse| la reponse| ce que tu as dit)?$/.test(q))return {...previous,context:previous.context||context,end:false};
  if(/^(?:bonjour |salut |allo )?(?:tu m entends|vous m entendez|tu m entend|tu es la|allo|est ce que tu m entends)$/.test(q))return line('hear',same);
  if(/^(bonjour|salut|coucou|hello|bonsoir|mica|mika|ca va|comment vas tu|comment tu vas)( ca va| comment (?:ca va|tu vas|vas tu))?$/.test(q))return line('hello',same);
  if(/^(?:ok |super |d accord )?merci(?: beaucoup)?$/.test(q))return line('thanks',same,'thanks');
  const yes=/^(oui|ouais|ok|d accord|bien sur|oui bien sur|je veux bien|vas y|allez|volontiers|avec plaisir|je prefere apprendre)( je veux bien| vas y| pourquoi pas| merci| d accord| volontiers| donne moi un exemple)?$/.test(q);
  if(/^(non|non merci|autre chose|pas vraiment|autre sujet)$/.test(q)){
    if(context.follow==='learn')return line('contact',answer('Contacter Mehmet',{key:'auto'}));
    if(context.follow==='thanks')return {...line('bye',same),end:true};
    return line('other',same);
  }
  if(yes&&context.follow==='contact')return line('contact',answer('Contacter Mehmet',context));
  if(yes&&context.follow==='learn')return line('n8n',answer('Apprendre n8n',context),'example');
  if(yes&&context.follow==='example'){
    const example=answer('Un exemple concret',context);
    return line(context.key+'Demo',example);
  }
  if(yes||/^(?:je ne sais pas|je sais pas|aucune idee|je ne sais pas trop|je sais pas trop)$/.test(q))return line('clarify',same);
  const result=answer(input,context),key=result.context.key;
  if(tools.includes(key)&&result.text.startsWith('Exemple d’atelier'))return line(key+'Demo',result);
  if(result.text.startsWith('Mehmet propose sept formations')||result.text.startsWith('Partons d’une tâche'))return line('choose',result);
  if(result.text.startsWith('Mehmet forme à l’IA')||result.text.startsWith('Mehmet est formateur IA'))return line('service',result);
  if(result.text.startsWith('Mehmet travaille sur devis'))return line('price',result,'contact');
  if(result.text===conversationLines.contact)return line('contact',result);
  if(result.text.startsWith('Je n’ai pas trouvé'))return line('retry',result);
  if(tools.includes(key)&&result.text.startsWith('Je vous propose '+names[key]+' pour '))return line(key,result,'example');
  if(key==='auto'&&result.text===descriptions.auto)return line('auto',result,'learn');
  return result;
}
