# SFC 26 — prévia jogável isolada

Abrir: https://nelsontavares8945-beep.github.io/sfc26-previa-jogavel-isolada/

Prévia web baseada no `assets/index.html` extraído do APK SFC26-fluido2-android10-corrigido.apk (SHA-256 da base: `0d6113282aec573c763d8eccc98d53ecbe7171b2f0e84d1227c4288b35e0a2b3`). O APK original não foi alterado nem reempacotado.

## Melhorias integradas
- Gráficos locais via Chart.js 2.9.4 e dados de carreira; sem números demonstrativos.
- Replay 2D: Matter.js move a bola SVG segundo eventos V2, sem alterar resultado ou save. Não é partida 3D.
- Áudio opcional: sinal curto sintetizado com Web Audio após toque do jogador; sem chamada remota para áudio.
- Carregador contorna a compressão gzip do GitHub Pages: valida o tamanho descomprimido de cada parte da base (38.895.410 bytes no total).

## Teste e limites
Aguarde o download inicial (~39 MB). Crie uma carreira descartável; os dados deste navegador são independentes dos saves do APK. Gráficos precisam de dados de carreira; os efeitos de replay só aparecem durante um replay. APK não foi gerado. O teste de Android 10/WebView ainda é necessário.

Dependências locais: Chart.js 2.9.4, Matter.js 0.20.0 e Howler.js 2.2.4 (distribuído no bundle; o efeito sonoro atual usa Web Audio). Licenças MIT em `LICENSE-Chart.js.txt` e `sfc-audio-physics/vendor/`.

## Jarvis — assistente de programação gratuito

Abra o [Jarvis](https://nelsontavares8945-beep.github.io/sfc26-previa-jogavel-isolada/assistente.html) no celular ou computador. No celular, toque em **Instalar no celular** (ou use “Adicionar à Tela de Início” no menu do navegador). A página é uma PWA instalável; o modo de IA no aparelho precisa de navegador com WebGPU e baixa um modelo de código pequeno na primeira utilização. As mensagens rodam localmente, sem cobrança por uso; a qualidade é inferior à de modelos grandes na nuvem e depende do aparelho.

O APK Android será publicado em [Releases do Jarvis](https://github.com/nelsontavares8945-beep/sfc26-previa-jogavel-isolada/releases) quando o build terminar. Ele inclui o app Jarvis e precisa de internet na primeira vez para baixar o modelo local.

No computador, instale o [Ollama](https://ollama.com/download), execute `ollama pull qwen2.5-coder:3b` e conecte-o pela página. Você também pode carregar um repositório GitHub e escolher arquivos para contexto. A página só lê o GitHub; ela não edita nem envia alterações. Para um repositório privado, use um token fine-grained somente com permissão de leitura de conteúdo; o token fica apenas na memória da aba e é enviado ao GitHub.

Para assistência dentro do editor, instale a extensão gratuita [Twinny para VS Code](https://marketplace.visualstudio.com/items?itemName=rjmacarthy.twinny) e configure-a para usar o Ollama. Veja o [guia rápido do Twinny](https://docs.twinny.dev/getting-started/quick-start/). O desempenho depende do computador ou celular e do modelo instalado.