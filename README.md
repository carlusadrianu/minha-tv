# Minha TV (otimizado para TV LG webOS)

Catálogo pessoal de vídeos estático, leve e sem dependências externas, pronto para rodar no navegador da TV **LG webOS** via GitHub Pages.

## Endereço do site

https://carlusadrianu.github.io/minha-tv/

## Como usar na TV LG webOS

1. Abra o aplicativo **Navegador Web** na TV LG.
2. Acesse `https://carlusadrianu.github.io/minha-tv/`.
3. Adicione o site aos **Favoritos** (ou pressione e segure um número do controle para criar acesso rápido).
4. Para assistir em tela cheia, clique em qualquer vídeo e use o controle remoto ou o controle Magic Remote.

## Atalhos do controle remoto LG

### No catálogo
- **Setas (Cima / Baixo / Esquerda / Direita):** navegação espacial entre os cartões e botões.
- **OK (Enter):** abre o vídeo selecionado.
- **Voltar:** fecha o formulário de adicionar vídeo ou limpa a busca.

### Durante o vídeo
- **OK / Play / Pause:** pausar ou continuar.
- **Esquerda / Direita:** voltar ou avançar 10 segundos.
- **Rewind / Fast-Forward:** voltar ou avançar 30 segundos.
- **Voltar / Stop / Esc:** salvar a posição atual e voltar ao catálogo.

## Como adicionar mais vídeos para todos os aparelhos

Edite o arquivo `videos.json` diretamente no GitHub (apenas `titulo` e `url` são obrigatórios):

```json
[
  {
    "titulo": "Nome do filme",
    "categoria": "Premiados",
    "sinopse": "Resumo curto.",
    "capa": "https://exemplo.com/capa.jpg",
    "legenda": "https://exemplo.com/legenda.vtt",
    "url": "https://exemplo.com/video.mp4"
  }
]
```

Os vídeos adicionados pelo formulário dentro da própria TV ficam salvos apenas no navegador daquele aparelho (`localStorage`).

## Arquivos do projeto

- `index.html` — estrutura da página e do reprodutor.
- `styles.css` — visual escuro de alto contraste otimizado para leitura à distância e baixo uso de GPU.
- `app.js` — navegação espacial, teclas do controle LG webOS, OSD e salvamento de progresso (em ES5 para compatibilidade com TVs mais antigas).
- `videos.json` — lista principal de vídeos.
- `manifest.webmanifest` e `icon.svg` — ícone e configuração de aplicativo web.
- `.nojekyll` — publica os arquivos diretamente no GitHub Pages.
