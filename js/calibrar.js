/*
 * calibrar.js — Ferramenta de calibração das coordenadas (calibrar.html)
 *
 * Permite definir a latitude/longitude de cada prédio de 3 formas:
 *   a) tocando no mapa de satélite;  b) arrastando o pino;  c) média de leituras do GPS no local.
 * A calibração é salva no localStorage (o app de RA a usa automaticamente) e pode ser
 * exportada como um novo js/config.js para publicar no repositório.
 */
(function () {
  'use strict';

  var cfg = window.RA_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var pontos = Geo.todosPontos();
  var selecionadoId = pontos[0].id;
  var modoMapa = false;
  $('minimo').textContent = cfg.regras.distanciaMinimaEntrePontos;

  /* ---------------- Mapa (Leaflet) ---------------- */
  var satelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxNativeZoom: 19, maxZoom: 21, attribution: 'Imagens © Esri, Maxar, Earthstar Geographics'
  });
  var ruas = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxNativeZoom: 19, maxZoom: 21, attribution: '© colaboradores do OpenStreetMap'
  });
  var centro = Geo.centro(pontos.filter(function (p) { return p.ativo; }));
  var mapa = L.map('mapa', { layers: [satelite], zoomControl: true })
    .setView([centro.latitude, centro.longitude], 17);
  L.control.layers({ 'Satélite': satelite, 'Ruas': ruas }).addTo(mapa);
  L.control.scale({ imperial: false }).addTo(mapa);

  var marcadores = {};
  function icone(sel) {
    return L.divIcon({ className: '', html: '<div class="pino-mapa' + (sel ? ' selecionado' : '') + '"></div>',
                       iconSize: [26, 26], iconAnchor: [13, 30] });
  }
  pontos.forEach(function (p) {
    var m = L.marker([p.latitude, p.longitude], { draggable: true, icon: icone(p.id === selecionadoId),
                                                   opacity: p.ativo ? 1 : 0.5 })
      .addTo(mapa)
      .bindTooltip(p.nome, { permanent: true, direction: 'top', offset: [0, -30], className: 'rotulo-mapa' });
    m.on('click', function () { selecionar(p.id); });
    m.on('dragend', function () {
      var ll = m.getLatLng();
      selecionar(p.id);
      definirPosicao(p.id, ll.lat, ll.lng);
    });
    marcadores[p.id] = m;
  });

  mapa.on('click', function (e) {
    if (!modoMapa) return;
    definirPosicao(selecionadoId, e.latlng.lat, e.latlng.lng);
    alternarModoMapa(false);
  });

  /* ---------------- Seleção e edição ---------------- */
  function pontoSelecionado() { return pontos.filter(function (p) { return p.id === selecionadoId; })[0]; }

  function montarSeletor() {
    $('seletor').innerHTML = pontos.map(function (p) {
      return '<button data-id="' + p.id + '" class="' + (p.id === selecionadoId ? 'ativo' : '') + '"' +
        (p.ativo ? '' : ' style="opacity:.55"') + '>' +
        '<span class="bolinha" style="background:' + p.cor + '"></span>' + p.nome + '</button>';
    }).join('');
  }
  $('seletor').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) selecionar(b.getAttribute('data-id'), true);
  });

  function selecionar(id, centralizar) {
    selecionadoId = id;
    var p = pontoSelecionado();
    Object.keys(marcadores).forEach(function (k) { marcadores[k].setIcon(icone(k === id)); });
    $('campoLat').value = Geo.formatarCoord(p.latitude);
    $('campoLon').value = Geo.formatarCoord(p.longitude);
    $('campoAtivo').checked = !!p.ativo;
    montarSeletor();
    if (centralizar) mapa.panTo([p.latitude, p.longitude]);
  }

  function definirPosicao(id, lat, lon) {
    var p = pontos.filter(function (x) { return x.id === id; })[0];
    p.latitude = Number(lat.toFixed(6));
    p.longitude = Number(lon.toFixed(6));
    marcadores[id].setLatLng([p.latitude, p.longitude]);
    if (id === selecionadoId) {
      $('campoLat').value = Geo.formatarCoord(p.latitude);
      $('campoLon').value = Geo.formatarCoord(p.longitude);
    }
    salvar();
  }

  function aoEditarCampos() {
    var lat = parseFloat($('campoLat').value), lon = parseFloat($('campoLon').value);
    if (isNaN(lat) || isNaN(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
    definirPosicao(selecionadoId, lat, lon);
    mapa.panTo([lat, lon]);
  }
  $('campoLat').addEventListener('change', aoEditarCampos);
  $('campoLon').addEventListener('change', aoEditarCampos);
  $('campoAtivo').addEventListener('change', function () {
    var p = pontoSelecionado();
    p.ativo = $('campoAtivo').checked;
    marcadores[p.id].setOpacity(p.ativo ? 1 : 0.5);
    montarSeletor();
    salvar();
  });

  /* ---------------- Modo "tocar no mapa" ---------------- */
  function alternarModoMapa(ligar) {
    modoMapa = ligar;
    $('btnMapa').textContent = ligar ? '✋ Agora toque no mapa (ou toque aqui para cancelar)' : '🗺️ Tocar no mapa para posicionar';
    $('mapa').style.cursor = ligar ? 'crosshair' : '';
    if (ligar) $('mapa').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('btnMapa').addEventListener('click', function () { alternarModoMapa(!modoMapa); });

  /* ---------------- GPS (média ponderada pela precisão) ---------------- */
  var marcadorUsuario = null, circuloPrecisao = null;
  $('btnGps').addEventListener('click', function () {
    if (!navigator.geolocation) { $('progressoGps').textContent = 'Este navegador não oferece GPS.'; return; }
    var alvo = 8, limiteMs = 25000, precisaoMax = 30, amostras = [];
    var idPonto = selecionadoId;
    $('btnGps').disabled = true;
    $('progressoGps').textContent = 'Lendo o GPS… (até ' + Math.round(limiteMs / 1000) + ' s)';

    var terminou = false;
    // lê o GPS repetidamente (uma leitura nova por segundo) até juntar "alvo" amostras
    function ler() {
      if (terminou) return;
      navigator.geolocation.getCurrentPosition(function (pos) {
        if (terminou) return;
        var c = pos.coords;
        mostrarUsuario(c.latitude, c.longitude, c.accuracy);
        if (c.accuracy <= precisaoMax) amostras.push({ lat: c.latitude, lon: c.longitude, peso: 1 / (c.accuracy * c.accuracy) });
        $('progressoGps').textContent = 'Amostras válidas: ' + amostras.length + '/' + alvo +
          ' · precisão atual ±' + Math.round(c.accuracy) + ' m';
        if (amostras.length >= alvo) terminar(); else setTimeout(ler, 1000);
      }, function (err) {
        if (err.code === 1) {
          $('progressoGps').textContent = 'Permissão de localização negada.';
          terminar(true);
        } else {
          setTimeout(ler, 1000);   // sem sinal ainda: tenta de novo até o tempo limite
        }
      }, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
    }
    ler();
    var timer = setTimeout(terminar, limiteMs);

    function terminar(comErro) {
      if (terminou) return;
      terminou = true;
      clearTimeout(timer);
      $('btnGps').disabled = false;
      if (comErro) return;
      if (!amostras.length) {
        $('progressoGps').textContent = 'Nenhuma leitura com precisão ≤ ' + precisaoMax + ' m. Vá para um local aberto e tente de novo.';
        return;
      }
      var soma = 0, la = 0, lo = 0;
      amostras.forEach(function (a) { soma += a.peso; la += a.lat * a.peso; lo += a.lon * a.peso; });
      definirPosicao(idPonto, la / soma, lo / soma);
      mapa.panTo([la / soma, lo / soma]);
      $('progressoGps').textContent = '✔ Posição definida pela média de ' + amostras.length + ' leituras.';
    }
  });

  function mostrarUsuario(lat, lon, acc) {
    if (!marcadorUsuario) {
      circuloPrecisao = L.circle([lat, lon], { radius: acc, color: '#1565C0', weight: 1, fillOpacity: 0.15 }).addTo(mapa);
      marcadorUsuario = L.circleMarker([lat, lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#1565C0', fillOpacity: 1 }).addTo(mapa);
    } else {
      circuloPrecisao.setLatLng([lat, lon]).setRadius(acc);
      marcadorUsuario.setLatLng([lat, lon]);
    }
  }

  /* ---------------- Tabela de distâncias ---------------- */
  function montarTabela() {
    var ativos = pontos.filter(function (p) { return p.ativo; });
    var min = cfg.regras.distanciaMinimaEntrePontos, linhas = [];
    for (var i = 0; i < ativos.length; i++) {
      for (var j = i + 1; j < ativos.length; j++) {
        var d = Geo.distancia(ativos[i], ativos[j]);
        linhas.push('<tr class="' + (d < min ? 'alerta' : '') + '"><td>' + ativos[i].nome + '</td><td>' + ativos[j].nome +
          '</td><td class="num">' + Geo.formatarDistancia(d) + (d < min ? ' ⚠' : '') + '</td></tr>');
      }
    }
    $('tabelaDistancias').innerHTML = linhas.join('') || '<tr><td colspan="3">Ative pelo menos 2 pontos.</td></tr>';
  }

  /* ---------------- Persistência e exportação ---------------- */
  function salvar() {
    var cal = {};
    pontos.forEach(function (p) { cal[p.id] = { latitude: p.latitude, longitude: p.longitude, ativo: p.ativo }; });
    Geo.salvarCalibracao(cal);
    montarTabela();
    if (!$('areaExportar').classList.contains('oculto')) $('textoExportar').value = Geo.gerarConfigJs(pontos);
  }

  $('btnExportar').addEventListener('click', function () {
    var texto = Geo.gerarConfigJs(pontos);
    $('textoExportar').value = texto;
    $('areaExportar').classList.remove('oculto');
    var blob = new Blob([texto], { type: 'text/javascript;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'config.js';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });

  $('btnCopiar').addEventListener('click', function () {
    var t = $('textoExportar');
    t.select();
    (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject())
      .then(function () { $('btnCopiar').textContent = '✔ Copiado!'; })
      .catch(function () { document.execCommand('copy'); $('btnCopiar').textContent = '✔ Copiado!'; });
    setTimeout(function () { $('btnCopiar').textContent = '📋 Copiar texto'; }, 2000);
  });

  $('btnRestaurar').addEventListener('click', function () {
    if (!confirm('Descartar a calibração salva neste aparelho e voltar às coordenadas do config.js?')) return;
    Geo.limparCalibracao();
    location.reload();
  });

  selecionar(selecionadoId);
  montarTabela();
})();
