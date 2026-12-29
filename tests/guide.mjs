import test from 'node:test';
import assert from 'node:assert/strict';
import {radarPlan,pathway} from '../assets/mica-pathway.js';
import {planPDF} from '../assets/fiche-projet.js';

const route=q=>radarPlan(q)?.steps?.map(step=>step.tool);
const workflow='Trier mes factures dans Excel puis automatiser les relances';
const examples=[
  ['Créer un post Instagram',['chatgpt','gemini']],
  ['Automatiser mes relances',['copilot','n8n']],
  ['Préparer un oral',['perplexity','gemini']],
  ['Comparer deux devis',['claude','copilot']],
  [workflow,['mistral','copilot','n8n']]
];

test('Le parcours commence par la tâche, respecte les exclusions et reste lisible',()=>{
  for(const [q,expected] of examples)assert.deepEqual(route(q),expected);
  assert.deepEqual(route('Préparer un oral sans Perplexity'),['gemini']);
  assert.deepEqual(route('Créer une image pour mon site web'),['gemini']);
  assert.deepEqual(route('Gérer mon réseau social'),['chatgpt','gemini']);
  assert.deepEqual(route('Préparer des emails'),['chatgpt']);
  assert.equal(radarPlan('Résumé de réunion').steps[0].title,'Résumer le document');
  assert.equal(radarPlan('Rédiger mon CV').steps[0].title,'Structurer le CV');
  assert.deepEqual(radarPlan('Copilot et Mistral et n8n et Perplexity'),{many:true});
  for(const vague of ['','   ','???','je ne sais pas'])assert.equal(radarPlan(vague),null);
});

test('Les demandes de prestation mènent au service pertinent',()=>{
  for(const [q,id] of [
    ['Je veux une formation','s1'],['Créer un agent IA','s2'],['Panne de Wi-Fi','s3'],
    ['Créer un site vitrine','s4'],['Je cherche un prestataire','s5'],
    ['Le CV de Mehmet','apropos'],['J’ai besoin d’un devis','contact']
  ])assert.equal(radarPlan(q).target,id,q);
});

test('Mica, le radar et le récapitulatif proposent les mêmes exercices',()=>{
  for(const [q,keys] of examples){
    const {steps,flags}=radarPlan(q);
    let context={steps:keys,flags,index:0,key:keys[0]};
    for(const [i,s] of steps.entries()){
      const reply=pathway(i?'Étape suivante':'Un exemple concret ?',context);
      assert.equal(reply.stage.tool,s.tool);
      assert.equal(reply.example.content,s.prompt);
      assert.equal(reply.text,s.action);
      assert.ok(['workflow','marketing','quiz','prompt'].includes(s.lab));
      context=reply.context;
    }
    const recap=pathway('Mon récapitulatif',context);
    for(const s of steps)assert.ok(recap.example.content.includes(s.title));
  }
});

test('La fiche tient sur une page, contient les liens et ne reprend pas la saisie',async()=>{
  for(const q of ['ChatGPT','Préparer un oral',workflow]){
    const secret='ZZpriv5555';
    const result=radarPlan(q+' '+secret);
    assert.ok(!JSON.stringify(result).includes(secret));
    const file=planPDF(result.steps);
    assert.equal(file.type,'application/pdf');
    const pdf=await file.text();
    assert.match(pdf,/^%PDF-1\.4/);
    assert.match(pdf,/\/Count 1\b/);
    const offset=Number(pdf.match(/startxref\n(\d+)\n%%EOF/)[1]);
    assert.equal(pdf.slice(offset,offset+4),'xref');
    const links=[...pdf.matchAll(/\/URI <([a-f0-9]+)>/g)].map(m=>Buffer.from(m[1],'hex').toString());
    const base='https://memo6738.github.io/portfolio/';
    assert.deepEqual(links,[...result.steps.map(s=>base+'formations/'+s.tool+'/'),base+'#labo']);
    assert.ok(!pdf.includes(Buffer.from(secret).toString('hex')));
    assert.ok(!pdf.includes(secret));
  }
});
