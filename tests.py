"""Exécuter avec python tests.py. Chaque contrôle alimente le tableau des tests."""
from email import policy
from email.parser import BytesParser

from analyse import analyser, bilan, calendrier, evolution, filtrer, sentiment, tendances
from fichiers import (DEMO, RACINE, charger_parametres, courriel, csv_octets,
                      importer, lire_fichier, rapport, verifier_parametres)


def erreur_de(fonction, *arguments):
    try:
        fonction(*arguments)
    except ValueError as e:
        return str(e)
    return "Aucune erreur"


def tester():
    # Les résultats attendus se rapportent aux réglages fournis avec la démo.
    config = charger_parametres(origines=True)
    lignes, rejets = importer(lire_fichier(DEMO))
    publications = analyser(lignes, config)
    jours = calendrier("2026-12-01", "2026-12-14")
    stats = bilan(publications, jours, 30)
    tests = []

    def cas(categorie, entree, attendu, obtenu):
        tests.append({"cas": len(tests)+1, "type": categorie, "entree": entree,
                      "attendu": str(attendu), "obtenu": str(obtenu),
                      "etat": "OK" if attendu == obtenu else "ÉCHEC"})

    cas("Normal", "CSV de 228 lignes sur 14 jours", "223 valides, 5 rejets",
        f"{len(lignes)} valides, {len(rejets)} rejets")
    cas("Normal", "Totaux positif / neutre / négatif", "97 / 92 / 34",
        " / ".join(str(sum(stats["series"][s])) for s in ["Positif", "Neutre", "Négatif"]))
    cas("Normal", "Ce stage n’est pas bon.", "-1 Négatif", resultat("Ce stage n’est pas bon.", config))
    cas("Normal", "Ce stage n’est pas mauvais.", "1 Positif", resultat("Ce stage n’est pas mauvais.", config))
    cas("Normal", "Je n’aime pas ce retard.", "-2 Négatif", resultat("Je n’aime pas ce retard.", config))
    cas("Normal", "Filtre STAGE du 8 au 14 déc.", 28,
        len(filtrer(publications, jours[7], jours[-1], "STAGE")))
    stage = next(t for t in stats["tendances"] if t["mot"] == "stage")
    cas("Normal", "Stage, variation de 9 à 28 (%)", 211.11, stage["taux"])
    cas("Limite", "Identifiant P003 présent 2 fois", 1, sum(p["id"] == "P003" for p in lignes))
    nouveau = next(t for t in stats["tendances"] if t["mot"] == "hackathon")
    cas("Limite", "Hackathon, de 0 à 26", "Nouveau", nouveau["statut"])
    cas("Limite", "Fréquence de 0 à 0", (0, "Stable"), evolution(0, 0, 30))
    cas("Limite", "De 10 à 13, seuil de 30 %", "Sans alerte", evolution(10, 13, 30)[1])
    cas("Limite", "Même hausse, seuil de 29 %", "En hausse", evolution(10, 13, 29)[1])
    cas("Limite", "Un seul jour, comparatif", [], tendances(publications[:1], [jours[-1]], 30))
    cas("Limite", "Recherche « introuvable »", 0, len(filtrer(publications, jours[0], jours[-1], "introuvable")))
    cas("Limite", "Bon mais lent.", "0 Neutre", resultat("Bon mais lent.", config))
    cas("Erreur", "Date du 32 décembre", "Date invalide", rejets[2]["motif"].split(" (")[0])
    cas("Erreur", "Texte avec espaces seuls", "Texte vide", rejets[3]["motif"][:10])
    cas("Erreur", "Identifiant vide", "Identifiant manquant", rejets[4]["motif"])
    cas("Erreur", "Fichier de zéro octet", "Le fichier est vide.", erreur_de(importer, b""))
    cas("Erreur", "Fichier manquant", "Fichier absent", erreur_de(lire_fichier, RACINE / "absent.csv").split(" :")[0])
    cas("Erreur", "Dates dans le désordre", "La date de début dépasse la date de fin.",
        erreur_de(calendrier, jours[-1], jours[0]))
    cas("Erreur", "Seuil négatif", True, erreur_de(verifier_parametres, {**config, "seuil": -1}).startswith("Le seuil"))
    semaine = bilan(filtrer(publications, jours[7], jours[-1]), jours[7:], 30)
    message = rapport(semaine, stats["tendances"], 30, "Démo")
    eml = courriel(message, "veille@example.org", semaine)
    mail = BytesParser(policy=policy.default).parsebytes(eml)
    annexe = next(mail.iter_attachments()).get_payload(decode=True)
    cas("Normal", "Brouillon, jours du CSV joint", 7, len(annexe.splitlines()) - 1)
    cas("Normal", "Ajouter « durable » au lexique +", "1 Positif",
        resultat("durable", {**config, "positifs": config["positifs"] + ["durable"]}))
    cas("Limite", "Trois jours, ignorer le premier", [1, 1],
        tendances([{"date": j, "tags": ["test"]} for j in jours[:3]], jours[:3], 30)[0]["serie"])
    cas("Limite", "Deux hashtags #club dans un post", ["club"],
        analyser([{"texte": "#club #club"}], config)[0]["tags"])

    dossier = RACINE / "exports"
    dossier.mkdir(exist_ok=True)
    (dossier / "tests.csv").write_bytes(csv_octets(tests, list(tests[0])))
    erreurs = [t for t in tests if t["etat"] != "OK"]
    for test in erreurs:
        print(test)
    print(f"{len(tests)-len(erreurs)} / {len(tests)} tests réussis. Voir exports/tests.csv.")
    if erreurs:
        raise SystemExit(1)


def resultat(phrase, config):
    score, avis, details = sentiment(phrase, config)
    return f"{score} {avis}"


if __name__ == "__main__":
    tester()
