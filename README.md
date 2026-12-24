# LITAN – Site Officiel du Laboratoire de Recherche (ESTIN)

Site web officiel et espace de travail du laboratoire **LITAN** (ESTIN), Béjaïa, Algérie.

## 🚀 Stack Technique

* **Frontend** : React 18, Vite, TypeScript, React Router 6, TanStack Query 5, Tailwind CSS, react-i18next (FR / EN).
* **Backend** : Python 3.12, Django 5, Django REST Framework, django-allauth (Google Workspace `@estin.dz`).
* **Base de données** : PostgreSQL 16.
* **Génération PDF** : WeasyPrint (`pydyf==0.10.0`).
* **Import DOI & BibTeX** : API publique Crossref & génération BibTeX côté serveur.
* **Infrastructure** : Docker Compose v2 (PostgreSQL, Django, Frontend servi par Nginx avec volume média partagé en lecture seule).

---

## 🛠️ Démarrage Rapide avec Docker Compose

### 1. Prérequis
* Docker Desktop installé et démarré (avec support `docker compose` v2).

### 2. Configuration de l'environnement
Copiez le fichier d'exemple si `.env` n'existe pas encore :
```bash
cp .env.example .env
```
*(Les valeurs par défaut conviennent pour le développement local. Ne jamais committer `.env`.)*

### 3. Lancer les conteneurs
```bash
docker compose up --build
```
Les services démarrent :
* `litan_db` (PostgreSQL 16) sur le port 5432
* `litan_backend` (Django 5) sur le port 8000
* `litan_frontend` (Nginx + React) sur le port 80

### 4. Initialiser la base de données et créer un super-administrateur
Dans un autre terminal :
```bash
# Appliquer les migrations
docker compose exec backend python manage.py migrate

# Créer un compte administrateur
docker compose exec backend python manage.py createsuperuser
```

### 5. (Optionnel, développement) Charger des données de démonstration
La commande `seed_demo_data` est idempotente (aucune migration) et refuse de s'exécuter si `DEBUG=False` (sauf `--force`). Elle crée des équipes, publications, équipements (avec photos de démonstration), actualités, offres (validée, en attente, expirée), liens utiles (publics et interne) et trois comptes de test :
```bash
docker compose exec backend python manage.py seed_demo_data
```
Comptes de test créés (mot de passe dev par défaut : `LitanDemo2026!`, personnalisable via `--password`) :
* **Membre approuvé** : `membre.demo@estin.dz`
* **Responsable d'équipe** : `responsable.demo@estin.dz`
* **Directeur / Administrateur** : `directeur.demo@estin.dz`

> **Connexion par mot de passe (`/accounts/login/`)** : désactivée par défaut (`DJANGO_ENABLE_PASSWORD_LOGIN=False`, indépendamment de `DEBUG`). En production, gardez `DJANGO_ENABLE_PASSWORD_LOGIN=False` pour obliger les membres à se connecter via Google (`@estin.dz`). Pour tester les comptes de démo localement, ajoutez `DJANGO_ENABLE_PASSWORD_LOGIN=True` dans votre fichier `.env` local puis redémarrez le conteneur `backend`. Les comptes `REJECTED` restent toujours refusés, et la connexion Google ainsi que l'administration Django (`/admin/`) continuent de fonctionner.

---

## 🧪 Tests et Build Frontend

```bash
# Tests backend (pytest)
docker compose exec -T backend pytest --reuse-db

# Build de vérification du frontend (TypeScript + Vite + image Nginx)
docker compose build frontend
```

---

## 🌐 Accès aux Services et Routes Principales

* **Site web principal (Vitrine + Espace Membres)** : [http://localhost](http://localhost)
  * Pages publiques : `/`, `/laboratoire`, `/equipes`, `/membres`, `/actualites`, `/publications`, `/equipements`, `/equipements/:id`, `/offres`, `/liens`, `/contact`
  * Espace membres : `/mon-profil`, `/en-attente`
  * Direction / Admin : `/direction/comptes` (validation et rejet des comptes en attente)
* **Interface d'administration Django** : [http://localhost/admin/](http://localhost/admin/) (ou direct [http://localhost:8000/admin/](http://localhost:8000/admin/))
* **API REST** : [http://localhost/api/](http://localhost/api/)

---

## 📁 Structure du Projet

```
.
├── backend/
│   ├── apps/
│   │   ├── accounts/       # Utilisateurs (@estin.dz), profils (Loi 18-07), CV PDF, seed_demo_data
│   │   ├── teams/          # Équipes de recherche et redirections d'URL
│   │   ├── publications/   # Publications, auteurs, BibTeX, import DOI Crossref
│   │   ├── works/          # Travaux des membres (projets, stages, encadrements)
│   │   ├── news/           # Actualités du laboratoire et des équipes
│   │   ├── equipment/      # Équipements, plateformes et photos validées
│   │   ├── offers/         # Offres de stages, PFE, thèses et post-docs (workflow de validation)
│   │   ├── useful_links/   # Liens utiles (publics ou réservés membres approuvés)
│   │   └── lab_settings/   # Paramètres globaux et présentation du labo
│   ├── config/             # Configuration Django (settings, urls, wsgi)
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # AppShell, Header réactif (FR/EN), Footer
│   │   ├── hooks/          # Hooks TanStack Query alignés sur l'API DRF
│   │   ├── locales/        # Traductions (fr/translation.json, en/translation.json)
│   │   ├── pages/          # Pages de l'application
│   │   └── services/       # Client API Axios avec CSRF, credentials et FormData
│   ├── Dockerfile
│   └── nginx.conf          # Reverse proxy Nginx + service direct /media/ (volume RO)
├── docs/
│   ├── PROJECT_BRIEF.md    # Règles de développement et périmètre
│   ├── PROGRESS.md         # Journal d'avancement des lots
│   └── cahier_des_charges.pdf # Source de vérité officielle
└── docker-compose.yml
```
