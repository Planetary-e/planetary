"""Measure rendering only. Use stock voices and emit fictional audio to a temporary directory."""
from pathlib import Path
import sys, time, resource, json
from contextlib import redirect_stdout
import numpy as np
import soundfile as sf

lines = {
    'en': ['I have the draft ready for you.', 'The meeting moved from Tuesday to Thursday.',
           'Planetary has a new release.', 'Compare DeepSeek with Astra.', 'The Resonance test is complete.',
           'There are fifteen open issues and fifty new requests.'],
    'es': ['Tengo listo el borrador.', 'La reunión pasa del martes al jueves.',
           'Planetary tiene una nueva versión.', 'Compara DeepSeek con Astra.', 'La prueba de Resonance ha terminado.',
           'Tenemos quince tareas y cincuenta solicitudes nuevas.']
}
# Synthetic owner choices, made before listening. Never change stored text or model context.
spoken = {'en':{'DeepSeek':'Deep Seek','Planetary':'Planetary','Resonance':'Resonance'},
          'es':{'DeepSeek':'Dip Sik','Planetary':'Pláneteri','Resonance':'Résonans'}}

def tasks():
    for lang in lines:
        for i,line in enumerate(lines[lang]):
            for personalized in [False, True]:
                rendered = line
                if personalized:
                    for key, value in spoken[lang].items():
                        rendered=rendered.replace(key,value)
                    if rendered==line: continue
                yield dict(lang=lang,text=line,rendered=rendered,kind='pronounce' if personalized else 'plain',
                           path=f'{lang}-{i}{"-custom" if personalized else ""}.wav')

def kokoro(lang):
    import onnxruntime as rt
    from kokoro_onnx import Kokoro
    opts=rt.SessionOptions()
    opts.intra_op_num_threads=4
    session=rt.InferenceSession('kokoro-v1.0.onnx',opts,providers=['CPUExecutionProvider'])
    tts=Kokoro.from_session(session,'voices-v1.0.bin')
    voice, locale=('af_heart','en-us') if lang=='en' else ('ef_dora','es')
    def render(text):
        data,rate=tts.create(text,voice=voice,lang=locale)
        yield data,rate
    return render

def pocket(lang):
    import torch
    from pocket_tts import TTSModel
    from pocket_tts.utils.config import CONFIGS_DIR
    torch.set_num_threads(4)
    name,voice=('english','alba') if lang=='en' else ('spanish','lola')
    config=(CONFIGS_DIR/(name+'.yaml')).read_text()
    for line in config.splitlines():
        if line.startswith('weights_path:') or line.strip().startswith('tokenizer_path:'):
            suffix='json' if 'tokenizer' in line else 'safetensors'
            config=config.replace(line.split(': ',1)[1],str(Path(f'pocket/{name}.{suffix}').resolve()))
    local=Path(f'pocket/{name}.yaml')
    local.write_text(config)
    tts=TTSModel.load_model(config=local)
    state=tts.get_state_for_audio_prompt(Path(f'pocket/{voice}.safetensors'))
    def render(text):
        torch.manual_seed(42)
        for part in tts.generate_audio_stream(state,text):
            yield part.detach().cpu().numpy().reshape(-1),tts.sample_rate
    return render

def chatter(lang):
    import torch
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    torch.set_num_threads(4)
    tts=ChatterboxMultilingualTTS.from_local('cb',device='cpu')
    def render(text):
        torch.manual_seed(42)
        audio=tts.generate(text,language_id=lang)
        yield audio.detach().cpu().numpy().reshape(-1),tts.sr
    return render

if __name__=='__main__':
    engine=sys.argv[1]
    cases=list(tasks())
    Path('speech.json').write_text(json.dumps(cases,ensure_ascii=False,indent=2))
    Path(engine).mkdir(exist_ok=True)
    if engine=='native': sys.exit()
    for lang in lines:
        t=time.perf_counter()
        with redirect_stdout(sys.stderr):
            render={'kokoro':kokoro,'pocketvoice':pocket,'chatter':chatter}[engine](lang)
        print(lang,'load_ms',round((time.perf_counter()-t)*1000),file=sys.stderr)
        for item in cases:
            if item['lang']!=lang: continue
            start=time.perf_counter()
            parts=[]
            for data, rate in render(item['rendered']):
                if not data.size: continue
                if not parts: first=time.perf_counter()
                parts.append(data)
            end=time.perf_counter()
            audio=np.concatenate(parts)
            assert np.isfinite(audio).all() and np.max(np.abs(audio))>0.01
            sf.write(Path(engine)/item['path'],audio,rate)
            print(json.dumps(dict(path=item['path'],first_ms=(first-start)*1000,ms=(end-start)*1000,
                                  seconds=audio.size/rate)),flush=True)
    print('peak_bytes',resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,file=sys.stderr)
