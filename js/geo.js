/*
 * geo.js — Funções geográficas e de configuração compartilhadas
 * (usado pela tela de RA, pela calibração, pela tela inicial e pela documentação)
 */
(function (global) {
  'use strict';

  var RAIO_TERRA = 6371000; // metros (raio médio da Terra)
  var CHAVE_CALIBRACAO = 'raAnchieta.calibracao.v1';

  function rad(g) { return g * Math.PI / 180; }
  function graus(r) { return r * 180 / Math.PI; }
  function normalizar360(g) { return ((g % 360) + 360) % 360; }

  /** Distância em metros entre dois pontos {latitude, longitude} (fórmula de Haversine). */
  function distancia(a, b) {
    var dLat = rad(b.latitude - a.latitude);
    var dLon = rad(b.longitude - a.longitude);
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * RAIO_TERRA * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  /** Rumo (azimute) inicial de a para b, em graus a partir do Norte, sentido horário (0–360). */
  function rumo(a, b) {
    var f1 = rad(a.latitude), f2 = rad(b.latitude), dl = rad(b.longitude - a.longitude);
    var y = Math.sin(dl) * Math.cos(f2);
    var x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
    return normalizar360(graus(Math.atan2(y, x)));
  }

  /** Desloca um ponto "metros" na direção "rumoGraus" (usado no modo simulação). */
  function deslocar(p, metros, rumoGraus) {
    var d = metros / RAIO_TERRA, t = rad(rumoGraus);
    var f1 = rad(p.latitude), l1 = rad(p.longitude);
    var f2 = Math.asin(Math.sin(f1) * Math.cos(d) + Math.cos(f1) * Math.sin(d) * Math.cos(t));
    var l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(f1), Math.cos(d) - Math.sin(f1) * Math.sin(f2));
    return { latitude: graus(f2), longitude: graus(l2) };
  }

  function pontoCardeal(g) {
    var nomes = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
    return nomes[Math.round(normalizar360(g) / 45) % 8];
  }

  function formatarDistancia(m) {
    if (m == null || isNaN(m)) return '—';
    if (m < 1000) return Math.round(m) + ' m';
    var km = m / 1000, casas = m < 10000 ? 2 : 1;
    return String(Number(km.toFixed(casas))).replace('.', ',') + ' km';
  }

  function formatarCoord(v) { return Number(v).toFixed(6); }

  /* ---------- Calibração (guardada no navegador do aparelho) ---------- */

  function lerCalibracao() {
    try { return JSON.parse(localStorage.getItem(CHAVE_CALIBRACAO)) || {}; }
    catch (e) { return {}; }
  }
  function salvarCalibracao(obj) {
    try { localStorage.setItem(CHAVE_CALIBRACAO, JSON.stringify(obj)); return true; }
    catch (e) { return false; }
  }
  function limparCalibracao() {
    try { localStorage.removeItem(CHAVE_CALIBRACAO); } catch (e) { /* sem storage */ }
  }
  function temCalibracaoLocal() { return Object.keys(lerCalibracao()).length > 0; }

  /** Todos os pontos do config.js, com a calibração local (se houver) aplicada por cima. */
  function todosPontos() {
    var cal = lerCalibracao();
    return global.RA_CONFIG.pontos.map(function (p) {
      var c = cal[p.id];
      var copia = Object.assign({}, p, { calibradoLocalmente: false });
      if (c) {
        if (typeof c.latitude === 'number') copia.latitude = c.latitude;
        if (typeof c.longitude === 'number') copia.longitude = c.longitude;
        if (typeof c.ativo === 'boolean') copia.ativo = c.ativo;
        copia.calibradoLocalmente = true;
      }
      return copia;
    });
  }

  function pontosAtivos() { return todosPontos().filter(function (p) { return p.ativo; }); }

  /** Pares de pontos mais próximos que "minimo" metros (validação da regra dos 50 m). */
  function paresProximos(pontos, minimo) {
    var r = [];
    for (var i = 0; i < pontos.length; i++) {
      for (var j = i + 1; j < pontos.length; j++) {
        var d = distancia(pontos[i], pontos[j]);
        if (d < minimo) r.push({ a: pontos[i], b: pontos[j], distancia: d });
      }
    }
    return r;
  }

  /** Centro geométrico dos pontos (para centralizar mapas). */
  function centro(pontos) {
    if (!pontos.length) return { latitude: global.RA_CONFIG.campus.latitude, longitude: global.RA_CONFIG.campus.longitude };
    var la = 0, lo = 0;
    pontos.forEach(function (p) { la += p.latitude; lo += p.longitude; });
    return { latitude: la / pontos.length, longitude: lo / pontos.length };
  }

  /** Gera o texto completo de um novo js/config.js com as coordenadas calibradas. */
  function gerarConfigJs(pontos) {
    var cfg = JSON.parse(JSON.stringify(global.RA_CONFIG));
    cfg.coordenadasCalibradas = true;
    cfg.pontos = pontos.map(function (p) {
      return {
        id: p.id, nome: p.nome, descricao: p.descricao,
        latitude: Number(Number(p.latitude).toFixed(6)),
        longitude: Number(Number(p.longitude).toFixed(6)),
        altura: p.altura, cor: p.cor, ativo: p.ativo
      };
    });
    var agora = new Date();
    var cabecalho =
      '/*\n' +
      ' * config.js — Configuração do projeto e dos pontos mapeados\n' +
      ' * Atividade 03 – Realidade Aumentada Markerless (Grupo Anchieta)\n' +
      ' *\n' +
      ' * Coordenadas CALIBRADAS com a ferramenta calibrar.html em ' +
      agora.toLocaleDateString('pt-BR') + ' ' + agora.toLocaleTimeString('pt-BR') + '.\n' +
      ' */\n';
    return cabecalho + 'window.RA_CONFIG = ' + JSON.stringify(cfg, null, 2) + ';\n';
  }

  global.Geo = {
    distancia: distancia,
    rumo: rumo,
    deslocar: deslocar,
    pontoCardeal: pontoCardeal,
    formatarDistancia: formatarDistancia,
    formatarCoord: formatarCoord,
    normalizar360: normalizar360,
    lerCalibracao: lerCalibracao,
    salvarCalibracao: salvarCalibracao,
    limparCalibracao: limparCalibracao,
    temCalibracaoLocal: temCalibracaoLocal,
    todosPontos: todosPontos,
    pontosAtivos: pontosAtivos,
    paresProximos: paresProximos,
    centro: centro,
    gerarConfigJs: gerarConfigJs
  };
})(window);
