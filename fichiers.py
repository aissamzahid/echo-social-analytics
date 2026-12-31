"""Lecture des données, contrôles et écriture des fichiers de sortie."""
import csv
import io
import json
import re
from datetime import date
from email.message import EmailMessage
from email.policy import SMTP
from pathlib import Path

from analyse import normaliser, SENTIMENTS

RACINE = Path(__file__).resolve().parent
DEMO = RACINE / "donnees" / "publications.csv"
CONFIG = RACINE / "donnees" / "parametres.json"
PREFERENCES = RACINE / "donnees" / "preferences.json"
COLONNES = ["id", "date", "reseau", "texte"]
MAX_OCTETS = 2_000_000
MAX_JOURS = 366
MAX_LIGNES = 5000


def lire_fichier(chemin):
    try:
        return chemin.read_bytes()
    except FileNotFoundError:
        raise ValueError(f"Fichier absent : {chemin.name}.")
    except OSError:
        raise ValueError(f"Lecture impossible : {chemin.name}.")


def verifier_parametres(config):
    if not isinstance(config, dict) or type(config.get("seuil")) not in (int, float):
        raise ValueError("Le seuil doit être un nombre.")
    if not 0 <= config["seuil"] <= 10000:
        raise ValueError("Le seuil doit être compris entre 0 et 10 000 %.")
    for cle in ["positifs", "negatifs", "negations", "mots_cles"]:
        liste = config.get(cle)
        if not isinstance(liste, list) or not 1 <= len(liste) <= 500:
            raise ValueError(f"La liste « {cle} » doit contenir de 1 à 500 mots.")
        for mot in liste:
            if not isinstance(mot, str) or not re.fullmatch(r"\w{1,50}", mot):
                raise ValueError("Chaque entrée doit être un seul mot de 1 à 50 caractères.")
        uniques = set(normaliser(mot) for mot in liste)
        if len(uniques) != len(liste):
            raise ValueError(f"Mot en double dans la liste « {cle} ».")
    vus = set()
    for cle in ["positifs", "negatifs", "negations"]:
        for mot in config[cle]:
            if normaliser(mot) in vus:
                raise ValueError(f"« {mot} » figure dans deux lexiques incompatibles.")
            vus.add(normaliser(mot))
    return config


def charger_parametres(origines=False):
    source = CONFIG if origines or not PREFERENCES.exists() else PREFERENCES
    try:
        return verifier_parametres(json.loads(lire_fichier(source)))
    except (UnicodeError, json.JSONDecodeError):
        raise ValueError(f"Le fichier {source.name} est illisible.")


def enregistrer_parametres(config):
    verifier_parametres(config)
    temporaire = PREFERENCES.with_suffix(".tmp")
    temporaire.write_text(json.dumps(config, indent=2, ensure_ascii=False), encoding="utf-8")
    temporaire.replace(PREFERENCES)


def erreur_ligne(ligne, vus):
    if not ligne["id"]:
        return "Identifiant manquant"
    if ligne["id"] in vus:
        return "Identifiant en double"
    try:
        if date.fromisoformat(ligne["date"]).isoformat() != ligne["date"]:
            return "Format de date invalide (AAAA-MM-JJ)"
    except ValueError:
        return "Date invalide (AAAA-MM-JJ)"
    if not ligne["reseau"] or len(ligne["reseau"]) > 60:
        return "Réseau manquant ou trop long"
    if not any(c.isalnum() for c in ligne["texte"]):
        return "Texte vide ou sans lettre ni chiffre"
    if len(ligne["texte"]) > 3000 or len(ligne["id"]) > 100:
        return "Texte ou identifiant trop long"
    return ""


def importer(contenu):
    if len(contenu) > MAX_OCTETS:
        raise ValueError("Fichier trop volumineux (2 Mo maximum).")
    try:
        texte = contenu.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ValueError("Enregistrez le CSV en UTF-8.")
    if not texte.strip():
        raise ValueError("Le fichier est vide.")
    sep = ";" if ";" in texte.splitlines()[0] else ","
    lecteur = csv.reader(io.StringIO(texte), delimiter=sep, strict=True)
    noms = [nom.strip().lower() for nom in next(lecteur)]
    if not all(c in noms for c in COLONNES) or len(noms) != len(set(noms)):
        raise ValueError("En-têtes requis une seule fois : id, date, reseau, texte.")
    valides, rejets = [], []
    vus = set()
    for valeurs in lecteur:
        if len(valides) + len(rejets) >= MAX_LIGNES:
            raise ValueError(f"Limite de {MAX_LIGNES} lignes dépassée.")
        ligne = dict(zip(noms, [v.strip() for v in valeurs]))
        if len(valeurs) != len(noms):
            motif = "Nombre de colonnes incorrect"
        else:
            motif = erreur_ligne(ligne, vus)
        if motif:
            rejets.append({"ligne": lecteur.line_num, "id": ligne.get("id", ""), "motif": motif})
        else:
            vus.add(ligne["id"])
            valides.append(ligne)
    if not valides and not rejets:
        raise ValueError("Le fichier ne contient que les en-têtes.")
    valides.sort(key=lambda p: p["date"], reverse=True)
    if valides:
        ecart = date.fromisoformat(valides[0]["date"]) - date.fromisoformat(valides[-1]["date"])
        if ecart.days >= MAX_JOURS:
            raise ValueError(f"Les données doivent couvrir au plus {MAX_JOURS} jours.")
    return valides, rejets


def cellule(valeur):
    # Éviter de faire interpréter un texte de publication comme une formule dans Excel.
    if isinstance(valeur, str) and valeur.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + valeur
    return valeur


def csv_octets(lignes, colonnes):
    sortie = io.StringIO(newline="")
    ecrivain = csv.writer(sortie, delimiter=";")
    ecrivain.writerow(colonnes)
    for objet in lignes:
        ecrivain.writerow([cellule(objet[c]) for c in colonnes])
    return sortie.getvalue().encode("utf-8-sig")


def csv_bilan(resultat):
    lignes = []
    series = resultat["series"]
    for i, jour in enumerate(resultat["jours"]):
        ligne = {"date": jour}
        for nom in series:
            ligne[nom] = series[nom][i]
        lignes.append(ligne)
    return csv_octets(lignes, ["date", "Total"] + SENTIMENTS)


def csv_tendances(resultat):
    jours = resultat["jours"]
    n = len(jours) // 2
    lignes = []
    for t in resultat["tendances"]:
        lignes.append({**t, "debut_1": jours[-2*n], "fin_1": jours[-n-1],
                       "debut_2": jours[-n], "fin_2": jours[-1], "variation_pct": t["taux"]})
    return csv_octets(lignes, ["mot", "debut_1", "fin_1", "avant", "debut_2", "fin_2",
                               "apres", "variation_pct", "statut"])


def rapport(resultat, comparatif, seuil, filtres):
    """Le bilan porte sur sept jours. Les tendances utilisent aussi les sept précédents."""
    dates = resultat["jours"]
    debut, fin = [date.fromisoformat(j).strftime("%d/%m/%Y") for j in (dates[0], dates[-1])]
    total = len(resultat["publications"])
    sujet = f"Écho | Veille du {debut} au {fin}"
    lignes = ["Bonjour,", "", f"Voici le bilan du {debut} au {fin}.", filtres, "",
              f"{total} publication{'s' if total != 1 else ''} sur 7 jours."]
    for cle in SENTIMENTS:
        nombre = sum(resultat["series"][cle])
        part = round(nombre * 100 / total, 1) if total else 0
        lignes.append(f"• {cle} : {nombre} ({str(part).replace('.', ',')} %)")
    lignes += ["", f"Comparaison avec les 7 jours précédents (seuil de hausse > {seuil} %)"]
    if comparatif is None:
        lignes.append("Historique insuffisant pour comparer deux semaines complètes.")
    else:
        signaux = []
        for t in comparatif:
            if t["statut"] == "Nouveau":
                signaux.append(f"• #{t['mot']} : nouveau ({t['apres']} publications)")
            elif t["statut"] == "En hausse":
                taux = str(t["taux"]).replace(".", ",")
                signaux.append(f"• #{t['mot']} : de {t['avant']} à {t['apres']} (+{taux} %)")
        lignes.extend(signaux or ["Aucun mot nouveau ni hausse au-dessus du seuil."])
    lignes += ["", "Le bilan quotidien est joint au format CSV.", "", "Cordialement,",
               "Abdessamad KARKOURI et Aissam ZAHID"]
    return {"sujet": sujet, "corps": "\n".join(lignes)}


def courriel(message, destinataire, resultat):
    if not re.fullmatch(r"[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}", destinataire, re.ASCII):
        raise ValueError("Adresse e-mail invalide.")
    mail = EmailMessage(policy=SMTP)
    mail["X-Unsent"] = "1"
    mail["To"] = destinataire
    mail["Subject"] = message["sujet"]
    mail.set_content(message["corps"])
    mail.add_attachment(csv_bilan(resultat), maintype="text", subtype="csv", filename="bilan_semaine.csv")
    return mail.as_bytes()
