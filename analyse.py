"""Les règles de calcul d'Écho. Aucune dépendance graphique."""
import re
import unicodedata
from datetime import date, timedelta

JOUR = timedelta(days=1)
SEMAINE = 7
SENTIMENTS = ["Positif", "Neutre", "Négatif"]


def normaliser(texte):
    """Même écriture pour « École », « école » et « ecole »."""
    lettres = unicodedata.normalize("NFD", texte.lower())
    return "".join(c for c in lettres if not unicodedata.combining(c))


def mots(texte):
    return re.findall(r"\w+", normaliser(texte))


def sentiment(texte, parametres):
    """Chaque mot du lexique apporte un point, positif ou négatif."""
    positifs = mots(" ".join(parametres["positifs"]))
    negatifs = mots(" ".join(parametres["negatifs"]))
    negations = mots(" ".join(parametres["negations"]))
    score = 0
    details = []
    # Les apostrophes séparent les mots. La ponctuation arrête la négation.
    for morceau in re.split(r"[.,!?;:\n]|\bmais\b", texte.lower()):
        liste = mots(morceau)
        attente = ""
        for i, mot in enumerate(liste):
            if mot in negations:
                attente = mot
                continue
            if mot in positifs:
                point = 1
            elif mot in negatifs:
                point = -1
            else:
                continue
            # Deux constructions : « pas très bon » et « je n'aime pas ».
            apres = liste[i + 1:i + 2]
            avant = liste[max(0, i - 2):i]
            expression = mot
            if attente:
                point = -point
                expression = attente + " … " + mot
                attente = ""
            elif apres and apres[0] in ("pas", "jamais") and ("n" in avant or "ne" in avant):
                point = -point
                expression = mot + " " + apres[0]
                liste[i + 1] = ""  # La négation a déjà servi.
            details.append(f"{expression} ({point:+d})")
            score += point
    etiquette = "Neutre"
    if score > 0:
        etiquette = "Positif"
    elif score < 0:
        etiquette = "Négatif"
    return score, etiquette, details


def analyser(publications, parametres):
    """Préparer une fois chaque texte, puis réutiliser les résultats pour les filtres."""
    resultat = []
    suivis = mots(" ".join(parametres["mots_cles"]))
    for ligne in publications:
        texte = ligne["texte"]
        score, avis, details = sentiment(texte, parametres)
        termes = mots(texte)
        etiquettes = re.findall(r"#(\w+)", normaliser(texte))
        for mot in suivis:
            if mot in termes and mot not in etiquettes:
                etiquettes.append(mot)
        resultat.append({**ligne, "score": score, "sentiment": avis, "details": details,
                         "termes": termes, "tags": sorted(set(etiquettes))})
    return resultat


def filtrer(publications, debut, fin, recherche="", reseau="", avis=""):
    """Les dates ISO se comparent directement. Chaque mot demandé doit être présent."""
    demandes = mots(recherche)
    selection = []
    for p in publications:
        if not debut <= p["date"] <= fin:
            continue
        if reseau and p["reseau"] != reseau:
            continue
        if avis and p["sentiment"] != avis:
            continue
        if recherche.strip() and (not demandes or not all(m in p["termes"] for m in demandes)):
            continue
        selection.append(p)
    return selection


def calendrier(debut, fin):
    jour = date.fromisoformat(debut)
    dernier = date.fromisoformat(fin)
    if jour > dernier:
        raise ValueError("La date de début dépasse la date de fin.")
    jours = []
    for i in range((dernier - jour).days + 1):
        jours.append((jour + i * JOUR).isoformat())
    return jours


def evolution(avant, apres, seuil):
    if avant == 0:
        if apres > 0:
            return None, "Nouveau"
        return 0, "Stable"
    taux = (apres - avant) * 100 / avant
    if taux > seuil:
        statut = "En hausse"
    elif taux < 0:
        statut = "En baisse"
    elif taux == 0:
        statut = "Stable"
    else:
        statut = "Sans alerte"
    return round(taux, 2), statut


def tendances(selection, jours, seuil):
    """Un mot compte au plus une fois par publication. Comparer deux durées égales."""
    duree = len(jours) // 2
    if duree == 0:
        return []
    frequences = {}
    for p in selection:
        for mot in p["tags"]:
            if mot not in frequences:
                frequences[mot] = [0] * len(jours)
            indice = jours.index(p["date"])
            frequences[mot][indice] += 1
    lignes = []
    for mot, serie in frequences.items():
        # Si la durée est impaire, écarter le jour le plus ancien du comparatif.
        avant = sum(serie[-2 * duree:-duree])
        apres = sum(serie[-duree:])
        if avant + apres == 0:
            continue
        taux, statut = evolution(avant, apres, seuil)
        lignes.append({"mot": mot, "avant": avant, "apres": apres, "taux": taux,
                       "statut": statut, "serie": serie[-2 * duree:]})
    return sorted(lignes, key=lambda t: (-t["apres"], -t["avant"], t["mot"]))


def bilan(selection, jours, seuil):
    series = {"Total": [0] * len(jours)}
    for cle in SENTIMENTS:
        series[cle] = [0] * len(jours)
    reseaux = {}
    for p in selection:
        i = jours.index(p["date"])
        series["Total"][i] += 1
        series[p["sentiment"]][i] += 1
        reseau = p["reseau"]
        reseaux[reseau] = reseaux.get(reseau, 0) + 1
    return {"jours": jours, "series": series, "reseaux": reseaux,
            "tendances": tendances(selection, jours, seuil), "publications": selection}
