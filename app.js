(function () {
  "use strict";

  const lista = document.getElementById("lista");
  const busca = document.getElementById("busca");
  const botaoAleatorio = document.getElementById("aleatorio");
  const vazio = document.querySelector("p.vazio");
  const avisoPerigosos = document.getElementById("perigosos");
  const chips = Array.from(document.querySelectorAll(".chip[data-cat]"));

  let comandos = [];
  let categoria = "todos";
  let idAleatorio = null;
  let timerDestaque;

  function normalizar(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function comandoVazio(cmd) {
    const t = String(cmd || "").trim();
    return t === "" || t === "—" || t === "-";
  }

  function podeCopiar(item, lado) {
    if (item.sem_copiar) {
      return false;
    }
    return !comandoVazio(lado === "bash" ? item.bash : item.powershell);
  }

  function escapar(texto) {
    return String(texto || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function comCodigo(texto) {
    const escapado = escapar(texto).replace(/`([^`]+)`/g, "<code>$1</code>");
    return escapado.split(/(<code>[\s\S]*?<\/code>)/g).map(function (parte) {
      if (parte.slice(0, 6) === "<code>") {
        return parte;
      }
      return parte.replace(/-[A-Za-z][A-Za-z0-9]*/g, "<code>$&</code>");
    }).join("");
  }

  function ladoHTML(item, classe, rotulo, comando, chave) {
    if (comandoVazio(comando)) {
      return (
        `<div class="lado ${classe} vazio">` +
        `<p class="rotulo">${rotulo}</p>` +
        `<p>Sem equivalente direto</p>` +
        `</div>`
      );
    }
    const botao = podeCopiar(item, chave)
      ? `<button type="button" class="copiar" data-cmd="${escapar(comando)}" aria-label="Copiar comando ${rotulo}">Copiar</button>`
      : "";
    return (
      `<div class="lado ${classe}">` +
      `<p class="rotulo">${rotulo}</p>` +
      `<pre><code>${escapar(comando)}</code></pre>` +
      botao +
      `</div>`
    );
  }

  function alertaHTML(item) {
    if (!item.perigoso) {
      return "";
    }
    const textoRisco = item.alerta || item.risco;
    const textoAlt = item.alternativa;
    const risco = textoRisco
      ? `<p class="risco"><strong>Risco:</strong> ${comCodigo(textoRisco)}</p>`
      : "";
    const alternativa = textoAlt
      ? `<p class="alternativa"><strong>Alternativa:</strong> ${comCodigo(textoAlt)}</p>`
      : "";
    return `<div class="alerta">${risco}${alternativa}</div>`;
  }

  function notasHTML(item) {
    if (!item.notas) {
      return "";
    }
    return `<p class="notas">${comCodigo(item.notas)}</p>`;
  }

  function tagsHTML(item) {
    if (!Array.isArray(item.tags) || item.tags.length === 0) {
      return "";
    }
    const itens = item.tags.map(function (tag) {
      return `<li>${escapar(tag)}</li>`;
    }).join("");
    return `<ul class="tags" aria-label="Tags">${itens}</ul>`;
  }

  function cardHTML(item) {
    const classes = item.perigoso ? "card perigoso" : "card";
    return (
      `<article class="${classes}" data-cat="${escapar(item.categoria)}" data-id="${escapar(item.id)}">` +
      `<h2 class="card-titulo">${escapar(item.titulo)}</h2>` +
      `<div class="lados">` +
      ladoHTML(item, "bash", "Bash", item.bash, "bash") +
      ladoHTML(item, "ps", "PowerShell", item.powershell, "ps") +
      `</div>` +
      `<p class="explica">${comCodigo(item.explicacao)}</p>` +
      alertaHTML(item) +
      notasHTML(item) +
      tagsHTML(item) +
      `</article>`
    );
  }

  function corresponde(item, termo) {
    if (!termo) {
      return true;
    }
    const partes = [item.titulo, item.bash, item.powershell];
    if (Array.isArray(item.tags)) {
      partes.push(item.tags.join(" "));
    }
    const haystack = normalizar(partes.join(" "));
    return termo.split(/\s+/).filter(Boolean).every(function (palavra) {
      return haystack.includes(palavra);
    });
  }

  function filtrar() {
    const termo = normalizar(busca.value);
    return comandos.filter(function (item) {
      const catOk = categoria === "todos" || item.categoria === categoria;
      return catOk && corresponde(item, termo);
    });
  }

  function renderizar() {
    const visiveis = filtrar();
    lista.innerHTML = visiveis.map(cardHTML).join("");
    const temResultado = visiveis.length > 0;
    vazio.hidden = temResultado;
    avisoPerigosos.hidden = categoria !== "perigosos" &&
      !visiveis.some(function (item) {
        return item.perigoso && item.id === idAleatorio;
      });
  }

  function ativarChip(botao) {
    chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip === botao ? "true" : "false");
    });
  }

  function comandoAleatorio() {
    if (comandos.length === 0) {
      return;
    }
    const item = comandos[Math.floor(Math.random() * comandos.length)];
    busca.value = "";
    categoria = "todos";
    idAleatorio = item.id;
    ativarChip(chips.find(function (chip) {
      return chip.getAttribute("data-cat") === "todos";
    }));
    renderizar();
    const card = Array.from(lista.querySelectorAll(".card")).find(function (elemento) {
      return elemento.dataset.id === item.id;
    });
    if (!card) {
      return;
    }
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("destaque-aleatorio");
    window.clearTimeout(timerDestaque);
    timerDestaque = window.setTimeout(function () {
      card.classList.remove("destaque-aleatorio");
    }, 1800);
  }

  function copiar(texto, botao) {
    const original = botao.textContent;
    window.clearTimeout(botao._timerCopia);
    function ok() {
      botao.textContent = "Copiado";
      botao.classList.add("copiado");
      botao._timerCopia = window.setTimeout(function () {
        botao.textContent = original;
        botao.classList.remove("copiado");
      }, 1500);
    }
    function falhou() {
      botao.textContent = "Não copiou";
      botao.classList.remove("copiado");
      botao._timerCopia = window.setTimeout(function () {
        botao.textContent = original;
      }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(ok).catch(function () {
        fallbackCopiar(texto, ok, falhou);
      });
    } else {
      fallbackCopiar(texto, ok, falhou);
    }
  }

  function fallbackCopiar(texto, ok, falhou) {
    const area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    try {
      if (document.execCommand("copy")) {
        ok();
      } else {
        falhou();
      }
    } catch (err) {
      falhou();
    }
    document.body.removeChild(area);
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      categoria = chip.getAttribute("data-cat") || "todos";
      idAleatorio = null;
      ativarChip(chip);
      renderizar();
      if (categoria === "perigosos") {
        avisoPerigosos.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  busca.addEventListener("input", renderizar);
  botaoAleatorio.addEventListener("click", comandoAleatorio);

  document.addEventListener("keydown", function (evento) {
    const alvo = evento.target;
    const campoEditavel = alvo.isContentEditable ||
      alvo.matches("input, textarea, select");
    if (
      evento.key.toLowerCase() === "r" &&
      !evento.ctrlKey &&
      !evento.metaKey &&
      !evento.altKey &&
      !campoEditavel
    ) {
      evento.preventDefault();
      comandoAleatorio();
    }
  });

  lista.addEventListener("click", function (evento) {
    const botao = evento.target.closest("button.copiar");
    if (!botao) {
      return;
    }
    copiar(botao.getAttribute("data-cmd") || "", botao);
  });

  fetch("comandos.json")
    .then(function (resposta) {
      if (!resposta.ok) {
        throw new Error("Não foi possível carregar comandos.json");
      }
      return resposta.json();
    })
    .then(function (dados) {
      comandos = Array.isArray(dados) ? dados : dados.comandos || [];
      renderizar();
    })
    .catch(function (erro) {
      lista.innerHTML = "";
      vazio.hidden = false;
      vazio.textContent = "Não foi possível carregar a lista de comandos. Sirva a pasta com um servidor HTTP (por exemplo: python3 -m http.server).";
      console.error(erro);
    });
})();
