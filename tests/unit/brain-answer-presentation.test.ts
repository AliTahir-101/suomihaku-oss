import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {rehypeAnswerWords} from '../../src/lib/brain/answer-words';
import {answerPresentation} from '../../src/lib/brain/answer-presentation';
import {adaptationCopy} from '../../src/lib/brain/web-narration';
void test('word reveal preserves text, emphasis, citations and table structure in four languages',()=>{
 for(const text of ['Check the guidance.','Tarkista ohjeet.','Läs anvisningarna.','Прочитайте инструкции.']){
  const md=`**${text}** [1](#source-1)\n\n| A | B |\n| --- | --- |\n| 1 | 2 |`;
  const html=renderToStaticMarkup(createElement(Markdown,{remarkPlugins:[remarkGfm],rehypePlugins:[rehypeAnswerWords],children:md}));
  const plain=renderToStaticMarkup(createElement(Markdown,{remarkPlugins:[remarkGfm],children:md}));
  assert.equal(html.replace(/<span class="brain-answer-word" style="--word-index:\d+">(.*?)<\/span>/gs,'$1'),plain);
  const indices=[...html.matchAll(/--word-index:(\d+)/g)].map(m=>Number(m[1]));
  assert.deepEqual(indices,indices.map((_,i)=>i));
 }
});
void test('only generated trailing licence text moves; ordinary licensing answers and credits are preserved',()=>{
 const cc='[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)';
 const body='An answer with [1](#source-1).';
 assert.deepEqual(answerPresentation(body+'\n\n'+cc),{body,attribution:cc});
 assert.equal(answerPresentation('This page uses '+cc).body,'This page uses '+cc);
 assert.equal(answerPresentation(cc).body,cc);
 for(const text of Object.values(adaptationCopy)){
  const credit=text+' [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).';
  assert.deepEqual(answerPresentation(body+'\n\n'+credit+'\n\n'+cc),{body,attribution:credit+'\n\n'+cc});
 }
});
