import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {answer,choices,lines,refine} from '../assets/entretien.js';
import {pathway,radarPlan} from '../assets/mica-pathway.js';
import {planPDF} from '../assets/fiche-projet.js';

const run=(...phrases)=>phrases.reduce(answer,null);
const tools=state=>state.plan?.steps.map(s=>s.tool);
const insta='Je prépare une publication sur Instagram';
const invoice='Je voudrais classer mes factures';
test('Un même projet aboutit à des parcours différents selon les réponses',()=>{
  assert.equal(run(insta).id,'social');
  assert.deepEqual(tools(run(insta,'Seulement le texte')),['chatgpt']);
  assert.deepEqual(tools(run(insta,'Je voudrais aussi un visuel')),['chatgpt','gemini']);
  assert.deepEqual(tools(run(insta,'Je veux programmer la diffusion')),['chatgpt','gemini','n8n']);
  assert.deepEqual(tools(run(invoice,'Lecture seule')),['mistral']);
  assert.deepEqual(tools(run(invoice,'Dans Excel')),['mistral','copilot']);
  assert.deepEqual(tools(run(invoice,'Ajouter les relances')),['mistral','copilot','n8n']);
  assert.deepEqual(tools(run('Un oral','J’ai déjà mes sources')),['gemini']);
  assert.deepEqual(tools(run('Un oral','On les vérifie ensemble')),['perplexity','gemini']);
  assert.equal(run('Je débute et je prépare un oral','J’ai mes sources').id,'ready');
});
test('Les précisions de départ, les corrections et l’arrêt restent prioritaires',()=>{
  assert.deepEqual(tools(run('Un post sans Gemini','Je débute')),['chatgpt']);
  assert.equal(run('Dépanner mon Wi-Fi').target.target,'s3');
  assert.equal(run('Mon projet').id,'clarify');
  assert.equal(run(insta,'Finalement je dois préparer un oral').id,'oral');
  assert.equal(run(insta,'je ne sais pas').id,'ready');
  assert.equal(run(insta,'Stop').id,'stop');
  assert.equal(run(insta,'On recommence').id,'goal');
  assert.equal(run(insta,'Voir mon parcours').id,'ready');
  assert.equal(run(insta,'bruit imprécis').retry,true);
  assert.equal(refine(radarPlan('Comparer deux devis')).id,'level');
});
test('Les choix affichés aboutissent, le niveau se retrouve dans le dialogue et la fiche',async()=>{
  for(const [id,labels] of Object.entries(choices)){
    if(id==='level')continue;
    for(const label of labels){
      const s=answer({id},label);
      assert.ok(!s.retry,id+' '+label);
      if(s.id!=='level')continue;
      const basic=answer(s,'Premier essai guidé'),pro=answer(s,'Un défi avancé');
      assert.equal(basic.id,'ready');assert.equal(pro.id,'ready');
      assert.deepEqual(tools(basic),tools(pro));
      assert.notEqual(basic.plan.steps[0].action,pro.plan.steps[0].action);
      const steps=tools(pro),key=steps[0];
      assert.equal(pathway('Un exemple concret ?',{key,index:0,steps,flags:pro.plan.flags}).text,pro.plan.steps[0].action);
    }
  }
  const {plan}=run('Une publication Instagram XYZ980','Le texte seul','Je débute');
  assert.ok(!JSON.stringify(plan).includes('XYZ980'));
  const pdf=await planPDF(plan.steps).text();
  assert.ok(!pdf.includes(Buffer.from('XYZ980').toString('hex')));
});
test('Chaque question a sa voix française et des repères pour la bouche',()=>{
  const read=file=>readFileSync(new URL('../assets/voix/'+file,import.meta.url));
  const bank=JSON.parse(read('projet/questions.json'));
  for(const [id,text] of Object.entries(lines)){
    const [file,marks]=bank[text];
    assert.equal(file,'projet/'+id+'.mp3');
    assert.ok(read(file).length>6000);
    assert.ok(marks.length>8&&marks.length%2===0);
    for(let i=0;i<marks.length;i+=2){
      assert.ok(marks[i]>=(marks[i-2]||0));
      assert.ok(marks[i+1]>=0&&marks[i+1]<=7);
    }
  }
});
