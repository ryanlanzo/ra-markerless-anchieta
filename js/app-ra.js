/*
 * app-ra.js — Lógica da tela de Realidade Aumentada (ar.html)
 *
 * Fluxo:
 *  1. Espera a cena A-Frame carregar (a câmera com gps-new-camera precisa existir);
 *  2. Cria uma entidade 3D para cada prédio ativo de js/config.js:
 *       gps-new-entity-place (posição lat/lon)  +  marcador-predio (pino + nome);
 *  3. A cada nova posição do GPS: calcula distância/rumo até cada prédio,
 *     atualiza os rótulos, a lista inferior, o destaque do mais próximo e o aviso de chegada;
 *  4. A cada 100 ms: lê a direção da câmera (bússola) e atualiza o radar e as setas.
 *
 * Modo simulação (para testar fora do campus): ar.html?sim=campus
 *   ou ar.html?sim=-23.2185,-46.8891   ou   ar.html?sim=predio1
 */
(function () {
  'use strict';

  var cfg = window.RA_CONFIG;
  var regras = cfg.regras;
  var params = new URLSearchParams(location.search);
  var ehMovel = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  var cena = document.getElementById('cena');
  var camEl = document.getElementById('camera');
  var $ = function (id) { return document.getElementById(id); };

  var pontos = Geo.pontosAtivos();
  var itens = [];                 // { ponto, el, distancia, rumo }
  var posicaoAtual = null;
  var rumoCamera = 0;             // direção para onde o celular aponta (graus, 0 = Norte)
  var dentroDoRaio = {};          // controle do aviso de chegada
  var maisProximoId = null;

  /* ---------------- Modo simulação ---------------- */
  var posSim = lerParametroSimulacao(params.get('sim'));
  var modoSimulacao = !!posSim;

  function lerParametroSimulacao(valor) {
    if (!valor) return null;
    if (valor === 'campus') {
      var c = Geo.centro(pontos);
      // começa ~120 m ao sul do centro, para ver todos os prédios "de longe"
      return Geo.deslocar(c, 120, 180);
    }
    var porId = Geo.todosPontos().filter(function (p) { return p.id === valor; })[0];
    if (porId) return Geo.deslocar(porId, 60, 180);  // 60 m ao sul do prédio escolhido
    var partes = valor.split(',').map(Number);
    if (partes.length === 2 && partes.every(function (n) { return !isNaN(n); })) {
      return { latitude: partes[0], longitude: partes[1] };
    }
    return null;
  }

  /* ---------------- Inicialização ---------------- */
  if (cena.hasLoaded) iniciar(); else cena.addEventListener('loaded', iniciar);

  function iniciar() {
    pontos.forEach(function (p) {
      var el = document.createElement('a-entity');
      el.setAttribute('gps-new-entity-place', { latitude: p.latitude, longitude: p.longitude });
      el.setAttribute('marcador-predio', { nome: p.nome, cor: p.cor || '#1E88E5', altura: p.altura || 12 });
      el.classList.add('clicavel');
      el.addEventListener('click', function () { abrirCartao(p.id); });
      cena.appendChild(el);
      itens.push({ ponto: p, el: el, distancia: null, rumo: null });
    });

    camEl.addEventListener('gps-camera-update-position', function (e) {
      atualizarPosicao(e.detail.position);
    });

    // suaviza a leitura da bússola/giroscópio (reduz o "tremido" dos marcadores).
    // O gps-new-camera cria o controle sem parâmetros, então ajustamos direto no objeto.
    if (ehMovel) {
      setTimeout(function () {
        var ctl = camEl.components['arjs-device-orientation-controls'];
        if (ctl && ctl._orientationControls) ctl._orientationControls.smoothingFactor = 0.2;
      }, 300);
    }

    if (modoSimulacao) iniciarSimulacao(); else monitorarPrecisaoGps();

    setInterval(atualizarOrientacao, 100);
    montarLista();
    mostrarAvisosIniciais();
    manterTelaLigada();
  }

  /* ---------------- GPS ---------------- */
  function atualizarPosicao(pos) {
    posicaoAtual = { latitude: pos.latitude, longitude: pos.longitude };
    var menor = Infinity;
    maisProximoId = null;

    itens.forEach(function (it) {
      it.distancia = Geo.distancia(posicaoAtual, it.ponto);
      it.rumo = Geo.rumo(posicaoAtual, it.ponto);
      var comp = it.el.components['marcador-predio'];
      if (comp) comp.definirDistancia(it.distancia);
      it.el.object3D.visible = it.distancia <= regras.distanciaMaximaVisivel;
      if (it.distancia < menor) { menor = it.distancia; maisProximoId = it.ponto.id; }
      verificarChegada(it);
    });

    itens.forEach(function (it) {
      var comp = it.el.components['marcador-predio'];
      if (comp) comp.definirDestaque(it.ponto.id === maisProximoId);
    });

    organizarRotulos();
    atualizarAvisoDistancia(menor);
    montarLista();
    if (cartaoAbertoId) preencherCartao(cartaoAbertoId);
  }

  /*
   * Anti-sobreposição: percorre os marcadores do mais próximo para o mais distante.
   * Se o rótulo de um marcador cair (em ângulo, visto pelo usuário) sobre um marcador
   * mais próximo, ele é elevado até ficar acima — com uma haste até o ponto real.
   */
  function organizarRotulos() {
    if (!posicaoAtual) return;
    var graus = function (r) { return r * 180 / Math.PI; };
    var alturaOlho = 1.6;
    var fatorMercator = 1 / Math.cos(posicaoAtual.latitude * Math.PI / 180); // unidades do mundo do AR.js
    var colocados = [];
    itens.filter(function (it) { return it.distancia != null && it.el.object3D.visible; })
      .sort(function (a, b) { return a.distancia - b.distancia; })
      .forEach(function (it) {
        var comp = it.el.components['marcador-predio'];
        if (!comp || !comp.data || !comp.calcularEscala) return;
        var d = Math.max(it.distancia * fatorMercator, 1);
        var s = comp.calcularEscala(d);
        var hTotal = comp.alturaPlano(s);
        var meiaLargura = graus(Math.atan((s * 0.47) / d));
        var ang = function (y) { return graus(Math.atan((y - alturaOlho) / d)); };
        var y = comp.data.altura;
        for (var tentativa = 0; tentativa < 8; tentativa++) {
          var baixo = ang(y), topo = ang(y + hTotal);
          var conflito = colocados.filter(function (c) {
            var dAz = Math.abs(((it.rumo - c.rumo + 540) % 360) - 180);
            return dAz < (c.meia + meiaLargura) * 0.95 && baixo < c.topo && topo > c.baixo;
          })[0];
          if (!conflito) break;
          // sobe até a ponta do pino ficar 1,5° acima do topo do marcador que está na frente
          y = d * Math.tan((conflito.topo + 1.5) * Math.PI / 180) + alturaOlho;
        }
        colocados.push({ rumo: it.rumo, meia: meiaLargura, baixo: ang(y), topo: ang(y + hTotal) });
        comp.definirDeslocamento(y - comp.data.altura);
        comp.definirOrdem(100 - colocados.length);   // o mais próximo fica por cima
      });
  }

  function verificarChegada(it) {
    var id = it.ponto.id;
    if (it.distancia <= regras.raioDeChegada && !dentroDoRaio[id]) {
      dentroDoRaio[id] = true;
      mostrarToast('📍 Você chegou: ' + it.ponto.nome);
      if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
    } else if (it.distancia > regras.raioDeChegada + 10) {
      dentroDoRaio[id] = false;
    }
  }

  function monitorarPrecisaoGps() {
    if (!window.isSecureContext) {
      definirStatus('erro', 'Abra por HTTPS');
      adicionarAviso('https', '🔒 O navegador só libera câmera e GPS em páginas <b>HTTPS</b> (ex.: GitHub Pages).');
      return;
    }
    if (!navigator.geolocation) { definirStatus('erro', 'Sem GPS'); return; }
    navigator.geolocation.watchPosition(function (p) {
      var acc = p.coords.accuracy;
      if (acc <= 15) definirStatus('ok', 'GPS ±' + Math.round(acc) + ' m');
      else if (acc <= regras.precisaoMinimaGps) definirStatus('medio', 'GPS ±' + Math.round(acc) + ' m');
      else definirStatus('erro', 'Precisão baixa (±' + Math.round(acc) + ' m)');
    }, function (err) {
      if (err.code === 1) {
        definirStatus('erro', 'Localização negada');
        adicionarAviso('negado', '📍 Permita o acesso à <b>localização</b> nas configurações do navegador e recarregue a página.');
      } else {
        definirStatus('erro', 'Procurando satélites…');
      }
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  }

  function definirStatus(nivel, texto) {
    $('statusGps').className = 'pilula status-' + nivel;
    $('textoGps').textContent = texto;
  }

  /* ---------------- Simulação ---------------- */
  function iniciarSimulacao() {
    var gpsCam = camEl.components['gps-new-camera'];
    function aplicar() {
      gpsCam.threeLoc.stopGps();   // desliga o GPS real
      gpsCam.threeLoc.fakeGps(posSim.longitude, posSim.latitude);
    }
    aplicar();
    camEl.addEventListener('play', aplicar);  // o AR.js religa o GPS real ao retomar a cena
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(aplicar, 50); });

    definirStatus('sim', 'SIMULAÇÃO');
    document.body.classList.add('em-simulacao');
    $('controleSim').classList.remove('oculto');

    var direcoes = { frente: 0, direita: 90, tras: 180, esquerda: 270 };
    function mover(qual) {
      posSim = Geo.deslocar(posSim, 5, rumoCamera + direcoes[qual]);
      aplicar();
    }
    $('controleSim').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) mover(b.getAttribute('data-mover'));
    });
    document.addEventListener('keydown', function (e) {
      var mapa = { ArrowUp: 'frente', KeyW: 'frente', ArrowDown: 'tras', KeyS: 'tras',
                   ArrowLeft: 'esquerda', KeyA: 'esquerda', ArrowRight: 'direita', KeyD: 'direita' };
      if (mapa[e.code]) { e.preventDefault(); mover(mapa[e.code]); }
    });
  }

  /* ---------------- Orientação, radar e setas ---------------- */
  var direcaoTmp = null;
  function atualizarOrientacao() {
    var cam = cena.camera;
    if (!cam || !window.THREE) return;
    direcaoTmp = direcaoTmp || new THREE.Vector3();
    cam.getWorldDirection(direcaoTmp);
    // mundo do AR.js: +X = Leste, -Z = Norte
    rumoCamera = Geo.normalizar360(Math.atan2(direcaoTmp.x, -direcaoTmp.z) * 180 / Math.PI);
    $('rumo').textContent = Math.round(rumoCamera) + '° ' + Geo.pontoCardeal(rumoCamera);
    desenharRadar();
    girarSetas();
  }

  /** Gira as setas da lista: 0° = em frente; positivo = à direita. */
  function anguloRelativo(rumoAlvo) { return ((rumoAlvo - rumoCamera + 540) % 360) - 180; }
  function girarSetas() {
    itens.forEach(function (it) {
      var seta = document.querySelector('[data-seta="' + it.ponto.id + '"]');
      if (seta && it.rumo != null) seta.style.transform = 'rotate(' + anguloRelativo(it.rumo) + 'deg)';
    });
  }

  var radar = $('radar'), rctx = radar.getContext('2d');
  function rotuloCurto(nome) {
    var n = nome.match(/\d+/);
    return n ? n[0] : nome.charAt(0).toUpperCase();
  }
  function desenharRadar() {
    var W = radar.width, c = W / 2, R = c - 12;
    rctx.clearRect(0, 0, W, W);

    rctx.beginPath(); rctx.arc(c, c, R, 0, Math.PI * 2);
    rctx.fillStyle = 'rgba(8,20,40,0.72)'; rctx.fill();
    rctx.lineWidth = 3; rctx.strokeStyle = 'rgba(255,255,255,0.55)'; rctx.stroke();

    // campo de visão (cone para cima = para onde o celular aponta)
    rctx.beginPath(); rctx.moveTo(c, c);
    rctx.arc(c, c, R, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
    rctx.closePath(); rctx.fillStyle = 'rgba(249,194,26,0.22)'; rctx.fill();

    rctx.strokeStyle = 'rgba(255,255,255,0.22)'; rctx.lineWidth = 2;
    [1 / 3, 2 / 3].forEach(function (f) { rctx.beginPath(); rctx.arc(c, c, R * f, 0, Math.PI * 2); rctx.stroke(); });

    // alcance do radar
    var maxD = 0;
    itens.forEach(function (it) { if (it.distancia != null) maxD = Math.max(maxD, it.distancia); });
    var alcance = Math.min(1000, Math.max(100, Math.ceil(maxD * 1.1 / 50) * 50));

    // letra N (norte) girando com o aparelho
    var aN = (-rumoCamera - 90) * Math.PI / 180;
    rctx.font = 'bold 26px system-ui, sans-serif'; rctx.textAlign = 'center'; rctx.textBaseline = 'middle';
    rctx.fillStyle = '#FF5252';
    rctx.fillText('N', c + Math.cos(aN) * (R - 18), c + Math.sin(aN) * (R - 18));

    itens.forEach(function (it) {
      if (it.distancia == null) return;
      var a = (it.rumo - rumoCamera - 90) * Math.PI / 180;
      var r = Math.min(it.distancia / alcance, 1) * (R - 22);
      var x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      var prox = it.ponto.id === maisProximoId;
      rctx.beginPath(); rctx.arc(x, y, prox ? 17 : 14, 0, Math.PI * 2);
      rctx.fillStyle = it.ponto.cor || '#1E88E5'; rctx.fill();
      rctx.lineWidth = prox ? 4 : 2; rctx.strokeStyle = prox ? '#F9C21A' : '#FFFFFF'; rctx.stroke();
      rctx.fillStyle = '#FFFFFF'; rctx.font = 'bold 18px system-ui, sans-serif';
      rctx.fillText(rotuloCurto(it.ponto.nome), x, y + 1);
    });

    // usuário no centro
    rctx.beginPath(); rctx.arc(c, c, 7, 0, Math.PI * 2); rctx.fillStyle = '#FFFFFF'; rctx.fill();
    rctx.fillStyle = 'rgba(255,255,255,0.8)'; rctx.font = '600 17px system-ui, sans-serif';
    rctx.fillText(Geo.formatarDistancia(alcance), c, W - 30);
  }

  /* ---------------- Lista inferior ---------------- */
  function montarLista() {
    var ordenados = itens.slice().sort(function (a, b) {
      return (a.distancia == null ? 1e12 : a.distancia) - (b.distancia == null ? 1e12 : b.distancia);
    });
    $('lista').innerHTML = ordenados.map(function (it) {
      var prox = it.ponto.id === maisProximoId ? ' proximo' : '';
      return '<button class="chip' + prox + '" data-id="' + it.ponto.id + '" style="--cor:' + (it.ponto.cor || '#1E88E5') + '">' +
               '<span class="seta" data-seta="' + it.ponto.id + '"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2 L20 11 H15 V22 H9 V11 H4 Z" fill="#fff"/></svg></span>' +
               '<span class="chip-texto"><b>' + it.ponto.nome + '</b><small>' + Geo.formatarDistancia(it.distancia) + '</small></span>' +
             '</button>';
    }).join('');
    girarSetas();
  }
  $('lista').addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (b) abrirCartao(b.getAttribute('data-id'));
  });

  /* ---------------- Cartão de informações ---------------- */
  var cartaoAbertoId = null;
  function abrirCartao(id) {
    cartaoAbertoId = id;
    preencherCartao(id);
    $('cartao').classList.remove('oculto');
  }
  function preencherCartao(id) {
    var it = itens.filter(function (x) { return x.ponto.id === id; })[0];
    if (!it) return;
    $('cartaoFaixa').style.background = it.ponto.cor || '#1E88E5';
    $('cartaoNome').textContent = it.ponto.nome;
    $('cartaoDescricao').textContent = it.ponto.descricao || '';
    $('cartaoDistancia').textContent = Geo.formatarDistancia(it.distancia);
    if (it.rumo != null) {
      var rel = Geo.normalizar360(it.rumo - rumoCamera);
      var lado = rel < 20 || rel > 340 ? 'à sua frente' : rel < 180 ? Math.round(rel) + '° à direita' : Math.round(360 - rel) + '° à esquerda';
      $('cartaoDirecao').textContent = Math.round(it.rumo) + '° ' + Geo.pontoCardeal(it.rumo) + ' (' + lado + ')';
    } else {
      $('cartaoDirecao').textContent = 'aguardando GPS';
    }
    $('cartaoCoord').textContent = Geo.formatarCoord(it.ponto.latitude) + ', ' + Geo.formatarCoord(it.ponto.longitude);
  }
  $('cartaoFechar').addEventListener('click', function () {
    cartaoAbertoId = null;
    $('cartao').classList.add('oculto');
  });

  /* ---------------- Avisos ---------------- */
  function adicionarAviso(id, html) {
    if (document.querySelector('[data-aviso="' + id + '"]')) return;
    var d = document.createElement('div');
    d.className = 'aviso'; d.setAttribute('data-aviso', id);
    d.innerHTML = '<span>' + html + '</span><button aria-label="Fechar aviso">×</button>';
    d.querySelector('button').addEventListener('click', function () { d.remove(); });
    $('avisos').appendChild(d);
  }
  function removerAviso(id) {
    var d = document.querySelector('[data-aviso="' + id + '"]');
    if (d) d.remove();
  }
  function mostrarAvisosIniciais() {
    if (!cfg.coordenadasCalibradas && !Geo.temCalibracaoLocal()) {
      adicionarAviso('calibrar', '⚠️ Coordenadas ainda <b>aproximadas</b>. Calibre os prédios em <a href="calibrar.html">Calibrar</a>.');
    }
    if (!pontos.length) adicionarAviso('vazio', 'Nenhum ponto ativo em js/config.js.');
  }
  function atualizarAvisoDistancia(menor) {
    if (menor > regras.distanciaMaximaVisivel) {
      removerAviso('longe');
      adicionarAviso('longe', '🧭 Você está a <b>' + Geo.formatarDistancia(menor) + '</b> do prédio mais próximo. ' +
        'Os marcadores aparecem a menos de ' + Geo.formatarDistancia(regras.distanciaMaximaVisivel) + '. ' +
        '<a href="ar.html?sim=campus">Testar no modo simulação</a>.');
    } else {
      removerAviso('longe');
    }
  }

  var temporizadorToast = null;
  function mostrarToast(texto) {
    var t = $('toast');
    t.textContent = texto;
    t.classList.add('visivel');
    clearTimeout(temporizadorToast);
    temporizadorToast = setTimeout(function () { t.classList.remove('visivel'); }, 3500);
  }

  function manterTelaLigada() {
    try {
      if ('wakeLock' in navigator) {
        var pedir = function () { navigator.wakeLock.request('screen').catch(function () {}); };
        pedir();
        document.addEventListener('visibilitychange', function () { if (!document.hidden) pedir(); });
      }
    } catch (e) { /* recurso opcional */ }
  }

  // expõe o estado para depuração no console
  window.RA_ESTADO = { itens: itens, get posicao() { return posicaoAtual; }, get rumo() { return rumoCamera; } };
})();
