(function () {
  'use strict';

  // Fallback embutido caso videos.json não carregue (ex.: offline).
  var FIXOS_PADRAO = [
    {
      titulo: 'Adeus às Armas (1932)',
      categoria: 'Premiados',
      sinopse: 'Romance em meio à Primeira Guerra.',
      url: 'https://archive.org/download/publicmovies212/A_Farewell_to_Arms.mp4'
    },
    {
      titulo: 'Irene, a Teimosa (1936)',
      categoria: 'Indicados',
      sinopse: 'Uma socialite contrata um sem-teto como mordomo.',
      url: 'https://archive.org/download/MyManGodfrey1936/MyManGodfrey1936.mp4'
    },
    {
      titulo: 'Nasce uma Estrela (1937)',
      categoria: 'Premiados',
      sinopse: 'Uma jovem busca o estrelato em Hollywood.',
      url: 'https://archive.org/download/publicmovies212/A_Star_is_Born.mp4'
    },
    {
      titulo: 'Cyrano de Bergerac (1950)',
      categoria: 'Premiados',
      sinopse: 'Um espadachim poeta esconde o seu amor.',
      url: 'https://archive.org/download/publicmovies212/Cyrano_De_Bergerac.mp4'
    }
  ];

  function el(id) { return document.getElementById(id); }

  function ler(chave, padrao) {
    try {
      var raw = localStorage.getItem(chave);
      return raw ? JSON.parse(raw) : padrao;
    } catch (e) {
      return padrao;
    }
  }

  function gravar(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch (e) {
      el('aviso').textContent = 'Este navegador não conseguiu salvar os dados.';
    }
  }

  function formatarTempo(seg) {
    if (!isFinite(seg) || seg < 0) return '0:00';
    seg = Math.floor(seg);
    var h = Math.floor(seg / 3600);
    var m = Math.floor((seg % 3600) / 60);
    var s = seg % 60;
    var ss = (s < 10 ? '0' : '') + s;
    if (h > 0) {
      var mm = (m < 10 ? '0' : '') + m;
      return h + ':' + mm + ':' + ss;
    }
    return m + ':' + ss;
  }

  function criar(tag, texto, classe) {
    var n = document.createElement(tag);
    if (texto) n.textContent = texto;
    if (classe) n.className = classe;
    return n;
  }

  var fixos = FIXOS_PADRAO.slice();
  var salvosLidos = ler('links', []);
  var salvos = Object.prototype.toString.call(salvosLidos) === '[object Array]' ? salvosLidos : [];
  var posicoesLidas = ler('posicoes', {});
  var posicoes = posicoesLidas && typeof posicoesLidas === 'object' && Object.prototype.toString.call(posicoesLidas) !== '[object Array]' ? posicoesLidas : {};
  var video = el('video');
  var tela = el('tela');
  var statusVideo = el('status-video');
  var atual = null;
  var ultimaUrlFocada = null;
  var timerOsd = null;
  var timerSalvar = null;
  var legendaAtiva = true;

  var serieAberta = null;
  var timerProximo = null;
  var focoAnteriorPlayer = null;

  function nomeSerie(item) {
    if (item.serie) return item.serie;
    var m = /^Série:\s*(.+)$/.exec(item.categoria || '');
    return m ? m[1] : '';
  }

  function episodios(nome) {
    return fixos.concat(salvos).filter(function (i) { return nomeSerie(i) === nome; });
  }

  function detalhar(item) {
    el('detalhe-titulo').textContent = item.titulo || '';
    var prog = item.url ? obterRegistroProgresso(item.url) : null;
    el('detalhe-texto').textContent = (prog && prog.tempo ? 'Continuar de ' + formatarTempo(prog.tempo) + '. ' : '') + (item.sinopse || '');
  }

  function cartaoSerie(nome) {
    var total = episodios(nome).length;
    var dados = { titulo: nome, sinopse: total + ' episódios. Pressione OK para ver a lista.' };
    var wrap = criarCartao({ titulo: nome, url: 'serie:' + nome, capa: episodios(nome)[0].capa }, false);
    var b = wrap.firstChild;
    b.onfocus = function () { detalhar(dados); };
    b.onclick = function () {
      serieAberta = nome;
      el('busca').value = '';
      desenhar();
      var p = el('catalogo').querySelector('.capa');
      if (p) p.focus();
    };
    return wrap;
  }

  function fecharSerie() {
    var nome = serieAberta;
    serieAberta = null;
    desenhar();
    var alvo = document.querySelector('[data-url="serie:' + nome + '"]');
    if (alvo) alvo.focus();
  }

  function cancelarProximo() {
    if (timerProximo) { clearInterval(timerProximo); timerProximo = null; }
    el('proximo').style.display = 'none';
  }

  function aoTerminar() {
    var nome = atual ? nomeSerie(atual) : '';
    var lista = nome ? episodios(nome) : [];
    var prox = null;
    for (var i = 0; i < lista.length - 1; i++) {
      if (lista[i].url === atual.url) prox = lista[i + 1];
    }
    if (!prox) { fechar(); return; }
    delete posicoes[atual.url];
    gravar('posicoes', posicoes);
    var resta = 10;
    function texto() { el('proximo-texto').textContent = 'A seguir em ' + resta + ' s: ' + prox.titulo; }
    function ir() { cancelarProximo(); ultimaUrlFocada = prox.url; tocar(prox, true); }
    texto();
    el('proximo').style.display = 'block';
    el('proximo-sim').onclick = ir;
    el('proximo-nao').onclick = fechar;
    el('proximo-sim').focus();
    timerProximo = setInterval(function () {
      resta -= 1;
      if (resta <= 0) ir(); else texto();
    }, 1000);
  }

  function ehFixo(item) {
    for (var i = 0; i < fixos.length; i++) {
      if (fixos[i].url === item.url && fixos[i].titulo === item.titulo) return true;
    }
    return false;
  }

  function obterRegistroProgresso(url) {
    var v = posicoes[url];
    if (!v) return null;
    if (typeof v === 'number') return { tempo: v, duracao: 0 };
    if (typeof v.tempo === 'number') return v;
    return null;
  }

  function salvarPosicaoAtual() {
    if (!atual) return;
    var t = video.currentTime;
    var d = video.duration;
    if (!isFinite(t)) return;
    if (isFinite(d) && d > 0) {
      if (t > 20 && t < d - 45) {
        posicoes[atual.url] = { tempo: Math.floor(t), duracao: Math.floor(d) };
      } else if (t >= d - 45) {
        delete posicoes[atual.url];
      }
    } else if (t > 20) {
      posicoes[atual.url] = { tempo: Math.floor(t), duracao: 0 };
    }
    gravar('posicoes', posicoes);
  }

  function mostrarStatus(texto) {
    if (!texto) {
      statusVideo.style.display = 'none';
      return;
    }
    statusVideo.textContent = texto;
    statusVideo.style.display = 'block';
  }

  function mostrarOsd() {
    if (tela.style.display !== 'block') return;
    tela.className = '';
    if (timerOsd) clearTimeout(timerOsd);
    if (!video.paused) {
      timerOsd = setTimeout(function () {
        if (!video.paused && tela.style.display === 'block') {
          tela.className = 'osd-oculto';
        }
      }, 4500);
    }
  }

  function atualizarOsd() {
    var t = video.currentTime || 0;
    var d = video.duration;
    el('osd-tempo').textContent = formatarTempo(t);
    el('osd-duracao').textContent = isFinite(d) && d > 0 ? formatarTempo(d) : '--:--';
    var pct = isFinite(d) && d > 0 ? Math.min(100, Math.max(0, (t / d) * 100)) : 0;
    el('osd-progresso').style.width = pct.toFixed(1) + '%';
    el('osd-barra').setAttribute('aria-valuenow', String(Math.round(pct)));
    el('osd-barra').setAttribute('aria-valuetext', formatarTempo(t) + ' de ' + (isFinite(d) && d > 0 ? formatarTempo(d) : 'duração desconhecida'));
    el('btn-play').textContent = video.paused ? 'Continuar' : 'Pausar';
  }

  function alternarPlay() {
    if (video.paused) {
      var p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          mostrarStatus('Pressione OK para iniciar o vídeo.');
        });
      }
    } else {
      video.pause();
    }
    atualizarOsd();
    mostrarOsd();
  }

  function moverTempo(delta) {
    var novo = (video.currentTime || 0) + delta;
    if (novo < 0) novo = 0;
    if (isFinite(video.duration) && novo > video.duration) novo = video.duration;
    video.currentTime = novo;
    atualizarOsd();
    mostrarOsd();
  }

  function aplicarLegenda() {
    if (!video.textTracks || !video.textTracks.length) return;
    for (var i = 0; i < video.textTracks.length; i++) {
      video.textTracks[i].mode = legendaAtiva ? 'showing' : 'hidden';
    }
    el('btn-legenda').textContent = legendaAtiva ? 'Legenda: Ligada' : 'Legenda: Desligada';
  }

  function criarCartao(item, podeRemover) {
    var wrap = criar('div', '', 'item-wrap');
    var b = criar('button', '', 'capa');
    b.type = 'button';
    b.setAttribute('data-url', item.url);

    var midia = criar('div', '', 'capa-midia');
    if (item.capa) {
      var img = criar('img');
      img.src = item.capa;
      img.alt = item.titulo || 'Capa do vídeo';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.setAttribute('referrerpolicy', 'no-referrer');
      img.onerror = function () {
        this.parentNode.innerHTML = '';
        var span = criar('span', (item.titulo || 'V').charAt(0).toUpperCase(), 'vazia');
        midia.appendChild(span);
      };
      midia.appendChild(img);
    } else {
      midia.appendChild(criar('span', (item.titulo || 'V').charAt(0).toUpperCase(), 'vazia'));
    }

    var prog = obterRegistroProgresso(item.url);
    if (prog && prog.duracao > 0) {
      var bar = criar('div', '', 'barra-progresso-capa');
      var fill = criar('span');
      var pct = Math.min(100, Math.max(4, (prog.tempo / prog.duracao) * 100));
      fill.style.width = pct.toFixed(1) + '%';
      bar.appendChild(fill);
      midia.appendChild(bar);
    }

    var info = criar('div', '', 'capa-info');
    info.appendChild(criar('strong', item.titulo));

    b.appendChild(midia);
    b.appendChild(info);
    b.onfocus = function () { detalhar(item); };
    b.onclick = function () {
      ultimaUrlFocada = item.url;
      tocar(item);
    };
    wrap.appendChild(b);

    if (podeRemover) {
      var rm = criar('button', 'Remover', 'btn-remover');
      rm.type = 'button';
      rm.setAttribute('aria-label', 'Remover ' + (item.titulo || 'vídeo'));
      rm.onclick = function () {
        salvos = salvos.filter(function (x) {
          return !(x.url === item.url && x.titulo === item.titulo);
        });
        delete posicoes[item.url];
        gravar('links', salvos);
        gravar('posicoes', posicoes);
        desenhar();
      };
      wrap.appendChild(rm);
    }

    return wrap;
  }

  function secao(nome, itens) {
    if (!itens.length) return;
    var f = criar('div', '', 'fileira');
    for (var i = 0; i < itens.length; i++) {
      f.appendChild(criarCartao(itens[i], !ehFixo(itens[i])));
    }
    el('catalogo').appendChild(criar('h2', nome));
    el('catalogo').appendChild(f);
  }

  function desenhar() {
    var termo = el('busca').value.trim().toLowerCase();
    var todos = fixos.concat(salvos);
    var itens = todos.filter(function (i) {
      var texto = ((i.titulo || '') + ' ' + (i.categoria || '') + ' ' + (i.sinopse || '')).toLowerCase();
      return !termo || texto.indexOf(termo) > -1;
    });

    el('catalogo').innerHTML = '';
    detalhar({});

    if (serieAberta) {
      var voltar = criar('button', '← Voltar ao catálogo', 'btn-topo');
      voltar.type = 'button';
      voltar.onclick = fecharSerie;
      el('catalogo').appendChild(voltar);
      secao(serieAberta, itens.filter(function (i) { return nomeSerie(i) === serieAberta; }));
      return;
    }

    var emAndamento = itens.filter(function (i) {
      return !!obterRegistroProgresso(i.url);
    });
    secao('Continuar assistindo', emAndamento);

    var grupos = {};
    for (var idx = 0; idx < itens.length; idx++) {
      var item = itens[idx];
      if (nomeSerie(item)) continue;
      var cat = item.categoria || 'Vídeos';
      if (!grupos[cat]) grupos[cat] = [];
      grupos[cat].push(item);
    }
    var nomes = Object.keys(grupos).sort();
    for (var j = 0; j < nomes.length; j++) {
      secao(nomes[j], grupos[nomes[j]]);
    }

    var series = [];
    itens.forEach(function (i) {
      var n = nomeSerie(i);
      if (n && series.indexOf(n) < 0) series.push(n);
    });
    if (series.length) {
      var fila = criar('div', '', 'fileira');
      series.forEach(function (n) { fila.appendChild(cartaoSerie(n)); });
      el('catalogo').appendChild(criar('h2', 'Séries'));
      el('catalogo').appendChild(fila);
    }

    if (!itens.length) {
      var msg = termo ? 'Nada encontrado para "' + termo + '".' : 'Nenhum vídeo ainda. Adicione o primeiro abaixo.';
      el('catalogo').appendChild(criar('p', msg, ''));
      el('catalogo').lastChild.id = 'vazio';
    }
  }

  var caixaDrive = null;

  function fecharDrive(porHistorico) {
    if (!caixaDrive) return;
    document.body.removeChild(caixaDrive);
    caixaDrive = null;
    if (!porHistorico && history.state && history.state.drive) history.back();
    var alvo = document.querySelector('[data-url="' + ultimaUrlFocada + '"]') || el('busca');
    alvo.focus();
  }

  function abrirDrive(id) {
    caixaDrive = criar('div');
    caixaDrive.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#000;z-index:9999';
    var sair = criar('button', '✕ Fechar vídeo', 'btn-fechar-destaque');
    sair.style.cssText = 'height:70px;padding:0 24px';
    sair.onclick = function () { fecharDrive(); };
    caixaDrive.setAttribute('role', 'dialog');
    caixaDrive.setAttribute('aria-modal', 'true');
    caixaDrive.setAttribute('aria-label', 'Reprodutor do Google Drive');
    var quadro = criar('iframe');
    quadro.title = 'Vídeo reproduzido pelo Google Drive';
    quadro.src = 'https://drive.google.com/file/d/' + id + '/preview';
    quadro.setAttribute('allow', 'autoplay; fullscreen');
    quadro.setAttribute('allowfullscreen', '');
    quadro.style.cssText = 'display:block;border:0;width:100%;height:calc(100% - 70px)';
    caixaDrive.appendChild(sair);
    caixaDrive.appendChild(quadro);
    document.body.appendChild(caixaDrive);
    try { history.pushState({ drive: true }, ''); } catch (e) {}
    sair.focus();
  }

  function tocar(item, semHistorico) {
    cancelarProximo();
    var drive = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(item.url);
    if (drive) {
      if (tela.style.display === 'block') fechar();
      abrirDrive(drive[1]);
      return;
    }
    atual = item;
    el('aviso').textContent = '';
    el('osd-titulo').textContent = item.titulo || 'Vídeo';
    if (el('osd-titulo-topo')) el('osd-titulo-topo').textContent = item.titulo || 'Vídeo';
    if (!semHistorico && window.history && history.pushState) {
      try { history.pushState({ minhaTvPlayer: true }, ''); } catch (e) {}
    }
    legendaAtiva = true;

    while (video.firstChild) video.removeChild(video.firstChild);
    if (item.legenda) {
      var t = criar('track');
      t.kind = 'subtitles';
      t.srclang = 'pt-BR';
      t.label = 'Português';
      t.src = item.legenda;
      t.default = true;
      video.appendChild(t);
      el('btn-legenda').removeAttribute('hidden');
      el('btn-legenda').textContent = 'Legenda: Ligada';
    } else {
      el('btn-legenda').setAttribute('hidden', 'hidden');
    }

    focoAnteriorPlayer = document.activeElement;
    video.src = item.url;
    tela.style.display = 'block';
    tela.setAttribute('aria-hidden', 'false');
    tela.className = '';
    mostrarStatus('Carregando vídeo...');
    atualizarOsd();
    el('btn-play').focus();

    if (timerSalvar) clearInterval(timerSalvar);
    timerSalvar = setInterval(salvarPosicaoAtual, 10000);

    var p = video.play();
    if (p && typeof p.catch === 'function') {
      p.catch(function () {
        mostrarStatus('Pressione OK para iniciar o vídeo.');
      });
    }
    mostrarOsd();
  }

  var fechandoPorPopstate = false;

  function emTelaCheia() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
  }

  function atualizarBotoesTelaCheia() {
    var txt = emTelaCheia() ? 'Sair da tela cheia' : 'Tela cheia';
    var ids = ['btn-tela-cheia-app', 'btn-tela-cheia-topo', 'btn-tela-cheia'];
    for (var i = 0; i < ids.length; i++) {
      var b = el(ids[i]);
      if (b) b.textContent = txt;
    }
  }

  function alternarTelaCheia(alvo) {
    if (emTelaCheia()) {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      else if (document.msExitFullscreen) document.msExitFullscreen();
    } else {
      var elem = alvo || document.documentElement;
      if (elem.requestFullscreen) elem.requestFullscreen();
      else if (elem.webkitRequestFullscreen) elem.webkitRequestFullscreen();
      else if (elem.msRequestFullscreen) elem.msRequestFullscreen();
      else if (video && video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    }
    setTimeout(atualizarBotoesTelaCheia, 120);
  }

  document.addEventListener('fullscreenchange', atualizarBotoesTelaCheia);
  document.addEventListener('webkitfullscreenchange', atualizarBotoesTelaCheia);
  window.addEventListener('popstate', function () {
    fecharDrive(true);
    if (tela.style.display === 'block') {
      fechandoPorPopstate = true;
      fechar();
      fechandoPorPopstate = false;
    }
  });

  function fechar() {
    cancelarProximo();
    if (timerSalvar) { clearInterval(timerSalvar); timerSalvar = null; }
    if (timerOsd) { clearTimeout(timerOsd); timerOsd = null; }
    salvarPosicaoAtual();
    video.pause();
    video.removeAttribute('src');
    video.load();
    tela.style.display = 'none';
    tela.setAttribute('aria-hidden', 'true');
    mostrarStatus('');
    desenhar();

    var alvo = null;
    if (ultimaUrlFocada) {
      var botoes = document.querySelectorAll('.capa');
      for (var i = 0; i < botoes.length; i++) {
        if (botoes[i].getAttribute('data-url') === ultimaUrlFocada) {
          alvo = botoes[i];
          break;
        }
      }
    }
    if (!alvo) alvo = document.querySelector('.capa') || el('busca');
    if (!fechandoPorPopstate && window.history && history.state && history.state.minhaTvPlayer) {
      try { history.back(); } catch (e) {}
    }
    if (alvo) alvo.focus();
    else if (focoAnteriorPlayer && typeof focoAnteriorPlayer.focus === 'function') focoAnteriorPlayer.focus();
    focoAnteriorPlayer = null;
  }

  video.addEventListener('loadedmetadata', function () {
    var prog = atual ? obterRegistroProgresso(atual.url) : null;
    if (prog && prog.tempo > 0) {
      try { video.currentTime = prog.tempo; } catch (e) {}
    }
    aplicarLegenda();
    atualizarOsd();
  });
  video.addEventListener('canplay', function () { mostrarStatus(''); });
  video.addEventListener('waiting', function () { mostrarStatus('Carregando...'); });
  video.addEventListener('playing', function () {
    mostrarStatus('');
    atualizarOsd();
    mostrarOsd();
  });
  video.addEventListener('pause', function () {
    atualizarOsd();
    mostrarOsd();
  });
  video.addEventListener('timeupdate', atualizarOsd);
  video.addEventListener('ended', aoTerminar);
  video.addEventListener('error', function () {
    if (!video.getAttribute('src')) return;
    fechar();
    el('aviso').textContent = 'Não foi possível tocar este vídeo. Confira se o link é direto (.mp4 ou .m3u8) e compatível com a TV.';
  });

  // Botões do OSD
  el('btn-voltar-30').onclick = function () { moverTempo(-30); };
  el('btn-voltar-10').onclick = function () { moverTempo(-10); };
  el('btn-play').onclick = alternarPlay;
  el('btn-avancar-10').onclick = function () { moverTempo(10); };
  el('btn-avancar-30').onclick = function () { moverTempo(30); };
  el('btn-reiniciar').onclick = function () {
    video.currentTime = 0;
    if (video.paused) video.play();
    atualizarOsd();
    mostrarOsd();
  };
  el('btn-legenda').onclick = function () {
    legendaAtiva = !legendaAtiva;
    aplicarLegenda();
    mostrarOsd();
  };
  el('btn-fechar').onclick = fechar;
  if (el('btn-fechar-topo')) el('btn-fechar-topo').onclick = fechar;
  if (el('btn-tela-cheia')) el('btn-tela-cheia').onclick = function () { alternarTelaCheia(tela); mostrarOsd(); };
  if (el('btn-tela-cheia-topo')) el('btn-tela-cheia-topo').onclick = function () { alternarTelaCheia(tela); mostrarOsd(); };
  if (el('btn-tela-cheia-app')) el('btn-tela-cheia-app').onclick = function () { alternarTelaCheia(document.documentElement); };
  el('osd-barra').onclick = function (e) {
    if (!isFinite(video.duration) || video.duration <= 0) return;
    var rect = this.getBoundingClientRect();
    var pct = (e.clientX - rect.left) / rect.width;
    video.currentTime = Math.min(1, Math.max(0, pct)) * video.duration;
    atualizarOsd();
    mostrarOsd();
  };
  tela.addEventListener('mousemove', mostrarOsd);
  tela.addEventListener('click', function (e) {
    if (e.target === video) alternarPlay();
  });

  // Busca e formulário
  el('busca').addEventListener('input', desenhar);
  el('limpar-busca').onclick = function () {
    el('busca').value = '';
    desenhar();
    el('busca').focus();
  };

  el('salvar').onclick = function () {
    var campos = ['titulo', 'url', 'capa', 'categoria', 'sinopse', 'legenda'];
    var item = {};
    for (var i = 0; i < campos.length; i++) {
      item[campos[i]] = el(campos[i]).value.trim();
    }
    function urlHttpValida(valor) {
      return /^https?:\/\/[^\s/]+(?:[/?#][^\s]*)?$/i.test(valor);
    }
    if (!urlHttpValida(item.url)) {
      el('aviso').textContent = 'Informe um endereço completo iniciado por https:// ou http://.';
      el('url').focus();
      return;
    }
    var opcionaisUrl = ['capa', 'legenda'];
    for (var u = 0; u < opcionaisUrl.length; u++) {
      var campoUrl = opcionaisUrl[u];
      if (item[campoUrl] && !urlHttpValida(item[campoUrl])) {
        el('aviso').textContent = 'O endereço de ' + (campoUrl === 'capa' ? 'capa' : 'legenda') + ' precisa começar com http:// ou https://.';
        el(campoUrl).focus();
        return;
      }
    }
    item.titulo = item.titulo || item.url;
    salvos.push(item);
    gravar('links', salvos);
    el('aviso').textContent = 'Vídeo salvo neste aparelho!';
    for (var j = 0; j < campos.length; j++) el(campos[j]).value = '';
    desenhar();
  };

  // Navegação espacial 2D para controle remoto (Cima/Baixo/Esquerda/Direita)
  function obterFocaveis(escopo) {
    var lista = (escopo || document).querySelectorAll('button, input, summary, [role="slider"]');
    var visiveis = [];
    for (var i = 0; i < lista.length; i++) {
      var n = lista[i];
      if (!n.disabled && n.offsetParent !== null) visiveis.push(n);
    }
    return visiveis;
  }

  function moverFocoEspacial(direcao, escopo) {
    var atualEl = document.activeElement;
    if (!escopo && (direcao === 'left' || direcao === 'right') && atualEl) {
      var n = atualEl.parentNode;
      while (n && n !== document.body && n.className !== 'fileira') n = n.parentNode;
      if (n && n.className === 'fileira') escopo = n;
    }
    var todos = obterFocaveis(escopo);
    if (!todos.length) return;
    if (!atualEl || todos.indexOf(atualEl) === -1) {
      todos[0].focus();
      return;
    }

    var r = atualEl.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    var melhor = null;
    var melhorScore = Infinity;

    for (var i = 0; i < todos.length; i++) {
      var cand = todos[i];
      if (cand === atualEl) continue;
      var cr = cand.getBoundingClientRect();
      var ccx = cr.left + cr.width / 2;
      var ccy = cr.top + cr.height / 2;
      var dx = ccx - cx;
      var dy = ccy - cy;

      if (direcao === 'left' && dx >= -4) continue;
      if (direcao === 'right' && dx <= 4) continue;
      if (direcao === 'up' && dy >= -4) continue;
      if (direcao === 'down' && dy <= 4) continue;

      var primario = (direcao === 'left' || direcao === 'right') ? Math.abs(dx) : Math.abs(dy);
      var secundario = (direcao === 'left' || direcao === 'right') ? Math.abs(dy) : Math.abs(dx);
      var score = primario + secundario * 2.2;

      if (score < melhorScore) {
        melhorScore = score;
        melhor = cand;
      }
    }

    if (melhor) {
      melhor.focus();
      if (typeof melhor.scrollIntoView === 'function') {
        try { melhor.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' }); }
        catch (e) { melhor.scrollIntoView(false); }
      }
    }
  }

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    var noPlayer = tela.style.display === 'block';
    if (caixaDrive) {
      if (k === 461 || k === 27 || k === 413) { e.preventDefault(); fecharDrive(); }
      return;
    }

    // Teclas de mídia do controle remoto LG webOS:
    // 461=Back, 27=Esc, 415=Play, 19=Pause, 413=Stop, 412=Rewind, 417=FastForward
    if (noPlayer && timerProximo) {
      if (k === 461 || k === 27 || k === 413) { e.preventDefault(); fechar(); }
      else if (k >= 37 && k <= 40) {
        e.preventDefault();
        el(document.activeElement === el('proximo-sim') ? 'proximo-nao' : 'proximo-sim').focus();
      }
      return;
    }

    if (noPlayer) {
      // Ver o estado ANTES de mostrar o OSD; oculto, as setas avançam/voltam.
      var osdVisivel = tela.className !== 'osd-oculto';
      if (!osdVisivel && document.activeElement) document.activeElement.blur();
      mostrarOsd();
      if (k === 461 || k === 27 || k === 413) {
        e.preventDefault();
        fechar();
        return;
      }
      if (k === 415) {
        e.preventDefault();
        if (video.paused) alternarPlay();
        return;
      }
      if (k === 19) {
        e.preventDefault();
        if (!video.paused) alternarPlay();
        return;
      }
      if (k === 412) {
        e.preventDefault();
        moverTempo(-30);
        return;
      }
      if (k === 417) {
        e.preventDefault();
        moverTempo(30);
        return;
      }
      if (k === 37 || k === 39) {
        e.preventDefault();
        if (document.activeElement === el('osd-barra')) {
          moverTempo(k === 37 ? -10 : 10);
        } else if (osdVisivel && document.activeElement && document.activeElement.parentNode === el('osd-controles')) {
          moverFocoEspacial(k === 37 ? 'left' : 'right', el('osd-controles'));
        } else {
          moverTempo(k === 37 ? -10 : 10);
        }
        return;
      }
      if (k === 38 || k === 40) {
        e.preventDefault();
        el('btn-play').focus();
        return;
      }
      if (k === 13) {
        var focado = document.activeElement;
        if (focado && focado.tagName === 'BUTTON' && focado.parentNode === el('osd-controles') && osdVisivel) {
          return;
        }
        e.preventDefault();
        alternarPlay();
        return;
      }
      if (k === 9) {
        var focaveisPlayer = obterFocaveis(tela);
        if (focaveisPlayer.length) {
          var primeiroPlayer = focaveisPlayer[0];
          var ultimoPlayer = focaveisPlayer[focaveisPlayer.length - 1];
          if (e.shiftKey && document.activeElement === primeiroPlayer) {
            e.preventDefault(); ultimoPlayer.focus();
          } else if (!e.shiftKey && document.activeElement === ultimoPlayer) {
            e.preventDefault(); primeiroPlayer.focus();
          }
        }
      }
      return;
    }

    // Fora do reprodutor
    if (k === 461 || k === 27) {
      var painel = el('painel-adicionar');
      if (serieAberta) {
        e.preventDefault();
        fecharSerie();
      } else if (painel && painel.open) {
        e.preventDefault();
        painel.open = false;
        painel.querySelector('summary').focus();
      } else if (el('busca').value) {
        e.preventDefault();
        el('busca').value = '';
        desenhar();
        el('busca').focus();
      }
      return;
    }

    var emInput = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (emInput && (k === 37 || k === 39)) return;

    if (k === 37) { e.preventDefault(); moverFocoEspacial('left'); }
    else if (k === 39) { e.preventDefault(); moverFocoEspacial('right'); }
    else if (k === 38) { e.preventDefault(); moverFocoEspacial('up'); }
    else if (k === 40) { e.preventDefault(); moverFocoEspacial('down'); }
  });

  function carregarCatalogoRemoto() {
    if (typeof XMLHttpRequest === 'undefined') {
      desenhar();
      return;
    }
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'videos.json?v=' + Date.now(), true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          var lista = JSON.parse(xhr.responseText);
          if (Object.prototype.toString.call(lista) === '[object Array]' && lista.length) {
            var validos = lista.filter(function (item) {
              return item && typeof item.titulo === 'string' && item.titulo.trim() &&
                typeof item.url === 'string' && /^https?:\/\/[^\s/]+(?:[/?#][^\s]*)?$/i.test(item.url);
            });
            if (validos.length) fixos = validos;
          }
        } catch (e) {}
      }
      desenhar();
      var primeiro = document.querySelector('.capa') || el('busca');
      if (primeiro) primeiro.focus();
    };
    xhr.send();
  }

  desenhar();
  carregarCatalogoRemoto();
})();
