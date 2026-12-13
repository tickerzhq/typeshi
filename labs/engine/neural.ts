import {encode,decode,train,TEST,TRAIN,latentExchange} from "./signals.ts";
import {learnTranslation,selectMessages,shuffledTraining} from "./translate.ts";

export function neural(seed:number) {
  const a=train(2*seed),b=train(2*seed+1);
  const pool=shuffledTraining(TRAIN,seed);
  const chosen=selectMessages(pool.map(x=>encode(a.sender,x)),4).map(i=>pool[i]);
  const binary=(inputs:number[])=>{
    const translate=learnTranslation(inputs.map(x=>[encode(a.sender,x),encode(b.sender,x)]));
    return TEST.filter(x=>decode(b.receiver,translate(encode(a.sender,x)))===x).length;
  };
  const latent=(n:number)=>latentExchange(a.sender,b.sender,b.receiver,pool.slice(0,n),TEST).hits;
  return {seed,total:TEST.length,
    partners:TEST.filter(x=>decode(a.receiver,encode(a.sender,x))===x).length,
    strangers:TEST.filter(x=>decode(b.receiver,encode(a.sender,x))===x).length,
    random4:binary(pool.slice(0,4)),chosen4:binary(chosen),random8:binary(pool.slice(0,8)),
    latent0:latent(0),latent4:latent(4),latent8:latent(8),latent16:latent(16)};
}
