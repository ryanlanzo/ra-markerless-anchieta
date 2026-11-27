/*
 * componentes.js — Componentes A-Frame criados para o projeto
 *
 * marcador-predio: desenha o MARCADOR (pino vermelho de localização) com o
 * NOME DO PRÉDIO logo acima e a distância até o usuário. O desenho é feito num
 * <canvas> 2D e aplicado como textura num plano 3D (billboard), que:
 *   - fica sempre virado para a câmera (gira só no eixo Y);
 *   - aumenta de escala conforme a distância, para continuar legível a 50 m,
 *     100 m, 300 m ... (sem isso, um objeto a 200 m ficaria minúsculo).
 * A posição geográfica (latitude/longitude) é dada pelo componente
 * gps-new-entity-place do AR.js, que fica na mesma entidade.
 */
(function () {
  'use strict';

  var LARGURA = 512, ALTURA = 640;          // resolução do canvas (px)
  var PROPORCAO = ALTURA / LARGURA;         // altura do plano em relação à largura

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function ajustarCor(hex, fator) {
    var c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map(function (x) { return x + x; }).join('');
    var n = parseInt(c, 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function f(v) { return Math.round(fator >= 0 ? v + (255 - v) * fator : v * (1 + fator)); }
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }

  function retanguloArredondado(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  AFRAME.registerComponent('marcador-predio', {
    schema: {
      nome:        { type: 'string', default: 'Prédio' },
      cor:         { type: 'color',  default: '#1E88E5' },  // cor de destaque do rótulo
      corPino:     { type: 'color',  default: '#E53935' },  // pino vermelho (como no enunciado)
      altura:      { type: 'number', default: 12 },         // altura da ponta do pino (m)
      fatorEscala: { type: 'number', default: 0.42 },
      expoente:    { type: 'number', default: 0.85 },
      escalaMin:   { type: 'number', default: 1.5 },
      escalaMax:   { type: 'number', default: 150 }
    },

    init: function () {
      this.canvas = document.createElement('canvas');
      this.canvas.width = LARGURA;
      this.canvas.height = ALTURA;
      this.ctx = this.canvas.getContext('2d');
      // (a distância pode chegar do GPS antes do init terminar)
      this.textoDistancia = this.textoDistancia || '';
      this.destaque = !!this.destaque;

      this.textura = new THREE.CanvasTexture(this.canvas);
      this.textura.anisotropy = 4;

      var geometria = new THREE.PlaneGeometry(1, PROPORCAO);
      geometria.translate(0, PROPORCAO / 2, 0);   // a ponta do pino fica na origem da entidade

      this.material = new THREE.MeshBasicMaterial({
        map: this.textura, transparent: true, depthWrite: false, side: THREE.DoubleSide
      });
      this.malha = new THREE.Mesh(geometria, this.material);
      this.el.setObject3D('mesh', this.malha);

      // "haste": linha fina que liga o pino à sua posição real quando o
      // marcador é elevado para não ficar atrás de outro (anti-sobreposição)
      var geoHaste = new THREE.PlaneGeometry(1, 1);
      geoHaste.translate(0, -0.5, 0);
      this.haste = new THREE.Mesh(geoHaste, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide
      }));
      this.haste.visible = false;
      this.el.setObject3D('haste', this.haste);

      this.deslocamentoAlvo = this.deslocamentoAlvo || 0;   // metros extras de altura
      this.deslocamentoAtual = 0;
      this._posCamera = new THREE.Vector3();
    },

    update: function () {
      this.el.object3D.position.y = this.data.altura;
      this.desenhar();
    },

    remove: function () {
      this.el.removeObject3D('mesh');
      this.el.removeObject3D('haste');
      this.textura.dispose();
      this.material.dispose();
    },

    /** Chamado pelo app a cada atualização de GPS. */
    definirDistancia: function (metros) {
      var texto = Geo.formatarDistancia(metros);
      if (texto !== this.textoDistancia) {
        this.textoDistancia = texto;
        this.desenhar();
      }
    },

    /** Escala do marcador para uma distância (em unidades do mundo). */
    calcularEscala: function (dist) {
      return clamp(this.data.fatorEscala * Math.pow(Math.max(dist, 1), this.data.expoente),
                   this.data.escalaMin, this.data.escalaMax);
    },

    /** Altura total do plano (pino + rótulo) para uma escala. */
    alturaPlano: function (escala) { return escala * PROPORCAO; },

    /** Fração da altura (a partir da ponta do pino) onde começa o rótulo. */
    inicioRotulo: function () { return 1 - 224 / ALTURA; },

    /** Ordem de desenho: marcadores mais próximos são desenhados por cima. */
    definirOrdem: function (n) {
      if (this.malha) this.malha.renderOrder = n;
      if (this.haste) this.haste.renderOrder = n - 0.5;
    },

    /** Eleva o marcador (m) para não ficar escondido atrás de outro mais próximo. */
    definirDeslocamento: function (metros) { this.deslocamentoAlvo = Math.max(0, metros || 0); },

    definirDestaque: function (ativo) {
      if (ativo !== this.destaque) {
        this.destaque = ativo;
        this.desenhar();
      }
    },

    desenhar: function () {
      var ctx = this.ctx, d = this.data;
      if (!ctx || !d) return;   // componente ainda não inicializado
      ctx.clearRect(0, 0, LARGURA, ALTURA);

      /* ---------- Rótulo com o nome (logo acima do pino) ---------- */
      var x = 16, y = 8, w = LARGURA - 32, h = 188;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 18;
      retanguloArredondado(ctx, x, y, w, h, 34);
      ctx.fillStyle = 'rgba(12,20,38,0.88)';
      ctx.fill();
      ctx.restore();

      // ponteiro (triângulo) ligando o rótulo ao pino
      ctx.beginPath();
      ctx.moveTo(LARGURA / 2 - 26, y + h - 1);
      ctx.lineTo(LARGURA / 2 + 26, y + h - 1);
      ctx.lineTo(LARGURA / 2, y + h + 30);
      ctx.closePath();
      ctx.fillStyle = 'rgba(12,20,38,0.88)';
      ctx.fill();

      // faixa de cor do prédio
      ctx.save();
      retanguloArredondado(ctx, x, y, w, h, 34);
      ctx.clip();
      ctx.fillStyle = d.cor;
      ctx.fillRect(x, y, w, 16);
      ctx.restore();

      if (this.destaque) {
        retanguloArredondado(ctx, x + 3, y + 3, w - 6, h - 6, 32);
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#F9C21A';
        ctx.stroke();
      }

      // nome (ajusta o tamanho da fonte para caber)
      var tamanho = 72;
      ctx.font = '800 ' + tamanho + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      while (ctx.measureText(d.nome).width > w - 50 && tamanho > 30) {
        tamanho -= 2;
        ctx.font = '800 ' + tamanho + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.nome, LARGURA / 2, y + 86);

      // distância
      ctx.font = '600 44px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      ctx.fillStyle = '#FFD54F';
      ctx.fillText(this.textoDistancia ? 'a ' + this.textoDistancia : 'calculando…', LARGURA / 2, y + 150);

      /* ---------- Pino de localização ---------- */
      var cx = LARGURA / 2, cy = 330, r = 100, pontaY = ALTURA - 8;
      var alfa = Math.acos(r / (pontaY - cy));      // ângulo dos pontos de tangência
      ctx.beginPath();
      ctx.moveTo(cx, pontaY);
      ctx.lineTo(cx + r * Math.cos(Math.PI / 2 - alfa), cy + r * Math.sin(Math.PI / 2 - alfa));
      ctx.arc(cx, cy, r, Math.PI / 2 - alfa, Math.PI / 2 + alfa, true);
      ctx.closePath();
      var grad = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.1, cx, cy + r * 0.4, r * 2.2);
      grad.addColorStop(0, ajustarCor(d.corPino, 0.35));
      grad.addColorStop(0.45, d.corPino);
      grad.addColorStop(1, ajustarCor(d.corPino, -0.45));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(0,0,0,0.30)';
      ctx.stroke();

      // furo branco do pino
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.stroke();

      // brilho
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.45, cy - r * 0.55, r * 0.22, r * 0.12, -0.7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();

      this.textura.needsUpdate = true;
    },

    tick: function () {
      var camera = this.el.sceneEl.camera;
      if (!camera) return;
      camera.getWorldPosition(this._posCamera);
      var obj = this.el.object3D;
      var dx = this._posCamera.x - obj.position.x;
      var dz = this._posCamera.z - obj.position.z;

      // billboard: gira apenas em Y para ficar de frente para o usuário
      obj.rotation.y = Math.atan2(dx, dz);

      // escala adaptativa: quanto mais longe, maior (mantém o rótulo legível)
      var dist = Math.sqrt(dx * dx + dz * dz);
      var s = this.calcularEscala(dist);
      obj.scale.set(s, s, s);

      // elevação suave (anti-sobreposição) + haste até a altura original
      this.deslocamentoAtual += (this.deslocamentoAlvo - this.deslocamentoAtual) * 0.12;
      if (Math.abs(this.deslocamentoAlvo - this.deslocamentoAtual) < 0.05) this.deslocamentoAtual = this.deslocamentoAlvo;
      obj.position.y = this.data.altura + this.deslocamentoAtual;
      var hasteLocal = this.deslocamentoAtual / s;
      this.haste.visible = hasteLocal > 0.05;
      if (this.haste.visible) this.haste.scale.set(0.018, hasteLocal, 1);
    }
  });
})();
