# SFC 26 — prévia jogável isolada

**Abrir a prévia:** https://nelsontavares8945-beep.github.io/sfc26-previa-jogavel-isolada/

Esta cópia usa o `assets/index.html` extraído do APK `SFC26-fluido2-android10-corrigido.apk` (SHA-256 da base: `0d6113282aec573c763d8eccc98d53ecbe7171b2f0e84d1227c4288b35e0a2b3`). O APK original não foi alterado, reempacotado ou assinado; o jogo publicado é uma prévia web separada, não um APK novo.

## Mudanças realmente integradas
- **Gráficos da carreira:** Chart.js 2.9.4 e adaptador local leem tabela e partidas já registradas pelo estado do motor. Sem números demonstrativos; painel vazio se não houver dados suficientes.
- **Replay 2D:** Matter.js 0.20.0 move a bola SVG em resposta a eventos do replay V2. É efeito visual no replay; não altera resultado, motor nem save, e não converte a partida em 3D.
- **Áudio opcional:** Howler.js 2.2.4; toque original curto, ativado somente após tocar em “Ativar som”. Sem chamadas de rede para áudio.
- Os scripts e licenças das dependências estão neste repositório. O carregador divide a página-base em três arquivos abaixo do limite de envio pelo GitHub e remonta o HTML no navegador.

## Como testar
Abra o link e aguarde o carregamento inicial dos dados (HTML-base ~38,9 MB). No jogo, crie/abra uma carreira para gerar dados da tabela; veja o painel de gráficos no dashboard. Durante um replay, confira a bola em movimento e, se quiser, toque em **Ativar som**. São comportamentos aditivos; caso alguma tela/campo não exista, o motor original continua como fallback.

## Separação e limitações
- É uma prévia pública, não um APK instalado; teste no Android 10/WebView é necessário antes de empacotar um aplicativo.
- Saves não são transferidos nem sincronizados com o APK. A prévia web mantém os dados do navegador separados; use uma carreira descartável para testar.
- O áudio não toca até consentimento por toque. A física é somente apresentação 2D, não altera eventos nem grava coordenadas.
- A base inclui recursos próprios do jogo; preserve este uso apenas para a prévia autorizada do projeto.
- Dependências: Chart.js 2.9.4, Howler.js 2.2.4 e Matter.js 0.20.0, sob MIT; os avisos estão em `LICENSE-Chart.js.txt` e `sfc-audio-physics/vendor/`.
