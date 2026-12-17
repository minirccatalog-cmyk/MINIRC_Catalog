import kernel from './rust-merge/field_merge.wasm';
import worker from './catalog-worker.js';
const wasm=new WebAssembly.Instance(kernel);
export default {fetch(request,env,ctx){return worker.fetch(request,{...env,MERGE_ENGINE:wasm},ctx)}};
