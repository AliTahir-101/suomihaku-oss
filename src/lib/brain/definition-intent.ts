import {placeMentions} from './place-mentions';
/** Only unambiguous requests for an existing reviewed definition bypass planning. */
export function explicitDefinitionTopic(question:string){
 const q=question.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 if(placeMentions(question).length || /\d|how many|how much|montako|kuinka moni|hur manga|hur mycket|сколько|\bshow\b|\bcompare\b/iu.test(q))return null;
 if(!/(?:\bdefine\b|\bdefinition\b|\bmeaning\b|\bmean[?!.\s]*$|tarkoitt|betyder|означ|определ|что такое)/iu.test(q))return null;
 if(/(?:frost|pakkaspaiv|морозн|recorded rain|havaittu sade|nederbord)/iu.test(q))return 'weather-definition' as const;
 if(/(?:population|growth|vakiluku|vaesto|folkmangd|befolkning|населен)/iu.test(q))return 'population-definition' as const;
 return null;
}
