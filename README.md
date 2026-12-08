# FastAPI Docker Backend — Utilisateurs & Publications

[![CI](https://github.com/mohammed01-bash/fastapi-docker-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/mohammed01-bash/fastapi-docker-backend/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.12-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-009688)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-336791)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED)

Application complète de gestion d'utilisateurs et de publications : une **API REST FastAPI** sécurisée par **JWT**, une base **PostgreSQL**, un reverse proxy **Nginx** et une interface web en **JavaScript Vanilla**. Le tout se lance en une seule commande avec Docker Compose et est couvert par des tests automatisés exécutés en CI.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [Démarrage rapide](#démarrage-rapide)
- [Endpoints de l'API](#endpoints-de-lapi)
- [Tests et CI](#tests-et-ci)
- [Structure du projet](#structure-du-projet)
- [Choix techniques](#choix-techniques)
- [Auteur](#auteur)

---

## Fonctionnalités

- Inscription, connexion et profil courant (`/users/me`) avec jetons **JWT**
- Mots de passe hachés avec **bcrypt** (jamais renvoyés au client)
- CRUD complet des publications, modification/suppression réservées à l'auteur (**403** sinon)
- Désactivation de compte (suppression logique) : les publications de l'auteur sont **automatiquement masquées**
- Validation des entrées avec **Pydantic**, migrations versionnées avec **Alembic**
- Tâche en arrière-plan (email de bienvenue simulé) à l'inscription

---

## Architecture

```mermaid
flowchart LR
    B[Navigateur] -->|:80| N[Nginx]
    N -->|/app/| FE[Frontend Vanilla JS]
    N -->|API| F[FastAPI :8000]
    F -->|SQLAlchemy| P[(PostgreSQL)]
```

| Service | Rôle |
|---|---|
| **Nginx** | Point d'entrée unique (port 80) : sert le frontend et fait office de reverse proxy vers l'API |
| **FastAPI** | API REST (routes, validation, authentification JWT) |
| **PostgreSQL** | Stockage persistant (volume Docker) |
| **Frontend** | Interface HTML/CSS/JavaScript Vanilla, sans framework |

---

## Démarrage rapide

**Prérequis :** Docker et Docker Compose.

1. Créer un fichier `.env` à la racine :

```env
DATABASE_HOSTNAME=postgres_db
DATABASE_PORT=5432
DATABASE_PASSWORD=change_me
DATABASE_NAME=fastapi
DATABASE_USERNAME=postgres
SECRET_KEY=une_cle_secrete_longue_et_aleatoire
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

2. Lancer toute la stack :

```bash
docker compose up -d --build
```

3. Accéder à l'application :

| Ressource | URL |
|---|---|
| Interface web | http://localhost/app/ |
| Documentation interactive (Swagger) | http://localhost/docs |

---

## Endpoints de l'API

| Méthode | URL | Description | Auth |
|---|---|---|---|
| POST | `/users` | Inscription | — |
| POST | `/login` | Connexion (form `username`/`password`), renvoie un JWT | — |
| GET | `/users` | Liste des utilisateurs actifs | — |
| GET | `/users/me` | Profil courant | ✅ |
| GET | `/users/{id}` | Détail d'un utilisateur actif | — |
| PATCH | `/users/{id}` | Modifier son profil | ✅ (soi-même) |
| PATCH / DELETE | `/users/{id}/deactivate` · `/users/{id}` | Désactiver son compte | ✅ (soi-même) |
| GET | `/users/{id}/posts` | Publications d'un utilisateur actif | — |
| DELETE | `/users/{id}/posts` | Supprimer toutes ses publications | ✅ (soi-même) |
| POST | `/posts` | Créer une publication | ✅ |
| GET | `/posts` | Lister (`limit`, `skip`, `search`) | — |
| GET | `/posts/{id}` | Détail d'une publication | — |
| PATCH | `/posts/{id}` | Modifier sa publication | ✅ (auteur) |
| DELETE | `/posts/{id}` | Supprimer sa publication | ✅ (auteur) |

Codes d'erreur utilisés : **401** (non authentifié), **403** (action interdite), **404** (introuvable ou auteur désactivé), **409** (email déjà utilisé), **422** (données invalides).

---

## Tests et CI

Les tests (`tests/test_api.py`) utilisent le `TestClient` de FastAPI et une base **SQLite en mémoire** injectée via `dependency_overrides[get_db]` : aucune base PostgreSQL n'est nécessaire.

Ils couvrent l'inscription et la connexion JWT, le profil courant, les protections 403, le CRUD des publications et le masquage des publications après désactivation du compte auteur.

```bash
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
pytest -v
```

Une pipeline **GitHub Actions** (`.github/workflows/ci.yml`) exécute ces tests sous Python 3.12 à chaque `push` et `pull_request`.

---

## Structure du projet

```text
.
├── main.py               # Endpoints de l'API
├── models.py             # Modèles SQLAlchemy (tables)
├── schemas.py            # Schémas Pydantic (validation entrée/sortie)
├── database.py           # Connexion PostgreSQL et get_db()
├── config.py             # Variables d'environnement (pydantic-settings)
├── utils.py              # Hachage bcrypt et création des JWT
├── oauth2.py             # Décodage du token et get_current_user()
├── frontend/             # Interface web servie sur http://localhost/app/
│   ├── css/style.css     # Styles de l'interface
│   ├── js/api.js         # Appels fetch() vers l'API
│   ├── js/auth.js        # Connexion, inscription et token JWT
│   ├── js/posts.js       # Affichage et gestion des articles
│   ├── index.html        # Accueil / authentification
│   ├── posts.html        # Fil d'articles
│   └── profile.html      # Profil utilisateur
├── nginx/default.conf    # Reverse proxy et service du frontend
├── alembic/              # Migrations de la base
├── tests/test_api.py     # Tests pytest
├── .github/workflows/    # CI GitHub Actions
├── dockerfile            # Image de l'API
├── docker-compose.yml    # Orchestration nginx / fastapi_app / postgres_db
└── requirements.txt      # Dépendances Python
```

---

## Choix techniques

- **REST** : l'URL désigne la ressource, la méthode HTTP l'action. Les schémas Pydantic filtrent la sortie (`UserResponse` n'expose jamais le mot de passe).
- **Sessions SQLAlchemy** : une session par requête via un générateur `get_db()` injecté avec `Depends`, ce qui permet aussi de la remplacer facilement dans les tests.
- **Suppression logique** : un utilisateur désactivé (`is_active = False`) ne peut plus se connecter et ses publications sont exclues de toutes les lectures par une jointure sur `users.is_active`.
- **Authentification stateless** : le JWT signé contient l'identifiant utilisateur et une date d'expiration ; aucune session n'est stockée côté serveur.
- **Sécurité réseau** : CORS restreint aux origines connues ; seul Nginx est exposé, l'API et la base restent sur le réseau interne Docker.
- **Reproductibilité** : configuration séparée du code (`.env`), dépendances listées dans `requirements.txt`, migrations versionnées avec Alembic (`alembic upgrade head`).

---

## Auteur

**Mohammed Merbouti** — Étudiant en Intelligence Artificielle, Université Mouloud Mammeri de Tizi Ouzou.
