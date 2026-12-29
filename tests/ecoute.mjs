import test from 'node:test';
import assert from 'node:assert/strict';
import {converse,previewPlan,labels} from '../assets/projet-libre.js';
import {asSpeech} from '../assets/mica-rebond.js';
import {explore} from '../assets/mica-conversation.js';
import {choices,lines} from '../assets/entretien.js';
import {activity} from '../assets/mica-workshop.js';

const local=(s,q)=>converse(s,q,{generate:async()=>null});
const invoices='Je reçois quarante-deux factures PDF par semaine dans Excel et je veux préparer des relances.';
const event='Je voudrais automatiser les inscriptions à mon tournoi de 50 places via un formulaire et envoyer une confirmation.';

test('Un aparté ne répond pas à la question et ne consomme aucun tour',async()=>{
  let s=await local(null,invoices);
  const initial=s;
  assert.equal(s.facts.count,42);
  for(const q of ['Pourquoi tu demandes ça ?', 'Tu peux me donner un exemple ?', 'Tu peux résumer ?', 'Pourquoi n8n ?', 'Je sais pas, tu me conseilles quoi ?']){
    assert.deepEqual(previewPlan(s,q),initial.plan);
    s=await converse(s,q,{generate:()=>assert.fail('Appel inutile au modèle')});
    assert.equal(s.slot,'block');
    assert.equal(s.turns.length,1);
    assert.deepEqual(s.facts,initial.facts);
    assert.ok(s.aside);
  }
  assert.equal(s.recommend,'Paiement reçu');
  assert.match(asSpeech(s),/paiement avant/);
  const decline=await local(s,'non');
  assert.equal(decline.slot,'block');
  assert.equal(decline.recommend,'');
  const accept=await local(s,'Oui');
  assert.equal(accept.facts.check,'paiement reçu');
  assert.equal(accept.slot,'review');
  assert.deepEqual(previewPlan(s,'Oui'),accept.plan);
});

test('Les choix qui ont un effet attendent une vraie réponse',async()=>{
  let s=await local(null,event);
  for(const q of ['Oui','euh','et si on est complet ?']){
    s=await local(s,q);
    assert.equal(s.slot,'capacity');
    assert.equal(s.facts.overflow,undefined);
  }
  s=await local(s,'La seconde');
  assert.equal(s.facts.overflow,'Clôture des inscriptions');
  s=await local(s,'Ça veut dire quoi validation humaine ?');
  assert.equal(s.facts.review,undefined);
  s=await local(s,'En fait il y aura quatre-vingt-douze places');
  assert.equal(s.slot,'review');
  assert.equal(s.facts.capacity,92);
  s=await local(s,'On en est où ?');
  assert.match(s.aside,/92 places/);
  const result=await local(s,'Voir mon parcours');
  assert.match(result.plan.steps.at(-1).prompt,/92 places.*Fermer les inscriptions/);
});

test('Les corrections modifient la bonne information et la fiche entière',async()=>{
  let s=await local(null,invoices);
  s=await local(s,'Google Sheets au lieu d’Excel');
  assert.equal(s.slot,'block');
  assert.equal(s.facts.grid,'Google Sheets');
  s=await local(s,'Pas si la facture est déjà payée ou si c’est un doublon');
  assert.deepEqual(s.facts.checks,['paiement reçu','doublon']);
  s=await local(s,'Après une semaine');
  assert.equal(s.facts.delay,'1 semaine');
  assert.equal(s.slot,'review');
  s=await local(s,'Non plutôt trois jours');
  assert.match(s.aside,/3 jours/);
  s=await local(s,'Je veux les relire');
  assert.equal(s.facts.review,true);
  const recap=await local(s,'Qu’est-ce que tu as retenu ?');
  assert.match(recap.aside,/Google Sheets.*3 jours.*doublon/);
  const end=await local(recap,'Je débute');
  assert.equal(end.id,'ready');
  assert.doesNotMatch(JSON.stringify(end.plan),/Excel|1 semaine/);
  assert.match(end.plan.steps.at(-1).prompt,/3 jours.*paiement reçu.*doublon.*validation humaine/);
});

test('Un oui à une proposition concrète est interprété selon la question',async()=>{
  const text='Je prépare des publications LinkedIn pour mes clients et je veux rédiger le texte.';
  const s=await local(null,text);
  assert.equal(s.slot,'format');
  assert.ok((await local(s,'Oui')).facts.tasks.includes('gemini'));
  assert.ok(!(await local(s,'Non')).facts.tasks.includes('gemini'));
  const proposal=await local(s,'Un conseil ?');
  assert.ok(!(await local(proposal,'Oui')).facts.tasks.includes('gemini'));
  assert.equal((await local(proposal,'Non')).slot,'format');
  const bypass=await local(s,'Passer');
  assert.equal(bypass.slot,'level');
});

test('Les exclusions et le contrôle de l’utilisateur survivent aux apartés',async()=>{
  let s=await local(null,invoices+' Sans ChatGPT. Code fictif ZX321, contact test@example.org.');
  s=await local(s,'Un conseil ?');
  assert.deepEqual(await local(s,'Stop'),{id:'stop'});
  assert.deepEqual(await local(s,'On recommence'),{id:'goal'});
  const recap=await local(s,'On en est où ?');
  assert.doesNotMatch(recap.aside,/ZX321|example/);
  assert.ok(labels(recap.facts).includes('Sans ChatGPT'));
  assert.ok(!(await local(recap,'Voir mon parcours')).plan.steps.some(t=>t.tool==='chatgpt'));
});

test('Les demandes de conseils fonctionnent aussi en dehors du radar',()=>{
  let context={},sector;
  const memo={polite:true};
  const turn=q=>{
    sector=activity(q)||sector;
    const a=explore(q,context,sector,memo);
    context=a.context;
    return a;
  };
  turn('Je tiens un restaurant et je voudrais plus de clients');
  assert.match(turn('Pourquoi tu me demandes ça ?').text,/plat du jour/);
  turn('Le midi');
  assert.match(turn('Tu me conseilles quoi ?').text,/clients/);
  assert.match(turn('On en est où ?').text,/midi/);
  assert.equal(memo.project.questions,2);
  assert.match(turn('Sur Instagram').text,/Instagram.*midi/);
  assert.ok(turn('Oui').example);
});

test('Un délai relatif corrige la valeur précédente sans inventer de conversion',async()=>{
  let s=await local(null,invoices+' Je valide avant chaque envoi. Relance après sept jours.');
  s=await local(s,'Deux jours de moins');
  assert.equal(s.facts.delay,'5 jours');
  assert.equal(s.slot,'block');
  s=await local(s,'Ajoute un jour de plus');
  assert.equal(s.facts.delay,'6 jours');
  assert.equal((await local(s,'Sept jours de moins')).facts.delay,'6 jours');
  assert.equal((await local(s,'Deux semaines de moins')).facts.delay,'6 jours');
  s=await local(s,'Non, plutôt 48h');
  assert.equal(s.facts.delay,'48 heures');
  assert.equal(s.facts.review,true);
});

test('Les questions courtes et les corrections d’outil restent compatibles avec les parcours du radar',async()=>{
  const short=await local(null,'Une publication Instagram');
  assert.equal(short.id,'social');
  const help=await local(short,'Un conseil ?');
  assert.equal(help.recommend,'Le texte seul');
  const step=await local(help,'Oui');
  assert.deepEqual(step.plan.steps.map(s=>s.tool),['chatgpt']);
  let s=await local(null,'Je voudrais préparer une synthèse avec Claude à partir de mes PDF et organiser le tout dans Excel.');
  s=await local(s,'Remplace Claude par Mistral');
  assert.ok(!s.facts.tasks.includes('claude'));
  assert.ok(s.facts.tasks.includes('mistral'));
});

test('Chaque choix proposé à l’oral suit le même parcours que le bouton correspondant',async()=>{
  for(const id of Object.keys(choices)){
    const state=id==='level'?await local({id:'bills'},'Lire les factures'):{id};
    const s=await local(state,'Un conseil ?');
    assert.doesNotMatch(asSpeech(s,lines[id]),/undefined|NaN/);
    if(!s.recommend)continue;
    const accepted=await local(s,'Oui');
    assert.deepEqual(accepted,await local(state,s.recommend));
    assert.deepEqual(accepted.plan,previewPlan(s,'Oui'));
    assert.equal(accepted.id,id==='level'?'ready':'level');
  }
});
