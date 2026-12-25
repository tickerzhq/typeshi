import {STROKES,strokePath} from "./marks";
export const PATHS=STROKES.map(strokePath);
export const pressed=(bits:number)=>PATHS.filter((_,i)=>(bits>>i)&1).join("");
