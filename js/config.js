/*
 * config.js — Configuração do projeto e dos pontos mapeados
 * Atividade 03 – Realidade Aumentada Markerless (Grupo Anchieta)
 *
 * Este é o ÚNICO arquivo que precisa ser editado para adaptar o app:
 *   - "projeto": dados do grupo (aparecem na tela inicial e na documentação);
 *   - "pontos":  prédios que o app localiza (latitude/longitude em graus decimais, WGS84).
 *
 * IMPORTANTE: as coordenadas abaixo são APROXIMADAS (estimadas a partir do
 * endereço do campus e do mapa ilustrativo da atividade). Antes de gravar o
 * vídeo, abra "calibrar.html", posicione cada prédio (GPS no local ou toque no
 * mapa de satélite) e use o botão "Exportar config.js" para gerar a versão final
 * deste arquivo. Depois, substitua este arquivo no repositório.
 */
window.RA_CONFIG = {
  "coordenadasCalibradas": false,

  "projeto": {
    "titulo": "RA Markerless – Campus Anchieta",
    "atividade": "Atividade 03 – Realidade Aumentada Markerless",
    "instituicao": "Centro Universitário Padre Anchieta (UniAnchieta)",
    "professor": "Prof. Clayton Valdo",
    "grupo": "Grupo 20",
    "integrantes": [
      "Ryan Rodrigues Lanzo – RA 2301703",
      "Samuel Godoi Campos – RA 2301069"
  
    ],
    "linkApp": "https://ryanlanzo.github.io/ra-markerless-anchieta/",
    "linkRepositorio": "https://github.com/ryanlanzo/ra-markerless-anchieta"
  },

  "campus": {
    "nome": "Campus Prof. Pedro C. Fornari",
    "endereco": "Av. Dr. Adoniro Ladeira, 94 – Vila Jundiainópolis, Jundiaí/SP",
    "latitude": -23.21856,
    "longitude": -46.88918
  },

  "regras": {
    "distanciaMinimaEntrePontos": 50,
    "distanciaMaximaVisivel": 2000,
    "raioDeChegada": 15,
    "precisaoMinimaGps": 60
  },

  "pontos": [
    {
      "id": "predio1",
      "nome": "Prédio 1",
      "descricao": "Bloco de salas de aula próximo ao anfiteatro.",
      "latitude": -23.219102,
      "longitude": -46.889473,
      "altura": 14,
      "cor": "#1E88E5",
      "ativo": true
    },
    {
      "id": "predio2",
      "nome": "Prédio 2",
      "descricao": "Bloco ao lado da biblioteca (laboratórios).",
      "latitude": -23.21847,
      "longitude": -46.88791,
      "altura": 14,
      "cor": "#43A047",
      "ativo": true
    },
    {
      "id": "predio3",
      "nome": "Prédio 3",
      "descricao": "Bloco central, entre o Prédio 4 e o Prédio 2.",
      "latitude": -23.218109,
      "longitude": -46.888985,
      "altura": 14,
      "cor": "#FB8C00",
      "ativo": true
    },
    {
      "id": "predio4",
      "nome": "Prédio 4",
      "descricao": "Bloco ao norte do campus, perto da cantina.",
      "latitude": -23.217567,
      "longitude": -46.889766,
      "altura": 14,
      "cor": "#8E24AA",
      "ativo": true
    },
    {
      "id": "anfiteatro",
      "nome": "Anfiteatro",
      "descricao": "Anfiteatro do campus, junto à área esportiva.",
      "latitude": -23.218921,
      "longitude": -46.890352,
      "altura": 10,
      "cor": "#F9C21A",
      "ativo": true
    },
    {
      "id": "biblioteca",
      "nome": "Biblioteca",
      "descricao": "Ponto opcional (desativado por padrão: fica colado ao Prédio 2).",
      "latitude": -23.21856,
      "longitude": -46.888447,
      "altura": 10,
      "cor": "#00897B",
      "ativo": false
    },
    {
      "id": "administrativo",
      "nome": "Prédio Administrativo",
      "descricao": "Ponto opcional (desativado por padrão).",
      "latitude": -23.218741,
      "longitude": -46.888887,
      "altura": 10,
      "cor": "#546E7A",
      "ativo": false
    }
  ]
};
