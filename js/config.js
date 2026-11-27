/*
 * config.js — Configuração do projeto e dos pontos mapeados
 * Atividade 03 – Realidade Aumentada Markerless (Grupo Anchieta)
 *
 * Coordenadas CALIBRADAS a partir da imagem de satélite (centro do telhado
 * de cada prédio). Para ajustar, use calibrar.html e "Exportar config.js".
 */
window.RA_CONFIG = {
  "coordenadasCalibradas": true,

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
    "latitude": -23.214099,
    "longitude": -46.892385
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
      "descricao": "Bloco ao norte do Anfiteatro.",
      "latitude": -23.214334,
      "longitude": -46.891492,
      "altura": 14,
      "cor": "#1E88E5",
      "ativo": true
    },
    {
      "id": "predio2",
      "nome": "Prédio 2",
      "descricao": "Bloco no extremo norte do campus.",
      "latitude": -23.212853,
      "longitude": -46.892982,
      "altura": 14,
      "cor": "#43A047",
      "ativo": true
    },
    {
      "id": "predio3",
      "nome": "Prédio 3",
      "descricao": "Bloco entre o Prédio 2 e o Prédio 4.",
      "latitude": -23.21375,
      "longitude": -46.892821,
      "altura": 14,
      "cor": "#FB8C00",
      "ativo": true
    },
    {
      "id": "predio4",
      "nome": "Prédio 4",
      "descricao": "Prédio Aurum, a oeste do Prédio 3.",
      "latitude": -23.214323,
      "longitude": -46.893458,
      "altura": 14,
      "cor": "#8E24AA",
      "ativo": true
    },
    {
      "id": "anfiteatro",
      "nome": "Anfiteatro",
      "descricao": "Anfiteatro do campus, ao sul do Prédio 1.",
      "latitude": -23.215234,
      "longitude": -46.891173,
      "altura": 10,
      "cor": "#F9C21A",
      "ativo": true
    }
  ]
};
