# RA Markerless – Campus Anchieta

App de **Realidade Aumentada sem marcadores** (por localização/GPS) que mostra, pela câmera do celular, um **pino de localização sobre cada prédio** do Campus Prof. Pedro C. Fornari (UniAnchieta, Jundiaí/SP), com o **nome do prédio logo acima** e a distância até o usuário.

Atividade 03 – Realidade Aumentada Markerless · Grupo Anchieta · Prof. Clayton Valdo

**Pontos mapeados:** Prédio 1, Prédio 2, Prédio 3, Prédio 4 e Anfiteatro (Biblioteca e Prédio Administrativo opcionais).

## Como usar

1. Abra o link do app no celular (Chrome no Android, Safari no iPhone). O link precisa ser **HTTPS**.
2. Toque em **Iniciar Realidade Aumentada** e permita **câmera**, **localização** e **sensores de movimento**.
3. No campus, a pelo menos 50 m dos prédios, gire devagar: cada prédio aparece com o pino vermelho e o nome.
4. Fora do campus, use o **Modo simulação** (`ar.html?sim=campus`). Setas do teclado ou botões na tela fazem você "andar".

## Calibrar as coordenadas (obrigatório antes de filmar)

As coordenadas iniciais em `js/config.js` são **aproximadas**. Para calibrar:

1. Abra `calibrar.html` (no celular ou no computador).
2. Para cada prédio, toque em **Tocar no mapa para posicionar** e toque no centro do telhado no mapa de satélite. Outra opção é ficar em frente ao prédio e usar **Usar minha posição atual (média do GPS)**.
3. Confira a tabela: todos os pares devem estar a **≥ 50 m**.
4. Toque em **Exportar config.js** e substitua o arquivo `js/config.js` do repositório pelo arquivo exportado.

Também edite em `js/config.js` o nome do grupo, os integrantes e os links (`linkApp`, `linkRepositorio`).

## Publicar no GitHub Pages

1. Crie um repositório público `ra-markerless-anchieta` no GitHub.
2. **Add file → Upload files**: envie todo o conteúdo desta pasta e clique em **Commit changes**.
3. **Settings → Pages → Deploy from a branch → main / (root) → Save**.
4. O app fica em `https://SEU-USUARIO.github.io/ra-markerless-anchieta/`.

## Estrutura

```
index.html        tela inicial
ar.html           tela de RA (A-Frame + AR.js)
calibrar.html     ferramenta de calibração (Leaflet + satélite)
entrega.html      página de entrega com links e QR Code
css/estilo.css    estilos
js/config.js      ★ dados do grupo e coordenadas dos prédios
js/geo.js         Haversine, rumo, calibração
js/componentes.js componente A-Frame "marcador-predio" (pino + nome)
js/app-ra.js      lógica da RA (GPS, radar, lista, anti-sobreposição, simulação)
js/calibrar.js    lógica da calibração
libs/             A-Frame 1.3.0, AR.js 3.4.5, Leaflet 1.9.4 (cópias locais)
docs/             documentação (HTML → PDF), roteiro do vídeo, capturas
```

## Tecnologias

A-Frame 1.3.0 (three.js) · AR.js 3.4.5 location-based (`gps-new-camera`, `gps-new-entity-place`) · Leaflet 1.9.4 · Geolocation, DeviceOrientation e getUserMedia · GitHub Pages.

## Gerar o PDF da documentação

Abra `docs/documentacao.html` no Google Chrome → **Ctrl+P** → **Salvar como PDF** → marque **Gráficos de plano de fundo** e desmarque **Cabeçalhos e rodapés**. O documento lê os dados do grupo e as coordenadas de `js/config.js`.
