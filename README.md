# Écho — Veille et analyse des réseaux sociaux

Écho est une application web locale qui analyse des publications en français à partir d’un fichier CSV. Son tableau de bord permet de repérer les sujets qui gagnent en visibilité, de consulter les messages associés et de comprendre comment chaque sentiment est calculé.

**Python 3.10+ · HTML, CSS et JavaScript · Graphiques SVG · Fonctionne hors connexion**

![Tableau de bord d’Écho avec les sentiments, le volume quotidien, la répartition par réseau et les mots-clés en hausse](docs/tableau-de-bord.png)

## Démarrage rapide

Écho utilise uniquement la bibliothèque standard de Python et un navigateur moderne. Pour récupérer le projet avec Git, ouvrez un terminal et exécutez les deux commandes suivantes.

```bash
git clone https://github.com/aissamzahid/echo-social-analytics.git
cd echo-social-analytics
```

Vous pouvez aussi [télécharger le projet au format ZIP](https://github.com/aissamzahid/echo-social-analytics/archive/refs/heads/main.zip), extraire l’archive et ouvrir un terminal dans le dossier qui contient `app.py`.

**Windows** — Double-cliquez sur `Lancer.bat` ou exécutez la commande suivante.

```powershell
python app.py
```

**macOS et Linux**

```bash
python3 app.py
```

Le navigateur s’ouvre sur [http://127.0.0.1:8765](http://127.0.0.1:8765). Si ce port est occupé, utilisez l’adresse affichée dans le terminal. Gardez le terminal ouvert pendant la session et appuyez sur **Ctrl+C** pour arrêter le serveur.

## Explorer la démonstration

Écho charge automatiquement [228 lignes de données fictives](donnees/publications.csv) pour la période du 1ᵉʳ au 14 décembre 2026. Après le retrait de deux doublons et de trois lignes invalides, il reste **223 publications**, dont 97 positives, 92 neutres et 34 négatives.

1. Dans **Tendances**, comparez les deux semaines. Le mot « stage » passe de 9 à 28 publications, soit une hausse de **211,11 %**. Le mot « hackathon » passe de 0 à 26 et reçoit le statut **Nouveau**.
2. Dans **Vue d’ensemble**, sélectionnez les sept derniers jours et recherchez `stage`. Cliquez sur un jour du graphique pour lire les messages associés.
3. Dans **Publications**, cliquez sur une ligne pour voir les mots qui ont contribué à son score.
4. Réinitialisez les filtres, puis ouvrez **Rapports**. Téléchargez un bilan CSV ou un brouillon d’e-mail au format EML avec le bilan des sept derniers jours de la période. L’envoi se fait depuis votre logiciel de messagerie.

## Comment fonctionne l’analyse ?

### Sentiments

Chaque mot du lexique positif ajoute un point et chaque mot du lexique négatif en retire un. Une négation simple inverse le signe du mot concerné. Le signe du score total détermine la catégorie.

| Phrase à tester | Score | Sentiment |
|---|---:|---|
| Ce stage n’est pas mauvais. | +1 | Positif |
| Bon mais lent. | 0 | Neutre |
| Je n’aime pas ce retard. | −2 | Négatif |

Dans **Lexiques et seuil**, vous pouvez tester une phrase, modifier les listes et recalculer les résultats. Les réglages personnels sont conservés dans `donnees/preferences.json`. Le bouton **Réglages d’origine** rétablit les [paramètres fournis](donnees/parametres.json).

### Tendances

Écho compte chaque mot suivi ou hashtag une seule fois par publication. Il compare deux périodes de même durée. Si la sélection contient un nombre impair de jours, le jour le plus ancien est exclu du comparatif.

La variation en pourcentage vaut `(après − avant) × 100 / avant`. Une hausse déclenche une alerte lorsqu’elle dépasse strictement le seuil configuré, fixé à **30 %** par défaut. Si la valeur de départ est nulle, Écho distingue une première apparition d’une absence sur les deux périodes.

Les résultats reposent sur des effectifs bruts. Une hausse du volume global de publications peut donc influencer les tendances. Les lexiques peuvent aussi manquer l’ironie ou les négations complexes.

## Importer ses données

Dans **Import des données**, choisissez un CSV encodé en UTF-8. Les quatre colonnes ci-dessous sont obligatoires. Le séparateur peut être une virgule ou un point-virgule.

```csv
id;date;reseau;texte
A1;2026-12-01;Instagram;Très bon atelier de robotique !
A2;2026-12-02;X;Le bus n’est pas rapide. #transport
```

Le premier enregistrement valide de chaque identifiant est conservé. Le **Journal CSV** indique la ligne et le motif de chaque rejet. Les imports restent en mémoire pendant la session. Écho fonctionne sur fichiers locaux, sans connexion aux comptes des réseaux sociaux.

Chaque import est limité à 2 Mo, 5 000 lignes de données, 366 jours et 3 000 caractères par texte.

## Tests et exports

Depuis la racine du dépôt, lancez les commandes suivantes. Sur macOS et Linux, utilisez `python3` à la place de `python`.

```bash
python tests.py
python app.py --exemples
```

- `tests.py` exécute **26 tests** avec les paramètres d’origine et écrit les résultats attendus et obtenus dans `exports/tests.csv`.
- `app.py --exemples` génère les publications analysées, le bilan quotidien, les tendances, le journal des rejets et le brouillon hebdomadaire dans `exports/`. Cette commande utilise les réglages actifs.

## Organisation du code

| Fichier ou dossier | Rôle |
|---|---|
| [app.py](app.py) | Serveur HTTP local et échanges avec le navigateur |
| [analyse.py](analyse.py) | Normalisation, scores, filtres et tendances |
| [fichiers.py](fichiers.py) | Validation des CSV, paramètres JSON et génération des exports |
| [interface/](interface/) | Tableau de bord, interactions et graphiques SVG |
| [donnees/](donnees/) | Publications fictives et paramètres par défaut |
| [tests.py](tests.py) | Cas courants, cas limites et gestion des erreurs |

## Auteurs

**Aissam Zahid** et **Abdessamad Karkouri** ont réalisé Écho dans le cadre du module *Compétences numériques et informatique*, sous l’encadrement du **Pr Jamal Mawane**.

ENSET Mohammedia · Génie du logiciel et des systèmes informatiques distribués · 2026–2027
