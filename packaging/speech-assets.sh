# Source inside the empty Speech staging folder. The caller sets bench.
get(){ curl -fsSL --retry 2 --proto '=https' "$1" -o "$2"; }
mkdir para English Spanish pocket
for name in config.json encoder-model.int8.onnx decoder_joint-model.int8.onnx vocab.txt nemo128.onnx; do
  get "https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx/resolve/14bad591109f9512ad41f964d38c55b3c5d4a67e/$name" "para/$name"
done
base=https://huggingface.co/kyutai/pocket-tts-without-voice-cloning/resolve
for spec in english:a7056f505a4a8ca72d8b5fb1440071d6f1a35739:00eac05ed3d16bdc3f6b5d598874019c34a89214:alba spanish:1e08e6a23401048648a9fdcfde2f89348215c2a7:4e1e0a3e611c51c0b4ed8174fc10f32a54644303:lola; do
  IFS=: read -r lang weights tokens voice <<< "$spec"
  get "$base/$weights/languages/$lang/model.safetensors" "pocket/$lang.safetensors"
  get "$base/$tokens/languages/$lang/tokenizer.json" "pocket/$lang.json"
  get "$base/a7056f505a4a8ca72d8b5fb1440071d6f1a35739/languages/$lang/embeddings/$voice.safetensors" "pocket/$voice.safetensors"
done
  for spec in English:4dcc9713be5071ef43e510f72b1eefcb2f99cb04 Spanish:d6ec32aa1a39472ad6cd82681f458d18e9ea394e; do
    lang=${spec%:*}
    for file in tokenizer.json model_quant.onnx; do
      curl -fsSL --retry 2 --proto '=https' "https://huggingface.co/videosdk-live/Namo-Turn-Detector-v1-$lang/resolve/${spec#*:}/$file" -o "$lang/$file"
    done
  done
get https://huggingface.co/pipecat-ai/smart-turn-v3/resolve/f766f81d3cfdf7737ac64aad813d91bbfd56bf93/smart-turn-v3.2-cpu.onnx smart.onnx
{
  grep -E '  (pocket|para)/' "$bench/weights.sha256"
  grep -E '  (English|Spanish)/' "$bench/preview_weights.sha256"
  grep '  smart.onnx$' "$bench/turn_weights.sha256"
} | verify_weights
