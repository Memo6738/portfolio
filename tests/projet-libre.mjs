import test from 'node:test';
import assert from 'node:assert/strict';
import {converse,labels,previewPlan,resumeBrief} from '../assets/projet-libre.js';
import {improvise,checkAnswer} from '../assets/mica-question.js';
import {planPDF} from '../assets/fiche-projet.js';
import {pathway} from '../assets/mica-pathway.js';

const invoices='Je reçois quarante factures PDF par semaine, je dois en extraire les montants dans Excel puis automatiser les relances après validation humaine.';
const complex='Je dois faire une veille, extraire des montants de factures PDF, comparer, saisir dans Excel, rédiger des publications, créer un visuel et automatiser leur diffusion.';
const route=s=>s.plan.steps.map(step=>step.tool);
const local=(state,q)=>converse(state,q,{generate:async()=>null});

test('Les précisions de plusieurs tours changent le scénario et le récapitulatif',async()=>{
  let s=await local(null,invoices);
  assert.match(s.question,/40 factures/);
  assert.equal(s.slot,'block');
  s=await local(s,'Si le client a déjà payé');
  assert.match(s.question,/délai/);
  s=await local(s,'Après sept jours');
  assert.equal(s.slot,'level');
  const end=await local(s,'Défi avancé');
  assert.deepEqual(route(end),['mistral','copilot','n8n']);
  assert.equal(end.id,'ready');
  assert.ok(labels(end.facts).includes('40 factures par semaine'));
  const last=end.plan.steps.at(-1);
  assert.match(last.prompt,/7 jours/);
  assert.match(last.prompt,/paiement reçu/);
  assert.match(last.prompt,/validation humaine/);
  const c={steps:route(end),key:'n8n',flags:end.plan.flags,index:2};
  assert.equal(pathway('Un exemple concret ?',c).example.content,last.prompt);
  assert.equal(resumeBrief(end.plan).slot,'adjust');
});

test('La limite spécifique aux inscriptions devient un cas de test',async()=>{
  const text='Mon tournoi est limité à 50 places. Je veux suivre les inscriptions par formulaire et envoyer une confirmation.';
  let state=await local(null,text);
  assert.equal(state.slot,'capacity');
  assert.match(state.question,/50 places/);
  const before=JSON.stringify(state);
  previewPlan(state,'Prévenir l’équipe');
  assert.equal(JSON.stringify(state),before);
  state=await local(state,'Liste d’attente');
  state=await local(state,'Voir mon parcours');
  assert.match(state.plan.steps.at(-1).prompt,/50 places.*liste d’attente/);
});

test('Un projet à deux objectifs ne mélange pas confirmation et publication',async()=>{
  const text='Je voudrais créer un site vitrine pour mon restaurant, automatiser mes réservations, envoyer des confirmations et publier sur Instagram.';
  const s=await local(null,text);
  assert.equal(s.slot,'branch');
  const a=await local(s,'Traiter les réservations');
  const b=await local(s,'Préparer les publications');
  assert.doesNotMatch(a.question,/Instagram|publication/);
  assert.match(b.question,/publication sur Instagram/);
  assert.notDeepEqual(route(a),route(b));
});

test('Au-delà de 200 caractères, les exclusions et corrections restent prioritaires',async()=>{
  const s=await local(null,invoices+' Le travail concerne trois magasins et plusieurs collaborateurs. Je souhaite mieux organiser ce suivi, sans n8n ni ChatGPT.');
  assert.ok(s.facts.excluded.includes('n8n'));
  assert.ok(!route(s).includes('n8n'));
  const result=await local(s,'Finalement je préfère utiliser n8n');
  assert.ok(route(result).includes('n8n'));
  assert.equal((await local(s,'Stop')).id,'stop');
  assert.equal((await local(s,'Recommencer')).id,'goal');
});

test('Sept outils donnent trois pages avec des renvois et une numérotation continue',async()=>{
  const s=await local(null,complex+' Code ZPR9892. Contact test@example.org.');
  assert.equal(route(s).length,7);
  assert.match(s.plan.steps.at(-1).prompt,/publication/);
  const doc=await planPDF(s.plan.steps).text();
  assert.match(doc,/\/Count 3\b/);
  assert.equal((doc.match(/\/Subtype \/Link/g)||[]).length,10);
  assert.equal((doc.match(/\/Type \/Page\b/g)||[]).length,3);
  assert.match(doc,/<3037> Tj/);
  assert.ok(!JSON.stringify(s.plan).includes('ZPR9892'));
  assert.ok(!JSON.stringify(s.turns).includes('example.org'));
  assert.ok(!doc.includes(Buffer.from('ZPR9892').toString('hex')));
  const offset=Number(doc.match(/startxref\n(\d+)\n/)[1]);
  assert.equal(doc.slice(offset,offset+4),'xref');
});

test('Question originale en français, vérification des choix et rejet des sorties inadaptées',()=>{
  const turns=[{a:invoices,q:''}];
  const question='Quelle colonne de votre tableau Excel doit être vérifiée en priorité ?';
  const ask=(q)=>checkAnswer(JSON.stringify({question:q,outils:['copilot','n8n','inconnu'],choix:['La date','Le prix']}),turns);
  assert.deepEqual(ask(question).route,['copilot','n8n']);
  for(const q of ['Quel est votre numéro de téléphone pour Excel ?','<script>Excel</script> quel choix ?',
    'Voulez-vous vérifier 91 factures ?','Quel est votre sport préféré ?','Quel fichier Excel ? Où est-il ?'])assert.equal(ask(q),null);
  turns.push({q:question,a:'La date'});
  assert.equal(ask(question),null);
  assert.equal(checkAnswer('réponse libre',turns),null);
});

test('Le modèle local reçoit le contexte sans coordonnées, puis la session est libérée',async t=>{
  const original=globalThis.LanguageModel;
  t.after(()=>{globalThis.LanguageModel=original;});
  let destroyed=0,called=0;
  globalThis.LanguageModel={availability:async()=>'available',create:async opts=>{
    called++;
    assert.deepEqual(opts.expectedInputs[0].languages,['fr']);
    return {prompt:async data=>{
      assert.ok(!data.includes('example.org'));
      return JSON.stringify({question:'Comment validez-vous les montants des factures avant leur transfert dans Excel ?',choix:['Double lecture','Contrôle du total'],outils:['n8n','copilot']});
    },destroy(){destroyed++;}};
  }};
  const s=await converse(null,invoices+' Contact test@example.org, sans n8n.');
  assert.equal(s.generated,true);
  assert.match(s.question,/transfert/);
  assert.ok(!route(s).includes('n8n'));
  assert.equal(destroyed,1);
  globalThis.LanguageModel.availability=async()=>'downloadable';
  assert.equal((await converse(null,invoices)).slot,'block');
  assert.equal(called,1);
  globalThis.LanguageModel.availability=()=>new Promise(()=>{});
  const controller=new AbortController();
  const promise=improvise([{q:'',a:invoices}],[],controller.signal);
  controller.abort();
  assert.equal(await promise,null);
});
