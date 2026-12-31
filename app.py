"""Lancement d'Écho et échanges entre le navigateur et les fonctions Python."""
import csv
import json
import sys
import webbrowser
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qsl, urlsplit

from analyse import JOUR, SEMAINE, analyser, bilan, calendrier, filtrer, sentiment
from fichiers import (RACINE, DEMO, MAX_OCTETS, COLONNES, lire_fichier, importer,
                      charger_parametres, enregistrer_parametres, csv_bilan, csv_octets,
                      csv_tendances, rapport, courriel)

PAGES = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
         "/graphiques.js": ("graphiques.js", "text/javascript"),
         "/ecran.js": ("ecran.js", "text/javascript"), "/logo.svg": ("logo.svg", "image/svg+xml")}
PORT = 8765
# L'application locale conserve le fichier actif en mémoire, sans écraser le CSV fourni.
etat = {}


def charger(contenu, nom):
    lignes, rejets = importer(contenu)
    if not lignes:
        return {"erreur": "Aucune publication valide. Fichier actif conservé.", "rejets": rejets}
    config = charger_parametres()
    etat.update(nom=nom, brut=lignes, publications=analyser(lignes, config), rejets=rejets,
                config=config, debut=lignes[-1]["date"], fin=lignes[0]["date"])
    return {"ok": True}


def selectionner(options, hebdo=False):
    debut = options.get("debut") or etat["debut"]
    fin = options.get("fin") or etat["fin"]
    if not etat["debut"] <= debut <= fin <= etat["fin"]:
        raise ValueError("Choisissez des dates ordonnées dans la période du fichier.")
    if hebdo:
        debut = (date.fromisoformat(fin) - (SEMAINE - 1) * JOUR).isoformat()
    jours = calendrier(debut, fin)
    selection = filtrer(etat["publications"], debut, fin, options.get("recherche", ""),
                        options.get("reseau", ""), options.get("avis", ""))
    return bilan(selection, jours, etat["config"]["seuil"])


def preparer_rapport(options):
    semaine = selectionner(options, True)
    fin = date.fromisoformat(semaine["jours"][-1])
    debut = (fin - (2 * SEMAINE - 1) * JOUR).isoformat()
    comparatif = None
    if debut >= etat["debut"]:
        comparatif = selectionner({**options, "debut": debut})["tendances"]
    criteres = []
    for cle, nom in [("recherche", "Recherche"), ("reseau", "Réseau"), ("avis", "Sentiment")]:
        if options.get(cle):
            criteres.append(f"{nom} : {options[cle]}")
    texte = " · ".join(criteres) or "Tous réseaux et tous sentiments confondus."
    if semaine["jours"][0] < etat["debut"]:
        texte += "\nCouverture partielle : le fichier commence le " + etat["debut"] + "."
    message = rapport(semaine, comparatif, etat["config"]["seuil"], texte)
    return message, semaine


def exporter(nom, options):
    if nom == "rapport.eml":
        message, semaine = preparer_rapport(options)
        return courriel(message, options.get("adresse", "veille@example.org"), semaine)
    if nom == "rejets.csv":
        return csv_octets(etat["rejets"], ["ligne", "id", "motif"])
    resultat = selectionner(options)
    if nom == "bilan.csv":
        return csv_bilan(resultat)
    if nom == "tendances.csv":
        return csv_tendances(resultat)
    if nom == "publications.csv":
        return csv_octets(resultat["publications"], COLONNES + ["score", "sentiment"])
    raise ValueError("Export inconnu.")


def repondre(chemin, options, corps):
    if chemin == "/import":
        return charger(corps, options.get("nom", "import.csv"))
    if chemin == "/demo" or not etat:
        info = charger(lire_fichier(DEMO), DEMO.name)
        if chemin == "/demo" or "erreur" in info:
            return info
    if chemin == "/donnees":
        resultat = selectionner(options)
        resultat["source"] = {k: etat[k] for k in ("nom", "debut", "fin", "config", "rejets")}
        resultat["source"]["total"] = len(etat["brut"])
        resultat["source"]["reseaux"] = sorted(set(p["reseau"] for p in etat["brut"]))
        return resultat
    if chemin == "/rapport":
        return preparer_rapport(options)[0]
    if chemin == "/parametres":
        config = charger_parametres(origines=True) if corps == b"defaut" else json.loads(corps)
        enregistrer_parametres(config)
        etat["config"] = config
        etat["publications"] = analyser(etat["brut"], config)
        return {"ok": True}
    if chemin == "/essai":
        score, avis, details = sentiment(corps.decode(), etat["config"])
        return {"score": score, "avis": avis, "details": details}
    raise ValueError("Page inconnue.")


class Serveur(BaseHTTPRequestHandler):
    """Ne servir que les fichiers prévus et limiter les échanges à cette machine."""

    def envoyer(self, contenu, type_mime, code=200, nom=""):
        self.send_response(code)
        self.send_header("Content-Type", type_mime)
        self.send_header("Content-Length", str(len(contenu)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
        if nom:
            self.send_header("Content-Disposition", f'attachment; filename="{nom}"')
        self.end_headers()
        self.wfile.write(contenu)

    def traiter(self):
        chemin = urlsplit(self.path).path
        options = dict(parse_qsl(urlsplit(self.path).query))
        try:
            hote = f"127.0.0.1:{self.server.server_port}"
            if self.headers.get("Host") != hote:
                raise ValueError("Adresse locale incorrecte.")
            if chemin in PAGES:
                fichier, mime = PAGES[chemin]
                return self.envoyer(lire_fichier(RACINE / "interface" / fichier), mime + "; charset=utf-8")
            corps = b""
            if chemin in ["/import", "/demo", "/parametres", "/essai"]:
                if self.command != "POST" or self.headers.get("Origin") != "http://" + hote:
                    raise ValueError("Opération locale uniquement.")
                taille = int(self.headers.get("Content-Length", "0"))
                if not 0 <= taille <= MAX_OCTETS:
                    raise ValueError("Limite de 2 Mo dépassée.")
                corps = self.rfile.read(taille)
            if chemin.startswith("/export/") and etat:
                nom = chemin[len("/export/"):]
                mime = "message/rfc822" if nom.endswith(".eml") else "text/csv; charset=utf-8"
                return self.envoyer(exporter(nom, options), mime, nom=nom)
            objet = repondre(chemin, options, corps)
            code = 400 if "erreur" in objet else 200
        except (ValueError, OSError, csv.Error, OverflowError) as erreur:
            objet = {"erreur": str(erreur)}
            code = 400
        self.envoyer(json.dumps(objet).encode(), "application/json", code)

    do_GET = traiter
    do_POST = traiter

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    if "--exemples" in sys.argv:
        charger(lire_fichier(DEMO), DEMO.name)
        dossier = RACINE / "exports"
        dossier.mkdir(exist_ok=True)
        for nom in ["publications.csv", "bilan.csv", "tendances.csv", "rejets.csv", "rapport.eml"]:
            (dossier / nom).write_bytes(exporter(nom, {}))
        print("Exemples enregistrés dans le dossier exports.")
    else:
        try:
            serveur = ThreadingHTTPServer(("127.0.0.1", PORT), Serveur)
        except OSError:
            serveur = ThreadingHTTPServer(("127.0.0.1", 0), Serveur)
        url = f"http://127.0.0.1:{serveur.server_port}"
        print("Écho est disponible sur", url, "\nArrêt avec Ctrl+C.", flush=True)
        if "--sans-navigateur" not in sys.argv:
            webbrowser.open(url)
        try:
            serveur.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            serveur.server_close()
