import test from 'node:test';
import assert from 'node:assert/strict';
import {act,describe,start} from '../assets/labo-cas.js';

function tryCase(id,...actions){
  const state=start();
  for(const key of actions)act(id,state,key);
  return {state,view:()=>describe(id,state)};
}

test('Écriture IA — les 16 combinaisons reflètent les précisions ajoutées',()=>{
  for(let mask=0;mask<16;mask++){
    const choices=[0,1,2,3].filter(i=>mask&(1<<i));
    const {state,view}=tryCase('prompt',...choices);
    assert.equal(state.done,mask===15);
    assert.equal(view().output.includes('14 h'),!!(mask&2));
    assert.equal(view().output.includes('gratuit'),!(mask&8));
    assert.equal(view().output.includes('Réservez'),!!(mask&4));
    assert.equal(view().output.includes('Premiers pas'),!!(mask&1));
  }
});

test('Automatisation — ordonner les étapes avant de tester les deux jeux de données',()=>{
  const {state,view}=tryCase('workflow',2,1,'run');
  assert.equal(state.done,false);
  for(const key of [0,1,2,3,'run'])act('workflow',state,key);
  assert.equal(state.test.records.length,1);
  assert.ok(view().draft);
  act('workflow',state,'test');
  assert.deepEqual(state.test.records.map(r=>r.id),['A17','B22']);
  act('workflow',state,'test');
  assert.equal(state.test.records.length,1);
});

test('Réseau — la liaison reste en panne jusqu’à la vérification finale',()=>{
  const {state,view}=tryCase('network',0,1,'advance',1);
  assert.equal(state.done,false);
  assert.equal(view().progress,1);
  act('network',state,0);
  assert.equal(state.done,true);
  assert.equal(view().progress,2);
});

test('Marketing — choisir dans un ordre libre et obtenir huit textes distincts',()=>{
  const texts=new Set();
  for(const channel of [2,3])for(const goal of [4,5])for(const audience of [0,1]){
    const {state,view}=tryCase('marketing',goal,channel);
    assert.equal(state.done,false);
    act('marketing',state,audience);
    assert.equal(state.done,true);
    texts.add(view().output);
  }
  assert.equal(texts.size,8);
});

test('Quiz — plusieurs tentatives sur une question comptent pour une correction',()=>{
  const {state,view}=tryCase('quiz',0,1,2,'advance',0,'advance',1);
  assert.equal(state.done,true);
  assert.match(view().output,/2 sur 3/);
  const perfect=tryCase('quiz',2,'advance',0,'advance',1);
  assert.match(perfect.view().output,/3 sur 3/);
});
