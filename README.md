# Bash ↔ PowerShell em PT-BR

> Digite um comando e veja o equivalente no outro terminal, explicado em português simples.

[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-blue.svg)](https://wallysondevs.github.io/bash-powershell-ptbr/)
![HTML/CSS/JS puro](https://img.shields.io/badge/stack-HTML%20%7C%20CSS%20%7C%20JS-orange.svg)

**👉 Abrir o site:** https://wallysondevs.github.io/bash-powershell-ptbr/

![Tela inicial com a busca](docs/print-busca.png)

## Por que existe

Muita gente começa no Windows e cai no Linux (ou o contrário) e trava no básico: *"como eu listo arquivos aqui?"*, *"qual é o `grep` do PowerShell?"*. A maioria das tabelas de equivalência está em inglês e só mostra o comando, sem explicar.

Este projeto é uma cola de bolso em **português do Brasil**: você busca pelo comando ou pelo que quer fazer ("apagar pasta", "ver processos") e vê os dois lados lado a lado, com uma explicação curta.

## O que tem

- 🔎 **Busca instantânea** por comando (`ls`, `Get-ChildItem`) ou por tarefa em português ("copiar arquivo").
- ↔️ **Equivalência lado a lado** Bash e PowerShell, com botão de copiar.
- 🗂️ **66 pares em 7 categorias**: arquivos, texto, rede, processos, pacotes, sistema e perigosos.
- ⚠️ **Comandos perigosos**: alertas claros para coisas como `rm -rf`, `Remove-Item -Recurse` e `chmod 777`, explicando o risco e a alternativa segura.
- 📱 **Funciona no celular**, sem instalar nada.
- 🪶 **Zero dependências**: HTML, CSS e JavaScript puros, sem backend e sem rastreamento.

![Comando perigoso com alerta](docs/print-perigo.png)
<img src="docs/print-celular.png" alt="Versão para celular" width="300">

## Como usar

É só abrir o [site](https://wallysondevs.github.io/bash-powershell-ptbr/). Para rodar no seu computador:

```bash
git clone https://github.com/Wallysondevs/bash-powershell-ptbr.git
cd bash-powershell-ptbr
# sirva a pasta (abrir o index.html direto não carrega o comandos.json):
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## Estrutura

```
index.html        página principal
style.css         visual e versão para celular
app.js            busca e renderização
comandos.json     os pares de comandos (é aqui que você contribui)
docs/             prints usados neste README
testes/           script que testa os comandos (testar.sh)
LICENSE           licença MIT
.gitignore        arquivos que o Git ignora
```

## Como contribuir

Contribuições são muito bem-vindas, principalmente de quem está aprendendo. 💚

1. Faça um fork do repositório.
2. Adicione ou corrija um par no `comandos.json`, seguindo este formato:

```json
{
  "id": "listar-arquivos",
  "categoria": "arquivos",
  "titulo": "Listar arquivos da pasta",
  "bash": "ls -la",
  "powershell": "Get-ChildItem -Force",
  "explicacao": "Mostra todos os arquivos e pastas, inclusive os ocultos.",
  "exemplo_bash": "ls -la",
  "exemplo_powershell": "Get-ChildItem -Force",
  "tags": ["ls", "dir", "listar", "ocultos"],
  "notas": "Opcional: diferenças entre Windows e Linux.",
  "perigoso": false,
  "testado": "ok"
}
```

O `id` é único, curto e sem espaços. A busca também procura nas `tags`, então coloque ali os apelidos do comando (como `dir` e `gci`). O campo `testado` aceita três valores: `"ok"` quando o comando rodou de verdade e deu certo, `"sintaxe"` quando só foi possível checar a sintaxe (comandos só de Windows, por exemplo) e `"nao-executar"` para os perigosos, que nunca são rodados.

Se o comando puder apagar ou estragar algo, use `"categoria": "perigosos"` e `"perigoso": true`, e acrescente:

```json
  "alerta": "O que pode dar errado, em uma frase simples.",
  "alternativa": "Como fazer com segurança (por exemplo, -WhatIf no PowerShell).",
  "testado": "nao-executar"
```

Se nem copiar for seguro, como na fork bomb, inclua `"sem_copiar": true`. Nunca rode um comando perigoso só pra testar.

3. Teste o comando nos dois terminais antes de enviar (menos os perigosos) e confira se o JSON continua válido com `python3 -m json.tool comandos.json`.
4. Abra um Pull Request explicando o que mudou.

Ideias de contribuição: novos pares, explicações mais simples, correções de português, melhorias de acessibilidade e tradução para outros idiomas.

## Feito na MLH Global Hack Week

Projeto criado para a **MLH Global Hack Week: Open Source Week**.

## Feito com GitHub Copilot

Os 15 pares novos em `comandos.json` (link simbólico, compactar e extrair tar/zip, tamanho de pasta, histórico, portas em escuta, envio por `scp` e outros) e o botão **Comando aleatório** (atalho R, quando a busca não está em foco) foram escritos com o **GitHub Copilot CLI** (plano grátis), a partir de um prompt pedindo pares no formato já usado no projeto e um botão acessível, sem dependências novas.

This part was built with the GitHub Copilot CLI (free plan): 15 new command pairs and a random-command button.

## Licença

[MIT](LICENSE): use, copie e modifique à vontade.
