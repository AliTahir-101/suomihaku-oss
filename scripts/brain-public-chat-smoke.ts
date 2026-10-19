import {loadLocalDatabase} from './local-env';
import {localChatRead} from '../src/lib/brain/local';
import {answerWithTools} from '../src/lib/brain/agent-provider';
loadLocalDatabase();process.env.BRAIN_CHAT_PROVIDER='ollama';
for(const topic of ['languages','services','employment','rents','crime','arrivals'] as const){
 const detail={languages:'ur',services:'kirjasto',employment:'',rents:'2',crime:'',arrivals:'586'}[topic];
 const result=await localChatRead({topic,detail,areas:['KU179'],year:'latest',language:'en'});
 console.log(topic,result.markdown.slice(0,1700));
}
const result=await answerWithTools([{role:'user',content:'how many people speak urdu in jyvaskyla'}],'en',AbortSignal.timeout(60000),true,localChatRead,d=>console.log('decision',d));
console.log('model-result',JSON.stringify(result));
