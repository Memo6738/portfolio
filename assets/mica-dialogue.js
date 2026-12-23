import {card,normalize,names,mentions,classify} from './mica-answers.js?v=conversation-1';

const fixes={
  slt:'salut',bjr:'bonjour',cc:'coucou',jsp:'je ne sais pas',jsuis:'je suis',jperds:'je perds',bcp:'beaucoup',jvoudrais:'je voudrais',
  pk:'pourquoi',pq:'pourquoi',pkoi:'pourquoi',pr:'pour',cmt:'comment',svp:'',stp:'',mdr:'',thx:'merci',mrc:'merci',
  exel:'Excel',chagpt:'ChatGPT',chatgtp:'ChatGPT',chatgptt:'ChatGPT',tchatgpt:'ChatGPT',perplexiti:'Perplexity',claud:'Claude',copilote:'Copilot',
  formtion:'formation',formatiion:'formation',fromation:'formation',formaiton:'formation',tarfi:'tarif',jcomprends:'je comprends'
};
export function clarify(input,context){
  const value=input.replace(/[\p{L}]+/gu,w=>Object.hasOwn(fixes,w.toLowerCase())?fixes[w.toLowerCase()]:w)
    .replace(/^(?:(?:dis |hey |salut |bonjour )?m[iy][ck]a[, !]+|(?:salut|bonjour|coucou)[,! ]+(?=je |j['’]|comment |tu |fais |aide ))/iu,'')
    .replace(/(?:[, ]+s['’ ]il (?:te|vous) pla[iî]t|[, ]+merci)[.?! ]*$/i,'').trim()||input;
  if(!context.pick)return value;
  const pick=normalize(value).replace(/^(?:(?:je dirais|je choisis|je prefere|je veux|plutot|la|le|l|option|numero|choix|reponse|c est) )+/,'');
  if(/^(oui|ok|d accord|vas y|je veux bien|avec plaisir)$/.test(pick)&&context.pick[0].startsWith('Oui'))return context.pick[0];
  const i=['1 1er 1ere premier premiere une un','2 2e 2eme deux deuxieme second seconde','3 3e 3eme trois troisieme'].findIndex(l=>l.split(' ').includes(pick));
  return context.pick[i]||value;
}
const knowledge={
  chatgpt:['trouver les mots','on peut garder le fond du message et changer le ton sans repartir de zéro','Prenons une réponse trop longue. On garde la demande, le délai et la formule de politesse.', 'Écris un message de trois phrases à partir de ces notes. Ne rajoute aucun engagement.'],
  claude:['comparer des textes','on peut demander un tableau des différences et retrouver chaque passage dans le document','Sur deux devis, l’un inclut la livraison. L’autre ne la mentionne pas. C’est la différence à faire ressortir.', 'Compare les deux textes sur les délais, les coûts et les exclusions. Cite les passages et écris « non précisé » en cas de doute.'],
  gemini:['préparer un support visuel','on peut partir de notes et chercher une image pour chaque idée','Pour un oral, une photo et une phrase peuvent suffire. Le détail se raconte à voix haute.', 'Propose une accroche et trois idées. Associe une image à chaque idée et termine par une question du jury.'],
  perplexity:['vérifier une information','on peut remonter aux sources au lieu de reprendre une affirmation sans la vérifier','Deux articles donnent le même chiffre. S’ils citent tous les deux la même étude, on a une seule source.', 'Trouve deux sources indépendantes sur ce sujet. Donne leurs dates et les passages qui permettent de vérifier chaque fait.'],
  mistral:['récupérer le texte d’un document','on peut passer d’une page scannée à des données qu’on peut trier et contrôler','Sur une facture, on récupère la date et le total. Puis on compare les deux valeurs à la photo.', 'Relève le total, la date et le numéro du document. Si un chiffre est flou, indique « à vérifier ».'],
  copilot:['travailler dans les outils Microsoft','on peut partir du tableau déjà ouvert et vérifier le résultat ligne par ligne','Dans Excel, on peut repérer deux fois la même commande avant de calculer le total.', 'Dans ce tableau fictif, identifie les références répétées et explique comment vérifier ta réponse.'],
  n8n:['automatiser une tâche qui se répète','on peut relier plusieurs outils et garder une validation humaine avant l’envoi','Un client répond au devis. La relance en attente est annulée. Sinon, un brouillon attend une relecture.', 'Lire le statut du devis. Si le client a répondu, arrêter. Sinon, préparer un brouillon unique à faire valider.'],
  network:['isoler la cause de la panne','le bon test dépend des appareils touchés','Si le téléphone fonctionne en Wi-Fi mais pas le PC, on regarde en priorité les réglages du PC.'],
  web:['rendre une activité visible','un visiteur doit comprendre l’offre et savoir comment contacter l’entreprise','Une page simple peut montrer une réalisation, expliquer le service et proposer une prise de contact.'],
  business:['trouver le bon interlocuteur','Mehmet peut préciser le besoin avant de proposer une mise en relation','Pour un chantier, on commence par préciser le type de travaux, la zone et le calendrier.']
};
const practical={
  chatgpt:'Partons d’un client qui attend une réponse. Une bonne consigne précise ce qu’on sait déjà, ce qu’on doit lui demander et le ton à employer.',
  claude:'On ouvre les deux fichiers et on cherche une seule chose, par exemple la date de livraison. On note les deux dates côte à côte, puis on vérifie les passages d’origine.',
  copilot:'Imaginons un tableau de commandes. Si la commande 42 apparaît deux fois, il faut la repérer avant d’additionner les montants.',
  gemini:'Pour présenter un métier, on peut montrer la photo d’un geste puis expliquer à quoi il sert. Une idée, une image, une phrase.',
  mistral:'Imaginons une photo de ticket de caisse. Le but est de recopier le total automatiquement, puis de le vérifier sur la photo.',
  n8n:'C’est une règle simple. Si un client a répondu, on ne le relance plus. Sinon, on prépare un message à vérifier.',
  perplexity:'Si quelqu’un annonce un chiffre, la première question est « Qui l’a mesuré ? ». On ouvre le lien et on cherche le chiffre dans le document d’origine.'
};
const normKey=k=>k==='auto'?'n8n':k;
export function chat(input,context,guide,sector,memo){
  const q=normalize(input);
  const hits=mentions(q);
  const key=normKey(context.key);
  const say=(text,chips=[],focus=key,extra={})=>({text,chips,links:[],context:{key:focus,...extra},adapted:true});
  const pick=(text,options,focus,extra={})=>say(text,options,focus,{pick:options,...extra});
  const name=memo.name?', '+memo.name:'';
  const polite=memo.polite;
  const toYou=polite?'vous':'te';
  const ask=polite?'Vous voulez':'Tu veux';
  const yourActivity=sector?.label?.replace(/^votre /,polite?'votre ':/^votre (?:classe|boutique|boulangerie)/.test(sector?.label)?'ta ':'ton ');
  if(/^(?:t es qui|qui es tu|qui etes vous|c est quoi mica|tu sers a quoi|tu peux faire quoi|que (?:peux tu|sais tu) faire|comment tu peux m aider|a quoi tu sers|qui est mica|c est qui mica)$/.test(q)){
    return pick('Moi, c’est Mica, l’assistant du portfolio de Mehmet. On peut essayer une tâche ensemble, par exemple rédiger un message pour un client. '+ask+' essayer ?', ['Oui, une relance','Créer mon parcours','Quels services ?'],'');
  }
  if(q==='on en parle'||/^(?:(?:salut|bonjour|coucou|hello|hey|bonsoir|yo|wesh|c est moi|re|bjr|mica|ca va|comment ca va|comment vas tu|tu vas bien|tu es la|t es la|bien ou quoi|ca dit quoi|tu fais quoi de beau) ?){1,4}$/.test(q)||memo.justNamed&&q.split(' ').length<=7&&!/veux|besoin|aide|je suis|souhaite|tarif|prix|devis/.test(q)){
    const greeting=polite?'Bonjour':'Salut';
    return pick(greeting+name+' ! '+(q.includes('ca va')?'Ça va, merci ! ':'')+'Qu’est-ce qui '+toYou+' prend le plus de temps en ce moment ?',
      ['Répondre aux clients','Trouver quoi publier','Choisir une IA'],'');
  }
  if(/^(?:tu peux |peux tu |vous pouvez )?(?:me )?(?:tutoi\w*|tutoyer|vouvoi\w*|vouvoyer|tutoie moi|on se tutoie|on peut se tutoyer|on se vouvoie|parle moi en tu|parle moi en vous)$/.test(q)){
    return say(polite?'Bien sûr, je vous vouvoie. Où en étions-nous ?':'Bien sûr, on se tutoie. On reprend où on en était ?',[],key,context);
  }
  if(/\b(?:tu te (?:rappelles|souviens)|vous vous (?:rappelez|souvenez)|on en etait ou|de quoi on parlait|quel est mon (?:metier|projet|prenom)|comment je m appelle|c est quoi mon (?:nom|prenom|metier|projet)|tu sais encore|qui suis je|qu est ce que tu sais de moi|tu as retenu quoi)\b/.test(q)){
    const parts=[];
    if(memo.name)parts.push((polite?'Vous vous appelez ':'Tu t’appelles ')+memo.name+'.');
    if(sector)parts.push('On a parlé de '+yourActivity+'.');
    if(memo.goal)parts.push('On cherchait à '+memo.goal.replace(/sur nos /g,polite?'sur vos ':'sur tes ').replace(/sur notre /g,'sur ')+'.');
    if(!parts.length)return say('Je n’ai pas encore assez d’éléments dans cette discussion. '+ask+' me parler d’un projet ou découvrir une formation ?',['Créer mon parcours','Quels services ?'],'');
    return say(parts.join(' '),context.draft?['Plus court','Plus chaleureux']:['Créer mon parcours','Quels services ?'],key,context);
  }
  if(/^(?:(?:ah|ok|super|genial|trop bien|merci|beaucoup|c est clair|parfait|top|cool|c est parfait|ca marche|merci pour ton aide|c est gentil|mica) ?){1,5}$/.test(q)&&/merci|genial|c est clair|trop bien|parfait/.test(q)){
    return say('Avec plaisir'+name+' !',[],key,context);
  }
  if(/^(?:a plus|bye|a bientot|au revoir|bonne journee|bonne soiree)$/.test(q))return { ...say('À bientôt'+name+' !'),end:true };
  if(/(?:me passer|me mettre en relation avec|parler a|discuter avec|joindre) (?:un humain|mehmet|le formateur|quelqu un)/.test(q)){
    return {...say('Je ne peux pas transférer la conversation. Le plus simple est de joindre Mehmet directement.'),links:[['Contacter Mehmet','#contact']]};
  }
  if(/^(?:c est qui|qui est|tu (?:connais|peux me presenter)|parle moi de) (?:mehmet|ton createur|mehmet can aslan)$/.test(q)){
    return {...say('Mehmet Can Aslan est technicien informatique et formateur en IA en Alsace. Il peut aussi bien remettre un réseau en état que montrer à une équipe comment automatiser ses relances.',['Quel est son parcours ?','Ses formations'],''),
      links:[['Son profil','#apropos']]};
  }
  if((context.steps||context.choosing||context.quiz)&&/^(?:(?:et |la |le |l |etape |je choisis |numero |option |reponse )*)(?:par quoi commencer|plus simple|oui|non|un|une|deux|trois|premier|premiere|deuxieme|suivant|suivante|precedente|\d+)$/.test(q))return;
  if(/^(?:et sinon )?(?:quoi de neuf|tu fais quoi dans la vie|qu est ce que tu fais|comment tu vas aujourd hui)$/.test(q)){
    return pick('Je suis là pour présenter le travail de Mehmet et donner un coup de main sur des tâches concrètes. On essaie avec un exemple ?',
      ['Rédiger une relance','Préparer un oral','Comprendre un PDF'],'');
  }
  if(/^(?:et |mais |sinon |ok |du coup )*(?:tu peux m aider|tu peux faire quoi pour moi|peux tu m aider|j ai besoin d un conseil|je suis interesse[e]?|je veux savoir quoi faire|les clients|de quoi (?:peut on|on peut) parler|je sais pas trop|je sais pas|qu est ce que je peux te demander)$/.test(q)){
    return pick((memo.name?memo.name+', '+(polite?'vous voulez':'tu veux'):ask)+' apprendre à utiliser l’IA ou confier un projet à Mehmet ?',['Je veux apprendre','Je préfère déléguer','Je veux juste discuter'],'');
  }
  if(/^(?:je veux juste discuter|juste discuter|on discute|j ai envie de discuter|tu veux discuter|on peut discuter)$/.test(q)){
    return pick('Avec plaisir. Si on pouvait enlever une seule tâche répétitive de '+(polite?'votre':'ta')+' semaine, ce serait laquelle ?',
      ['Les mails','Les relances clients','Trouver quoi publier'],'');
  }
  if(/^(?:je (?:prefere|veux|voudrais|souhaite) (?:le |lui |tout )?(?:deleguer|confier mon projet)|je veux qu il le fasse|tu peux le faire pour moi|j ai besoin d une prestation|un projet|je prefere une prestation)$/.test(q)){
    return pick('Qu’est-ce que Mehmet devrait prendre en charge ? On peut déjà préparer un message à lui envoyer.',
      ['Mon site vitrine','Mon réseau Wi-Fi','Mon suivi client'],'',{brief:'pick'});
  }
  if(context.brief==='pick'){
    const service=/site|vitrine|internet/.test(q)?'web':/reseau|informatique|wi fi|wifi/.test(q)?'network':/clients?|relance|suivi|automati/.test(q)?'auto':null;
    if(service){
      const questions={
        web:['Le site doit surtout aider à faire quoi ?','Présenter mes services','Obtenir des demandes de devis'],
        auto:['Où est-ce que le suivi se complique ?','Je saisis tout à la main','J’oublie de relancer'],
        network:['Quelle est la difficulté principale ?','Des coupures fréquentes','Des zones mal couvertes']
      };
      const [text,...options]=questions[service];
      return pick(text,options,service,{brief:service});
    }
  }else if(context.brief){
    const focus=context.brief;
    const goal={
      web:['créer un site vitrine','présenter mes services clairement','recevoir des demandes de devis'],
      auto:['améliorer le suivi de mes clients','éviter la double saisie des demandes','préparer des relances à valider avant envoi'],
      network:['améliorer mon réseau Wi-Fi','comprendre et résoudre les coupures','améliorer la couverture dans certaines pièces']
    }[focus];
    const index=context.pick?.findIndex(label=>normalize(label)===q);
    if(goal&&index>=0){
      const act=sector?' pour '+sector.label.replace(/^votre /,/^votre (?:classe|boutique|boulangerie)/.test(sector.label)?'ma ':'mon '):'';
      const content='Bonjour Mehmet,\n\nJe souhaite '+goal[0]+act+'. Mon objectif est de '+goal[index+1]+'. Quelles informations vous seraient utiles pour me proposer une solution et un devis ?\n\nMerci !';
      return {...say('Le message est prêt à personnaliser. Rien n’a été envoyé.',[],focus),
        example:{title:'Message pour Mehmet',content:content.replace('de éviter','d’éviter').replace('de améliorer','d’améliorer')},
        links:[['Contacter Mehmet','#contact',focus]]};
    }
  }
  if(/^(?:et |mais )?(?:il|mehmet) (?:peut faire quoi|sait faire quoi|sait faire quoi exactement|fait quoi|fait quoi dans la vie|est fort en quoi|est specialise en quoi|est bon en quoi|peut m aider comment|peut m aider|a quoi comme competences)$/.test(q)){
    return pick('Mehmet travaille sur les réseaux informatiques, les sites et les automatisations. Il forme aussi à l’IA. Par exemple, il peut aider une équipe à suivre ses devis ou lui apprendre à le faire elle-même.',
      ['Je veux apprendre','Je préfère déléguer','Quel est son parcours ?'],'');
  }
  if(/^(?:(?:j aimerais|je veux|je voudrais|je souhaite|comment|je peux|aide moi a|je prefere) )?(?:(?:me former|m initier|debuter|apprendre|commencer|me lancer)(?: en| sur| a| avec| a utiliser)?(?: l)?(?: ia| intelligence artificielle)?|je veux une formation ia|tu me conseilles quoi|je commence par quoi|par quoi commencer|tu me recommandes quoi|tu me conseilles quelle formation)$/.test(q)||
    (!knowledge[key]&&/^(?:j ai pas compris|je n ai pas compris|j ai rien compris|je comprends pas|plus simple|explique moi)$/.test(q))){
    return pick('On commence par une petite tâche. '+(polite?'Que voulez-vous apprendre à faire sans aide ?':'Tu aimerais savoir faire quoi sans aide ?'),
      ['Rédiger une relance','Comprendre un PDF','Vérifier une info'],'training');
  }
  if(/^(?:c est quoi|explique moi|que veut dire|a quoi sert|ca veut dire quoi|comment marche|qu est ce qu un|qu est ce que) (?:un |une |le |la |l |les )?(?:prompt|routeur|switch|commutateur|serveur|ia|intelligence artificielle|automatisation|n8n|ocr|adresse ip|camera ip)$/.test(q)){
    const glossary=[
      [/prompt$/,'chatgpt','Un prompt, c’est la consigne qu’on donne à une IA. Par exemple, « Raccourcis ce mail en gardant la date et la question finale ».'],
      [/routeur$/,'network','Le routeur fait passer les données d’un réseau à un autre. À la maison, c’est souvent la box qui fait ce travail entre le Wi-Fi et Internet.'],
      [/(?:switch|commutateur)$/,'network','Le switch relie les appareils d’un même réseau par câble. Le PC peut donc parler au serveur même en cas de coupure Internet.'],
      [/serveur$/,'network','Un serveur fournit un service à d’autres appareils. Par exemple, plusieurs postes peuvent ouvrir un fichier conservé sur le même serveur.'],
      [/camera ip$/,'network','Une caméra IP utilise le réseau pour transmettre ses images. On peut les consulter depuis un poste autorisé du même réseau.'],
      [/adresse ip$/,'network','Une adresse IP permet de repérer une interface sur un réseau. Par exemple, le PC en a besoin pour joindre une imprimante réseau.'],
      [/ocr$/,'mistral','L’OCR transforme le texte visible sur une image en texte qu’on peut copier. Sur une facture, il faut vérifier les chiffres après la lecture.'],
      [/n8n$|automatisation$/,'n8n','Avec n8n, on peut enchaîner des actions. Par exemple, une demande arrive, le tableau se met à jour et un brouillon attend une relecture.'],
      [/ia$|intelligence artificielle$/,'chatgpt','Une IA apprend à reconnaître des régularités dans des exemples. Un assistant qui écrit peut proposer une réponse plausible et se tromper. Pour essayer, on peut lui confier un texte court à résumer puis vérifier ce qu’il a gardé.']
    ];
    const hit=glossary.find(([re])=>re.test(q));
    if(hit)return say(hit[2],hit[1]==='network'?['Tester le réseau']:['Montre-moi comment'],hit[1]);
  }
  // Répondre à la question posée au tour précédent avant de chercher un homonyme.
  if(context.network&&q.length<70&&!/tarif|prix|appeler|contacter|numero|mehmet|formation/.test(q)){
    if(/tous|tout le monde|plusieurs|toute la maison|aucun|partout|toute l equipe/.test(q)){
      return {...say('Si plusieurs appareils sont touchés, je commencerais par la box. Le voyant Internet est-il allumé ? Si oui, un essai par câble aide à distinguer un problème Wi-Fi d’une coupure Internet.', ['Tester le réseau','Demander un devis'],'network'),
        links:[card('network')]};
    }
    if(/un seul|seulement|juste|uniquement|portable|telephone|smartphone|iphone|android|mon pc|ordinateur/.test(q)){
      const phone=/portable|telephone|iphone|android|smartphone/.test(q);
      return say((phone?'Sur le téléphone, on peut désactiver les données mobiles le temps du test, puis':'Sur cet appareil, on peut')+' couper et réactiver le Wi-Fi. Si les autres appareils fonctionnent, la box est moins suspecte. Le nom du réseau apparaît encore ?',
        ['Oui, il apparaît','Non, il a disparu'],'network',{network:'visible',device:phone?'téléphone':'poste'});
    }
    if(context.network==='visible'&&/^(oui|non|il apparait|il a disparu)/.test(q)){
      const visible=/oui|apparait/.test(q);
      return {...say(visible?'Le '+context.device+' détecte donc le réseau. Le message affiché à la connexion aidera Mehmet à identifier le blocage. Inutile de transmettre un mot de passe.':
        'Le premier test serait de rapprocher le '+context.device+' de la box. Si les autres réseaux apparaissent mais pas celui-ci, Mehmet pourra vérifier les réglages Wi-Fi.', ['Tester le réseau'],'network'),links:[['Contacter Mehmet','#contact']]};
    }
  }
  if(/\b(?:wifi|wi fi|connexion internet|ma connexion|internet)\b/.test(q)&&/marche (?:pas|plus)|panne|bug|coupe|deconnect|rame|lent|fonctionne (?:pas|plus)|probleme|plus de|galere/.test(q)&&!/prix|cout|tarif|devis/.test(q)){
    return pick('On va d’abord isoler la panne. Est-ce qu’un autre appareil arrive à se connecter au même Wi-Fi ?',
      ['Un seul appareil est touché','Tous sont touchés'],'network',{network:'scope'});
  }
  if(context.picking&&/\bet\b/.test(q))return;
  if(context.draft&&/^(?:et )?(?:pourquoi|pourquoi ca|pourquoi ce choix|pourquoi comme ca|tu peux expliquer|explique moi)$/.test(q)){
    const reason=context.draft.kind==='email'?'J’ai gardé une seule question pour que le client puisse répondre rapidement, même depuis son téléphone.':'La première ligne doit suffire à comprendre la publication, même si on ne lit pas la suite.';
    return say(reason,['Plus court','Plus chaleureux'],key,context);
  }
  if(/\b(?:tarifs?|prix|cout|coute\w*|combien|gratuit\w*|duree|disponib\w*|cpf|horaires?|rdv|diplome|cv|contact\w*|programme|coordonnees|chiffrage|devis pour|demander un devis|instructions?|ignore)\b/.test(q))return;
  if(/^(?:j ai besoin d |aide moi a |j aimerais |je dois |je veux |je voudrais |tu peux |peux tu )*(?:ecrire|rediger|faire|preparer)(?: moi)? (?:un |une |mon |ma )?(?:mail|e mail|message|reponse|courriel)(?: (?:a |pour )(?:un |mon )?client)?$/.test(q)){
    return pick('De quoi s’agit-il ? On peut partir d’une situation fictive, sans nom ni coordonnées.', ['Relancer un devis','Relancer une facture','Écrire une relance client'],'chatgpt');
  }
  const beginner=/\b(?:debutant\w*|je debute|j y connais rien|je n y connais rien|de zero|jamais utilise|novice|perdu\w*|je ne sais pas (?:par ou|quoi)|j sais pas (?:par ou|quoi))\b/.test(q);
  if(!hits.length&&((beginner&&!/exemple|devis|creer|automatis|redig|excel|reseau|wifi/.test(q))||/^(choisir une ia|je debute tu me guides|je ne sais pas|j hesite entre deux ia|aide moi|j ai besoin d aide)$/.test(q))){
    return pick('On peut partir d’un seul geste du quotidien. '+(polite?'Lequel aimeriez-vous apprendre ?':'Tu aimerais apprendre lequel ?'),
      ['Rédiger une relance','Comprendre un PDF','Vérifier une info'],'training');
  }
  if(q==='trouver quoi publier'||(sector&&/plus de clients|faire connaitre|plus visible|attirer|gagner du temps|plus de visibilite/.test(q)&&!/site|formation|automati|relance|retrouv/.test(q))){
    return pick('Pour '+(yourActivity||'une première publication')+', je partirais de ce que les clients demandent souvent. '+ask+' un texte prêt à adapter ou apprendre à le faire ?',
      ['Rédige un post Instagram','Apprendre avec ChatGPT','Créer un site vitrine'],'web');
  }
  if(/^(?:repondre aux clients|les mails|mes mails|les emails|mes emails|les e mails)$/.test(q)||
    /(?:temps|trop|deborde|marre|galere|n en peux plus).*(?:mails?|messages?|courriels?)|(?:mails?|messages?|courriels?).*(?:temps|trop|deborde|galere)/.test(q)&&!/relanc|automati|formation|outil/.test(q)){
    return pick('Qu’est-ce qui prend le plus de temps ? Je peux aider à trouver les mots ou à organiser le suivi.',
      ['Écrire une relance client','Automatiser le suivi des mails'],'chatgpt');
  }
  if(/^(?:rediger une relance|oui une relance|une relance|relancer|aide moi a relancer)$/.test(q)){
    return pick('À propos de quoi faut-il relancer le client ?',['Relancer un devis','Relancer une facture'],'chatgpt');
  }
  if(q==='comprendre un pdf'||q==='preparer un oral'||q==='verifier une info'||q==='automatiser le suivi des mails'||/besoin d aide pour (?:mon|un) (?:oral|expose)/.test(q)){
    const focus=q.includes('pdf')?'claude':q.includes('info')?'perplexity':q.includes('mails')?'n8n':'gemini';
    return say('Je commencerais avec '+names[focus]+'. '+knowledge[focus][2],['Montre-moi comment','Pourquoi ce choix ?'],focus);
  }
  const short=/^(?:(?:et |non |alors |sinon |ok |tu peux |peux tu |plus |encore |en |fais |explique |explique moi |reformule |c est )*)(?:plus )?(?:simple|simplement|clair|court|bref|rapide|deux mots|une phrase|resume|resumer|concret|facile|trop long|trop complique|francais simple|sans jargon|comme a un enfant|comme si j avais \d+ ans)$/.test(q)||
    /^(?:desole |non |en fait )?j(?:e)? (?:n |ne )?(?:ai |avais )?(?:rien |pas )?(?:comprends|compris|pige|capte)(?: pas| rien| du tout)?$/.test(q);
  const why=/^(?:et |mais |d accord |ok |oui |alors )*(?:pourquoi|pour quelle raison|ca veut dire quoi|quel interet|a quoi ca sert|c est quoi|explique moi|quel est l interet|ca sert a quoi)(?: (?:ce choix|celui la|ca|lui|cet outil|donc|au juste|exactement|tu me conseilles ca|pas l autre|pas un autre|ce serait mieux|celui ci))?$/.test(q);
  const demo=/^(?:et |oui |ok |alors |vas y |oui je veux bien )*(?:montre moi(?: comment)?|je veux voir|comment on fait|comment je fais|on fait comment|fais voir|donne moi un exemple|comment faire en pratique|concretement|donne moi une consigne)$/.test(q);
  const pair=context.pair;
  if(pair&&/^(?:et )?(?:(?:pourquoi )?pas )?l autre(?: alors)?$/.test(q)){
    const alt=pair.find(k=>k!==key);
    return say(names[alt]+' est aussi une option. Je le choisirais surtout pour '+knowledge[alt][0]+'. Pour '+knowledge[key][0]+', je garderais '+names[key]+'.',['Montre-moi comment'],key,context);
  }
  if((why||short||demo)&&knowledge[key]){
    const [goal,reason,example,prompt]=knowledge[key];
    const metadata={...context,key,explained:true};
    const concrete=context.contracts?'Prenons deux contrats. On compare d’abord la durée et les conditions de résiliation, puis on relit chaque clause dans le document original.':practical[key]||example;
    if(demo&&prompt){
      const label=key==='n8n'?'Scénario à tester':'Consigne pour '+names[key];
      return {...say('Je ferais un premier essai avec des données fictives. '+example,['Plus simple','Quel tarif ?'],key,metadata),
        links:[card(key)],example:{title:label,content:prompt},read:example+' '+prompt};
    }
    if(short||context.explained){
      return say(/court|une phrase|bref/.test(q)?names[key]+' aide à '+goal+'.':context.explained?names[key]+' aide à '+goal+'. '+example:concrete,
        prompt?['Montre-moi comment']:['Contacter Mehmet'],key,metadata);
    }
    return say('Je choisirais '+names[key]+' parce '+(reason.startsWith('on ')?'qu’':'que ')+reason+'.',prompt?['Montre-moi comment','Plus court']:['Contacter Mehmet'],key,metadata);
  }
  if(pair&&hits.length<2&&!/formation|atelier|services|site|panne/.test(q)){
    const recommend=normKey(guide.context?.key);
    const focus=hits[0]||classify(q).key||recommend;
    if(/^(?:mais |alors |et )?(?:lequel|le premier|le deuxieme|le second|tu me conseilles lequel|tu choisirais lequel|tu prendrais lequel|lequel est le mieux|pour moi|lequel choisir)$/.test(q)&&!/premier|deuxieme|second/.test(q)){
      return pick('Ça dépend surtout de la tâche. '+ask+' plutôt '+knowledge[pair[0]][0]+' ou '+knowledge[pair[1]][0]+' ?',pair.map(k=>names[k]),key,{pair});
    }
    const chosen=/premier/.test(q)?pair[0]:/deuxieme|second/.test(q)?pair[1]:pair.includes(focus)?focus:recommend;
    if(pair.includes(chosen)&&(/compar|redig|docum|sources|verifi|tableau|ecrire|present|devis|contrats|premier|second|deuxieme|^pour |^lequel/.test(q)||hits.length)){
      const contracts=chosen==='claude'&&/contrats?/.test(q);
      const detail=contracts?'Je lui demanderais de mettre côte à côte les clauses qui changent et de citer les passages à relire.':knowledge[chosen][2];
      return {...say('Dans ce cas, je prendrais '+names[chosen]+'. '+detail,['Et l’autre ?','Montre-moi comment'],chosen,{pair,contracts}),links:[card(chosen)]};
    }
  }
  if(hits.length===2&&/ ou |difference|versus| vs |hesite|lequel|mieux|compar|entre /.test(q)){
    const [a,b]=hits;
    return {...say('Je choisirais '+names[a]+' pour '+knowledge[a][0]+' et '+names[b]+' pour '+knowledge[b][0]+'. '+ask+' faire quoi, concrètement ?',
      ['Le premier','Le deuxième'],a,{pair:hits}),links:hits.map(card)};
  }
}

// Noms et préférences restent en mémoire jusqu'à la réinitialisation de la discussion.
export function preferences(input,prior){
  const q=normalize(input);
  const known=input.match(/(?:^|[\s,])(?:je m['’ ]appelle|mon pr[ée]nom (?:est|c['’]est)|appelle[- ]moi|moi c['’ ]est)\s+([\p{L}]{2,18}(?:-[\p{L}]{2,15})?)(?=[\s,.!?]|$)/iu)?.[1];
  const personal=known&&!/^(?:un|une|pour|moi|pas|demain|mon|elle|lui|plutot|le|la|au|stp|que|dans|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|salut|bonjour|qui|je|des|bien|ce|maintenant|quand|comment|quoi|merci|urgent|tous|vite|plus|moins|pareil|simple|surtout|aussi|non|oui)$/.test(normalize(known));
  const style=/\b(vouvoi\w*|vouvoy\w*|parle moi en vous)\b/.test(q)?true:
    /\b(tutoi\w*|tutoy\w*|parle moi en tu)\b/.test(q)?false:prior.formal;
  const polite=style??(/\b(vous|votre|pouvez|bonjour|bonsoir|pourriez)\b/.test(q)?true:/\b(tu|ton|toi|salut|coucou|slt|hey|yo)\b/.test(q)?false:prior.polite??true);
  return {...prior,polite,formal:style,justNamed:!!personal,name:personal?known[0].toUpperCase()+known.slice(1).toLowerCase():prior.name};
}
export function remember(memo,response,input){
  const state=response.context||{};
  const key=normKey(state.key);
  const d=state.draft;
  if(d)memo.goal=d.kind==='post'?'préparer une publication '+d.channel+(d.product?' sur '+d.product:''):
    'relancer un client'+(d.item==='invoice'?' au sujet d’une facture':d.item==='offer'?' au sujet d’un devis':'');
  else if(state.steps)memo.goal=state.steps.map(k=>knowledge[k][0]).join(', puis à ');
  else if(state.network)memo.goal='résoudre une panne Wi-Fi';
  else if(state.pair&&!state.explained&&mentions(normalize(input)).length>1)memo.goal='choisir entre '+state.pair.map(k=>names[k]).join(' et ');
  else if(state.contracts)memo.goal='comparer deux contrats';
  else if(knowledge[key]&&!state.explained&&!/tarif|prix|agenda|coordonnees|methode de paiement/.test(normalize(input))&&
    !response.text.includes('pas trouvé de réponse')&&!/merci|souviens|on en etait|rappelles/.test(normalize(input))){
    memo.goal=key==='gemini'&&/oral|expose/.test(normalize(input))?'préparer un oral':knowledge[key][0];
  }
}
