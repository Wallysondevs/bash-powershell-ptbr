(function () {
  "use strict";

  const lista = document.getElementById("lista");
  const busca = document.getElementById("busca");
  const vazio = document.querySelector("p.vazio");
  const avisoPerigosos = document.getElementById("perigosos");
  const chips = Array.from(document.querySelectorAll(".chip[data-cat]"));

  let comandos = [];
  let categoria = "todos";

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

  function ladoHTML(item, classe, rotulo, comando, chave) {
    const botao = podeCopiar(item, chave)
      ? `<button type="button" class="copiar" data-cmd="${escapar(comando)}" aria-label="Copiar comando ${rotulo}">Copiar</button>`
      : "";
    const exibido = comandoVazio(comando) ? "—" : comando;
    return (
      `<div class="lado ${classe}">` +
      `<p class="rotulo">${rotulo}</p>` +
      `<pre><code>${escapar(exibido)}</code></pre>` +
      botao +
      `</div>`
    );
  }

  function alertaHTML(item) {
    if (!item.perigoso) {
      return "";
    }
    const risco = item.alerta ? `<p><strong>Risco:</strong> ${escapar(item.alerta)}</p>` : "";
    const alternativa = item.alternativa
      ? `<p><strong>Alternativa:</strong> ${escapar(item.alternativa)}</p>`
      : "";
    return `<div class="alerta">${risco}${alternativa}</div>`;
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
      `<p class="explica">${escapar(item.explicacao)}</p>` +
      alertaHTML(item) +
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
    const temPerigoso = visiveis.some(function (item) {
      return item.perigoso || item.categoria === "perigosos";
    });
    avisoPerigosos.hidden = !temPerigoso;
  }

  function ativarChip(botao) {
    chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip === botao ? "true" : "false");
    });
  }

  function copiar(texto, botao) {
    const original = botao.textContent;
    function ok() {
      botao.textContent = "Copiado";
      window.setTimeout(function () {
        botao.textContent = original;
      }, 1500);
    }
    function falhou() {
      botao.textContent = "Não copiou";
      window.setTimeout(function () {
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
      ativarChip(chip);
      renderizar();
      if (categoria === "perigosos") {
        avisoPerigosos.removeAttribute("hidden");
        avisoPerigosos.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  busca.addEventListener("input", renderizar);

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
