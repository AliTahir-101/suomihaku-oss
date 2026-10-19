import test from 'node:test';
import assert from 'node:assert/strict';
import {explicitDefinitionTopic} from '../../src/lib/brain/definition-intent';
void test('reviewed definitions recognize varied meaning questions in four languages',()=>{
 for(const q of ['What do frost days actually mean?','Please define frost days.','Mitä pakkaspäivät oikeastaan tarkoittavat?','Vad betyder egentligen frostdagar?','Что именно означает число морозных дней?'])assert.equal(explicitDefinitionTopic(q),'weather-definition');
 for(const q of ['Explain the meaning of population growth.','Mitä väkiluku tarkoittaa?','Vad betyder folkmängd?','Что означает население?'])assert.equal(explicitDefinitionTopic(q),'population-definition');
});
void test('definitions cannot replace numeric, municipality, mixed or unsupported questions',()=>{
 for(const q of ['What can you tell me about Jyväskylä population?','How many frost days were recorded?','What is the mean temperature?','Define frost days and show the count.','What do frost days mean in 2024?','What does my tax bill mean?'])assert.equal(explicitDefinitionTopic(q),null);
});
