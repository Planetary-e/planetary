import {verifyModel,offlineModel} from '../../src/offline-embedding.mjs'
import {realpathSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Fixed synthetic fixtures only. No provider, relay or persistent vector cache.
export async function embed(documents,questions){
  const start=performance.now()
  const dependencies=realpathSync(process.env.RESONANCE_DEPENDENCIES)
  const models=realpathSync(process.env.RESONANCE_MODELS)
  const model=await verifyModel(realpathSync(process.env.RESONANCE_CHECKOUT),models)
  assert.equal(model.revision,'3ac47f125a41961d13b397d0332866be2f9152e1')
  const root=join(dependencies,'node_modules/@huggingface/transformers')
  const version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version
  await offlineModel(dependencies,models)
  const {pipeline}=await import(pathToFileURL(join(root,'dist/transformers.node.mjs')).href)
  const pipe=await pipeline('feature-extraction',model.model,{dtype:'fp32',local_files_only:true,
    session_options:{intraOpNumThreads:2}})
  const loaded=performance.now()
  const vectors=new Map()
  const key=(s,q)=> (q?'search_query: ':'search_document: ')+s
  try{
    for(const [texts,q] of [[documents,false],[questions,true]]){
      for(const s of new Set(texts)){
        const k=key(s,q)
        const out=await pipe(k,{pooling:'mean',normalize:true})
        assert.equal(out.data.length,768)
        assert(out.data.every(Number.isFinite))
        vectors.set(k,new Float32Array(out.data))
      }
    }
  }finally{await pipe.dispose()}
  return {metadata:{...model,version,count:vectors.size,loadMs:Math.round(loaded-start),
      encodeAndCloseMs:Math.round(performance.now()-loaded)},
    clear:()=>{for(const v of vectors.values())v.fill(0);vectors.clear()},
    vector:(text,q)=>{const v=vectors.get(key(text,q));assert(v);return v}}
}
