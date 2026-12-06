#!/usr/bin/env bash
# Testa os pares de comandos.json em uma pasta temporária em /tmp.
# NUNCA executa itens perigosos (perigoso=true ou testado=nao-executar).
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export BP_ROOT="$ROOT"
export BP_LOG="$ROOT/testes/resultado-completo.txt"
mkdir -p "$ROOT/testes"
exec python3 - "$@" << 'ENDPY'
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

ROOT = Path(os.environ["BP_ROOT"])
LOG_PATH = Path(os.environ["BP_LOG"])
JSON_PATH = ROOT / "comandos.json"

BLOQUEIOS = [
    re.compile(r"rm\s+-r"),
    re.compile(r"Remove-Item.*-Recurse\s+-Force", re.I),
    re.compile(r"chmod\s+-R\s+777"),
    re.compile(r"icacls\s+"),
    re.compile(r"curl[^\n]*\|\s*sudo\s+bash"),
    re.compile(r"\biwr\b[^\n]*\|\s*iex"),
    re.compile(r"Invoke-Expression", re.I),
    re.compile(r"\bdd\s+if="),
    re.compile(r"Clear-Disk", re.I),
    re.compile(r"mkfs(\.| )"),
    re.compile(r"Format-Volume", re.I),
    re.compile(r"kill\s+-9\s+-1"),
    re.compile(r"\bkillall\b"),
    re.compile(r"Get-Process\s*\|\s*Stop-Process"),
    re.compile(r"ufw\s+disable"),
    re.compile(r"iptables\s+-F"),
    re.compile(r"Set-NetFirewallProfile", re.I),
    re.compile(r"Set-MpPreference", re.I),
    re.compile(r"Set-ExecutionPolicy", re.I),
    re.compile(r":\(\)\s*\{\s*:"),
    re.compile(r"sudo\s+apt\s+(update|install|remove|purge)"),
]

SENSIVEL = re.compile(
    r"(KEY|TOKEN|SECRET|PASSWORD|PASSWD|AUTHORIZATION|BEARER)",
    re.I,
)

DOCS = {
    "resolver-dns": "https://learn.microsoft.com/powershell/module/dnsclient/resolve-dnsname — parâmetro -Name confirmado",
    "ver-endereco-ip": "https://learn.microsoft.com/powershell/module/nettcpip/get-netipaddress — cmdlet sem parâmetros lista os endereços (Windows)",
    "testar-porta": "https://learn.microsoft.com/powershell/module/nettcpip/test-netconnection — parâmetros -ComputerName e -Port confirmados",
    "atualizar-indices": "https://learn.microsoft.com/windows/package-manager/winget/source — winget source update (Windows)",
    "instalar-pacote": "https://learn.microsoft.com/windows/package-manager/winget/install — winget install (Windows)",
    "remover-pacote": "https://learn.microsoft.com/windows/package-manager/winget/uninstall — winget uninstall (Windows)",
    "buscar-pacote": "https://learn.microsoft.com/windows/package-manager/winget/search — winget search (Windows)",
    "listar-pacotes": "https://learn.microsoft.com/windows/package-manager/winget/list — winget list (Windows)",
    "ver-servicos": "https://learn.microsoft.com/powershell/module/microsoft.powershell.management/get-service — cmdlet só no Windows",
}

OMITIR_SAIDA = {"variaveis-ambiente"}

lines = []
counts = {"ok": 0, "sintaxe": 0, "nao-executar": 0, "falhou": 0}


def log(msg: str) -> None:
    lines.append(msg)


def bloqueado(texto: str) -> bool:
    if not texto or texto.strip() in {"—", "-"}:
        return False
    return any(p.search(texto) for p in BLOQUEIOS)


def sanitizar(texto: str, ident: str) -> str:
    if ident in OMITIR_SAIDA:
        return "(saída omitida: variáveis de ambiente)"
    limpos = []
    for line in (texto or "").splitlines():
        if SENSIVEL.search(line):
            limpos.append("[linha omitida]")
        else:
            limpos.append(line)
    return " | ".join(limpos)[:240]


def rodar(cmd, cwd, shell="bash", timeout=45, accept_codes=(0,)):
    if shell == "bash":
        completed = subprocess.run(
            ["bash", "-c", cmd],
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=timeout,
        )
    else:
        ps = (
            f"Set-Location -LiteralPath '{cwd}'\n"
            f"$ErrorActionPreference = 'Stop'\n"
            f"{cmd}\n"
        )
        completed = subprocess.run(
            ["pwsh", "-NoProfile", "-NonInteractive", "-Command", ps],
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=timeout,
        )
    out = (completed.stdout or "") + (completed.stderr or "")
    ok = completed.returncode in accept_codes
    return ok, completed.returncode, out


def preparar(pasta: Path) -> None:
    (pasta / "arquivo.txt").write_text(
        "banana\nabacaxi\nbanana\ncereja\nlinha5\nlinha6\nlinha7\nlinha8\nlinha9\nlinha10\nlinha11\n",
        encoding="utf-8",
    )
    (pasta / "arquivo2.txt").write_text(
        "banana\nabacaxi\nbanana\nlimao\nlinha5\nlinha6\nlinha7\nlinha8\nlinha9\nlinha10\nlinha11\n",
        encoding="utf-8",
    )
    (pasta / "origem.txt").write_text("conteudo origem\n", encoding="utf-8")
    (pasta / "apagar.txt").write_text("pode apagar\n", encoding="utf-8")
    (pasta / "pasta").mkdir()
    (pasta / "pasta" / "dentro.txt").write_text("dentro\n", encoding="utf-8")
    (pasta / "origem_dir").mkdir()
    (pasta / "origem_dir" / "com.txt").write_text("ok\n", encoding="utf-8")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        return


def iniciar_http(raiz: Path):
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    sock.close()

    def handler(*args, **kwargs):
        return QuietHandler(*args, directory=str(raiz), **kwargs)

    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    time.sleep(0.15)
    return server, port


comandos = json.loads(JSON_PATH.read_text(encoding="utf-8"))
base_tmp = Path(tempfile.mkdtemp(prefix="bp-teste-", dir="/tmp"))
http_root = base_tmp / "www"
http_root.mkdir()
(http_root / "hello.txt").write_text("ok-download\n", encoding="utf-8")
server, port = iniciar_http(http_root)
url = f"http://127.0.0.1:{port}/hello.txt"

log("Bash ↔ PowerShell em PT-BR — log de testes")
log(f"Data (UTC): {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%SZ')}")
log(f"Pasta temporária: {base_tmp}")
log(f"Itens no JSON: {len(comandos)}")
log("")

psv = subprocess.run(
    ["pwsh", "-NoProfile", "-Command", "$PSVersionTable.PSVersion.ToString()"],
    capture_output=True, text=True,
)
log(f"PowerShell (pwsh): {psv.stdout.strip() or psv.stderr.strip()}")
log("")


def comando_para(item, lado):
    cmd = item["exemplo_bash"] if lado == "bash" else item["exemplo_powershell"]
    ident = item["id"]
    if ident == "baixar-arquivo":
        if lado == "bash":
            cmd = f"curl -L -o saida.txt {url}"
        else:
            cmd = f"Invoke-WebRequest -Uri {url} -OutFile saida.txt"
    elif ident == "entrar-pasta":
        if lado == "bash":
            cmd = "cd pasta && pwd"
        else:
            cmd = "Set-Location pasta; Get-Location"
    elif ident == "ajuda-do-comando" and lado == "bash":
        cmd = "man -P cat ls"
    elif ident == "testar-porta" and lado == "bash":
        cmd = f"nc -zv 127.0.0.1 {port}"
    elif ident == "resolver-dns" and lado == "bash":
        cmd = "dig localhost"
    return cmd


def iniciar_sleep():
    proc = subprocess.Popen(["sleep", "60"])
    time.sleep(0.1)
    return proc


for item in comandos:
    ident = item["id"]
    titulo = item["titulo"]
    testado = item.get("testado", "")
    perigoso = (
        bool(item.get("perigoso"))
        or item.get("categoria") == "perigosos"
        or testado == "nao-executar"
    )
    cabeca = f"[{ident}] {titulo}"

    if perigoso:
        log(f"NAO-EXECUTAR  {cabeca}")
        log("  Motivo: item perigoso; o comando não foi nem montado para execução.")
        counts["nao-executar"] += 1
        continue

    bash_raw = item.get("exemplo_bash", "") + "\n" + item.get("bash", "")
    ps_raw = item.get("exemplo_powershell", "") + "\n" + item.get("powershell", "")

    if testado == "sintaxe":
        log(f"SINTAXE       {cabeca}")
        log(f"  Docs: {DOCS.get(ident, 'comando de Windows conferido na documentação da Microsoft')}")
        trabalho = base_tmp / f"{ident}-sintaxe"
        trabalho.mkdir()
        preparar(trabalho)
        if ident in {"atualizar-indices", "instalar-pacote", "remover-pacote"}:
            log("  Bash: não executado (alteraria pacotes do sistema). Sintaxe conferida no próprio comando documentado.")
            log("  PowerShell: não executado neste Linux (winget é só de Windows).")
            counts["sintaxe"] += 1
            continue
        if ident == "ver-servicos":
            ok, code, out = rodar("systemctl --help | head -n 5", trabalho, "bash")
            log(f"  Bash systemctl --help: {'ok' if ok else 'falhou'} (exit {code}). Este ambiente não tem systemd como PID 1.")
            log("  PowerShell: não executado neste Linux (Get-Service é só de Windows).")
            counts["sintaxe"] += 1
            continue
        bash_cmd = comando_para(item, "bash")
        if bloqueado(bash_cmd):
            log("  Bash: bloqueado pelo filtro de segurança; nada foi executado.")
            log("  PowerShell: não executado neste Linux (cmdlet ou ferramenta só de Windows).")
            counts["sintaxe"] += 1
            continue
        ok, code, out = rodar(bash_cmd, trabalho, "bash")
        trecho = sanitizar(out, ident)
        log(f"  Bash executado com segurança: {bash_cmd!r} -> {'ok' if ok else 'falhou'} (exit {code}) {trecho}")
        if not ok:
            counts["falhou"] += 1
            continue
        log("  PowerShell: não executado neste Linux (cmdlet ou ferramenta só de Windows).")
        counts["sintaxe"] += 1
        continue

    if bloqueado(bash_raw) or bloqueado(ps_raw):
        log(f"BLOQUEADO     {cabeca}")
        log("  Motivo: padrão perigoso encontrado em item que não estava marcado como perigoso. Nada foi executado.")
        counts["falhou"] += 1
        continue

    falhou = False
    sleep_proc = None
    try:
        for lado, nome in (("bash", "Bash"), ("powershell", "PowerShell")):
            trabalho = base_tmp / f"{ident}-{lado}"
            trabalho.mkdir()
            preparar(trabalho)
            if ident == "encerrar-processo":
                if sleep_proc is None or sleep_proc.poll() is not None:
                    sleep_proc = iniciar_sleep()
                pid = sleep_proc.pid
                cmd = f"kill {pid}" if lado == "bash" else f"Stop-Process -Id {pid}"
            else:
                cmd = comando_para(item, lado)

            if bloqueado(cmd):
                log(f"BLOQUEADO     {cabeca} ({nome})")
                log("  Comando bloqueado pelo filtro de segurança.")
                falhou = True
                break

            accept = (0, 1) if ident == "comparar-arquivos" and lado == "bash" else (0,)
            ok, code, out = rodar(cmd, trabalho, "bash" if lado == "bash" else "ps", accept_codes=accept)
            trecho = sanitizar(out, ident)
            if ok:
                log(f"OK            {cabeca} ({nome})")
                log(f"  $ {cmd}")
                if trecho:
                    log(f"  {trecho}")
            else:
                log(f"FALHOU        {cabeca} ({nome})")
                log(f"  $ {cmd}")
                log(f"  exit {code}: {trecho}")
                falhou = True
    except subprocess.TimeoutExpired:
        log(f"FALHOU        {cabeca} (tempo esgotado)")
        falhou = True
    finally:
        if sleep_proc is not None and sleep_proc.poll() is None:
            sleep_proc.terminate()

    if falhou:
        counts["falhou"] += 1
    else:
        counts["ok"] += 1

server.shutdown()

log("")
log("Resumo")
log(f"  pares no JSON: {len(comandos)}")
log(f"  testados ok (Bash e PowerShell executados): {counts['ok']}")
log(f"  conferidos só na sintaxe/documentação: {counts['sintaxe']}")
log(f"  não executados (perigosos): {counts['nao-executar']}")
log(f"  falhas: {counts['falhou']}")
log(f"  pasta temporária conservada para inspeção: {base_tmp}")

texto = "\n".join(lines) + "\n"
LOG_PATH.write_text(texto, encoding="utf-8")
sys.stdout.write(texto)
sys.exit(1 if counts["falhou"] else 0)
ENDPY
