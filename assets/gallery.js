(() => {
  const panel=document.querySelector('.exhibit');
  if(!panel)return;
  const byId=id=>document.getElementById('exhibit-'+id);
  const projects=[
    {
      slug:'teopro',name:'TeoPro',type:'Application métier',title:'TeoPro',
      icon:'M4 17V5h16v12M2 17h20l-1 2H3zM8 13v-2m4 2V8m4 5v-3',
      intro:'De la prise en charge au retrait, j’ai réuni le suivi des réparations dans un tableau de bord en français et en turc.',
      action:['Refermer l’écran','Ouvrir l’écran'],cta:'Tester TeoPro',
      link:'https://memo6738.github.io/portfolio/teopro-demo/',
      detail:[
        'Dans un atelier, comment savoir en un coup d’œil quels appareils attendent une pièce et lesquels sont prêts à rendre ?',
        'J’ai organisé les dossiers par étape. Essayez de créer une prise en charge, puis retrouvez-la dans le tableau de bord. La démo utilise des clients fictifs et n’envoie aucun message.',
        'Interface web bilingue, formulaires et suivi des statuts en JavaScript.'
      ]
    },{
      slug:'mica',name:'Mica',type:'Assistant conversationnel',title:'Mica',
      icon:'M5 6h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM12 6V3m-1 0h2M8 11v2m8-2v2m-6 3q2 1.5 4 0M1 11v4m22-4v4',
      intro:'J’ai créé un assistant qui suit la conversation et aide chaque visiteur à choisir une formation ou un service.',
      action:['Faire signe','Baisser la main'],cta:'Parler à Mica',
      detail:[
        'Comment aider un visiteur qui connaît son problème, mais ne sait pas encore quelle formation choisir ?',
        'Mica pose une question, reprend les précisions du visiteur et propose une piste. Son visage réagit pendant l’échange. Les fonctions vocales dépendent du navigateur.',
        'Three.js, dialogue local en JavaScript et synthèse vocale du navigateur.'
      ]
    },{
      slug:'radar',name:'Radar IA',type:'Interface interactive',title:'Radar IA',
      icon:'M20 7a9 9 0 1 1-4-3.1M16.8 11a5 5 0 1 1-4.9-4m.1 5 9-9m-8 9a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
      intro:'J’ai conçu un radar pour explorer sept outils d’IA et d’automatisation. Chaque point mène à une formation concrète.',
      action:['Outil suivant'],cta:'Explorer le radar',link:'#formations',
      detail:[
        'Comment choisir entre sept outils quand on débute et qu’on ne connaît pas encore leurs usages ?',
        'Au survol, au toucher ou au clavier, le logo de l’outil apparaît en relief. Le visiteur découvre un exemple d’usage avant d’ouvrir le programme.',
        'Three.js, WebGL, tracés SVG et commandes au clavier.'
      ]
    },{
      slug:'reseau',name:'Réseau',type:'Simulateur pédagogique',title:'Réseau 3D',
      icon:'M8 3h8v6H8zM2 16h7v5H2zm13 0h7v5h-7zM12 9v4M5 16v-3h14v3',
      intro:'Pour apprendre à isoler une panne, j’ai rendu visible le trajet des données entre les équipements d’un réseau.',
      action:['Couper la liaison','Rétablir la liaison'],cta:'Essayer le réseau',link:'#reseau',
      detail:[
        'Quand une caméra ne répond plus, comment identifier la liaison en cause sans arrêter tout le réseau ?',
        'J’ai créé un réseau virtuel où l’on peut suivre un fichier ou un flux vidéo. Lancez « Trouver la panne » pour tester un diagnostic et vérifier la remise en service.',
        'Three.js, animation des flux et scénarios de diagnostic en JavaScript.'
      ]
    },{
      slug:'n8n',name:'n8n',type:'Simulation pédagogique',title:'Atelier n8n',
      icon:'M6 12a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 1 1 4.5 0Zm9-6a2.25 2.25 0 1 1-4.5 0A2.25 2.25 0 1 1 15 6Zm7.5 12a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 1 1 4.5 0ZM6 12c3 0 1-6 4.5-6M6 12c6 0 6 6 12 6',
      intro:'J’ai imaginé un exercice pour automatiser la préparation d’une réponse tout en gardant la validation humaine.',
      action:['Valider le brouillon','Rejouer la simulation'],cta:'Lancer l’atelier',
      detail:[
        'Une demande de formation arrive par e-mail. Quelles étapes peut-on automatiser en gardant la main sur ce qui sera envoyé ?',
        'J’ai décomposé le traitement en quatre étapes, de la réception à la validation du brouillon. L’exercice simule un scénario n8n dans le navigateur. Aucun message ne part.',
        'Logique de workflow n8n, simulation en JavaScript et visualisation avec Three.js.'
      ]
    }
  ];
  const stage=panel.querySelector('.exhibit-stage'),rail=panel.querySelector('.exhibit-rail');
  const poster=stage.querySelector('img'),demo=byId('demo'),tryIt=byId('try');
  const modal=byId('detail'),act=byId('act');
  let active=0,step=0;
  const tabs=projects.map((p,i)=>{
    const tab=document.createElement('button');
    tab.type='button';
    tab.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+p.icon+'"/></svg>'+p.name;
    tab.onclick=()=>choose(i);
    rail.append(tab);
    return tab;
  });
  function updateAction(){
    const project=projects[active];
    const label=project.action[step]||project.action[0];
    const tool=active===2?window.MCA.TOOLS[step][0]:'';
    act.textContent=tool?tool+' →':label;
    if(tool)demo.title='Ouvrir le radar sur '+tool;
    else demo.removeAttribute('title');
    act.setAttribute('aria-label',tool?tool+' sélectionné. '+label:label);
    stage.setAttribute('aria-label',project.name+' en 3D. '+label);
    stage.dataset.step=String(step);
    stage.dataset.selected=String(active);
  }
  stage.querySelector('canvas').addEventListener('webglcontextlost',()=>{
    stage.disabled=true;
    poster.src='assets/gallery/'+projects[active].slug+'.webp';
  });
  function choose(i,init=false){
    if(i===active&&!init)return;
    const project=projects[i];active=i;step=0;
    for(const [j,tab] of tabs.entries())tab.setAttribute('aria-pressed',String(j===i));
    rail.style.setProperty('--pos',i);
    byId('count').textContent=String(i+1).padStart(2,'0');
    byId('name').textContent=project.title;
    byId('intro').textContent=project.intro;
    byId('type').textContent=project.type;
    const cta=project.link?demo:tryIt;
    demo.hidden=!project.link;tryIt.hidden=!!project.link;
    cta.innerHTML=project.cta+' <span aria-hidden="true">↗</span>';
    if(project.link){
      demo.href=project.link;
      demo.target=project.link.startsWith('#')?'_self':'_blank';
    }
    if(i===4)tryIt.dataset.lab='workflow';
    else delete tryIt.dataset.lab;
    if(!init){
      if(window.MCA?.sfx?.on)window.MCA.sfx.tick();
      if(!window.MCA?.paused&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        panel.querySelector('.exhibit-copy').animate?.([{opacity:.3,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:350,easing:'ease-out'});
      if(!stage.classList.contains('ready'))poster.src='assets/gallery/'+project.slug+'.webp';
    }
    updateAction();
  }
  const move=d=>choose((active+d+projects.length)%projects.length);
  panel.querySelectorAll('.exhibit-arrows button').forEach((btn,i)=>btn.onclick=()=>move(i?1:-1));
  panel.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    if(!rail.contains(e.target)&&e.target!==stage&&!e.target.closest('.exhibit-arrows'))return;
    e.preventDefault();move(e.key==='ArrowRight'?1:-1);
    if(rail.contains(e.target))tabs[active].focus({preventScroll:true});
  });
  stage.onclick=act.onclick=()=>{
    step=(step+1)%(active===2?window.MCA.TOOLS.length:2);
    updateAction();
    if(window.MCA?.sfx?.on)window.MCA.sfx.ping(active,.38);
  };
  demo.onclick=()=>{
    if(active===2)document.querySelectorAll('.radar-node')[step]?.click();
  };
  tryIt.onclick=()=>{if(active===1)document.getElementById('mica-launch')?.click();};
  byId('more').onclick=()=>{
    const p=projects[active];
    byId('detail-title').textContent=p.title;
    modal.querySelectorAll('p').forEach((el,i)=>el.textContent=p.detail[i]);
    modal.showModal();
  };
  modal.querySelector('button').onclick=modal.querySelector('a').onclick=()=>modal.close();
  modal.addEventListener('click',e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  });
  choose(0,true);
})();
