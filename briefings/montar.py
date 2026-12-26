#!/usr/bin/env python3
"""Valida briefings.json e gera index.html. Uso: python3 briefings/montar.py"""
import base64, json, pathlib, sys, unicodedata
P = pathlib.Path(__file__).parent
d = json.loads((P / "briefings.json").read_text("utf-8"))
TXT = "id marca categoria setor local nivel resumo sobre desafio publico direcao restricoes portfolio".split()
LST = "objetivos personalidade evitar entregaveis".split()
erros, ids, marcas, numeros = [], set(), set(), set()
norm = lambda s: unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower().strip()
for e in d["edicoes"]:
    if e["numero"] in numeros: erros.append(f"edição {e['numero']} repetida")
    numeros.add(e["numero"])
    if len(e["briefings"]) != 6: erros.append(f"edição {e['numero']}: precisa de 6 briefings")
    for b in e["briefings"]:
        n = b.get("id", "?")
        erros += [f"{n}: falta {c}" for c in TXT if not str(b.get(c, "")).strip()]
        erros += [f"{n}: {c} precisa de 3 itens ou mais" for c in LST if len(b.get(c, [])) < 3]
        erros += [f"{n}: falta cliente.{c}" for c in ("nome", "papel", "fala", "opiniao") if not b.get("cliente", {}).get(c)]
        if not isinstance(b.get("prazo_dias"), int): erros.append(f"{n}: prazo_dias inválido")
        if b.get("categoria") != "Identidade visual": erros.append(f"{n}: categoria deve ser Identidade visual")
        if b.get("nivel") not in ("Iniciante", "Intermediário", "Avançado"): erros.append(f"{n}: nível inválido")
        if n in ids or norm(b.get("marca", "")) in marcas: erros.append(f"{n}: marca ou id repetido")
        if n in ("inicio", "briefings", "como", "duvidas", "conteudo", "home", "leitura"): erros.append(f"{n}: id reservado")
        ids.add(n); marcas.add(norm(b.get("marca", "")))
if erros: sys.exit("Corrija antes de publicar:\n- " + "\n- ".join(erros))
f = lambda n: base64.b64encode((P / "fontes" / n).read_bytes()).decode()
h = (P / "modelo.html").read_text("utf-8")
for k, v in {"/*GABARITO*/": f("gabarito.woff2"), "/*ONEST*/": f("onest.woff2"),
             "/*DADOS*/": json.dumps(d, ensure_ascii=False).replace("<", "\\u003c")}.items():
    h = h.replace(k, v)
(P / "index.html").write_text(h, "utf-8")
print(f"index.html gerado: {len(d['edicoes'])} edição(ões), {len(ids)} briefings")
