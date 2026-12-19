# LITAN Web Platform – État d'avancement & Suivi de Projet (Progress.md)

*Date de dernière mise à jour : 7 novembre 2026*  
*Projet : Site web officiel et espace de travail du Laboratoire LITAN (ESTIN)*  
*Équipe : 7 étudiants | Échéance : Février 2027*

---

## 📌 Résumé exécutif

Le projet est structuré selon les phases définies dans [`docs/PROJECT_BRIEF.md`](file:///c:/Users/Zinou_Tech/Documents/Projet%20LITAN/docs/PROJECT_BRIEF.md).  
Nous sommes actuellement dans la **PHASE 1 (Fonctionnalités essentielles uniquement)**.

* **Milestone 1A (Fondations)** : ✅ **100% Terminé**
* **Milestone 1B – Partie 1 (Authentification Google @estin.dz & Accès)** : ✅ **100% Terminé et testé**
* **Milestone 1B – Partie 2 (Interface d'approbation & Gestion des équipes)** : ⏳ **Point d'arrêt actuel / Prochaine étape**

---

## 🏗️ 1. Ce qui a été réalisé

### Milestone 1A : Fondations & Architecture
1. **Monorepo & Infrastructure Docker** :
   * `/backend` : Django 5 + Django REST Framework sous **Python 3.12** (`python:3.12-slim`), avec WeasyPrint et dépendances système Cairo/Pango.
   * `/frontend` : React 18 + Vite + TypeScript + Tailwind CSS + TanStack Query 5 + React Router 6.
   * `docker-compose.yml` : orchestration multi-conteneurs (`db` PostgreSQL 16, `backend`, `frontend` servi par Nginx).
   * Reverse-proxy Nginx configuré sur le port 80 pour unifier le domaine (same-origin, cookies de session et CSRF sans friction cross-origin).
   * `.env.example`, `.env` et `.gitignore` configurés pour garantir qu'aucun secret n'est exposé.
   * `README.md` documentant les commandes de lancement et d'initialisation.

2. **Modèles de données & Schéma (PostgreSQL 16)** :
   * Les 9 applications backend sont configurées avec leurs modèles, admin, urls et vues :
     * `accounts` : `User` (email unique, statut `PENDING`/`APPROVED`/`REJECTED`, drapeaux indépendants `is_director` et `is_site_admin`, audit `approved_by`/`approved_at`), `MemberProfile` avec conformité **Loi 18-07** (visibilité par champ `public`/`internal`/`private`) et identifiant public unique non devinable (`slug`).
     * `teams` : `Team` (acronyme, description, axes de recherche JSON, responsable `leader`), méthode transactionnelle `merge_into` (réassignation des membres, offres, actualités, snapshot M2M des publications), et modèle `TeamSlugRedirect` pour préserver les URLs historiques.
     * `publications` : `Publication` (type, métadonnées, DOI unique et nullable, snapshot `teams` ManyToMany), `PublicationAuthor` (liste ordonnée, liaison optionnelle vers un membre du labo), génération BibTeX à la volée.
     * `works` : `MemberWork` (projets, stages, encadrements – articles gérés directement via les publications pour éviter les doublons).
     * `news` : `News` (actualités direction ou équipe).
     * `equipment` : `Equipment` (spécifications techniques JSON, champ `booking_url` prêt pour la Phase 2), `EquipmentPhoto`.
     * `offers` : `Offer` (statut avec `PENDING_REVIEW`, validation par chef d'équipe ou directeur, suppression protégée `PROTECT` sur l'équipe, expiration automatique par filtre `deadline >= date du jour`).
     * `useful_links` : `UsefulLink` (filtrage public vs membres connectés).
     * `lab_settings` : `LabSettings` (singleton pour présentation et coordonnées du labo).
   * Toutes les migrations initiales ont été créées et appliquées avec succès dans la base de données (`OK` sur 37 migrations).

3. **Coquille applicative (Frontend App Shell)** :
   * En-tête responsive sticky avec logo, navigation complète, drawer mobile hamburger.
   * Pied de page avec liens rapides, mentions légales et adresse ESTIN.
   * Configuration `react-i18next` avec fichier complet [`frontend/src/locales/fr/translation.json`](file:///c:/Users/Zinou_Tech/Documents/Projet%20LITAN/frontend/src/locales/fr/translation.json) (aucun texte en dur).
   * Pages d'attente créées pour toutes les routes de l'application.

---

### Milestone 1B – Partie 1 : Authentification Google & Statut PENDING
1. **Sécurité Google OAuth (`django-allauth`)** :
   * Inscription classique par mot de passe désactivée (`LitanAccountAdapter.is_open_for_signup = False`).
   * Seule la connexion Google OAuth Workspace est autorisée.
   * **Contrôle strict côté serveur** : vérification insensible à la casse du domaine `@estin.dz` directement depuis le token validé (indépendamment du paramètre client `hd`).
   * Vérification obligatoire du flag `email_verified`.
2. **Cycle de vie des comptes** :
   * Premier login Google = création automatique du compte avec statut **`PENDING`** et création automatique du `MemberProfile` lié.
   * Utilisateurs **`APPROVED`** = connexion normale autorisée.
   * Utilisateurs **`REJECTED`** = accès immédiatement refusé avec code HTTP 403 et message explicatif.
3. **Endpoint d'état `/api/auth/me/`** :
   * Retourne l'état d'authentification, les informations d'identité, les statuts et les rôles (`is_director`, `is_site_admin`, `is_team_leader` calculé dynamiquement).
   * Les visiteurs non connectés reçoivent `{ "is_authenticated": false }` avec un statut HTTP 200 propre (pas d'erreur console).
   * Endpoint de déconnexion `/api/auth/logout/`.
4. **Permissions DRF (`IsApprovedMember`)** :
   * Les comptes `PENDING` ou `REJECTED` sont strictement bloqués des endpoints réservés aux membres (HTTP 403).
5. **Intégration Frontend** :
   * Hook `useAuth` utilisant TanStack Query pour suivre l'état de l'utilisateur.
   * Bouton "Se connecter avec Google (@estin.dz)" dans le Header.
   * Affichage du nom/email et bouton de déconnexion une fois connecté.
   * Badge "⏳ En attente" redirigeant vers `/en-attente` pour les comptes pending.
   * Page [`PendingApprovalPage`](file:///c:/Users/Zinou_Tech/Documents/Projet%20LITAN/frontend/src/pages/PendingApprovalPage.tsx) avec explication et possibilité de se déconnecter.
6. **Tests unitaires validés (10/10 PASS)** :
   * Fichier de tests : [`backend/apps/accounts/tests/test_auth.py`](file:///c:/Users/Zinou_Tech/Documents/Projet%20LITAN/backend/apps/accounts/tests/test_auth.py).
   * Rejet des domaines hors `@estin.dz`.
   * Rejet des emails non vérifiés.
   * Validation de l'insensibilité à la casse.
   * Création au statut `PENDING` au premier login.
   * Refus de connexion pour les comptes `REJECTED`.
   * Connexion normale des comptes `APPROVED`.
   * Réponses du endpoint `/api/auth/me/` (visiteur vs connecté avec rôles).
   * Blocage des utilisateurs pending sur les endpoints membres.

> *Note sur l'historique Git :* Le commit `1417651` a été nommé `"WIP: milestone 1B part 1, tests failing"`, mais les 10 tests ont ensuite été corrigés (gestion des sessions de test et propriétés `SocialLogin`) et passent tous avec succès (`10 passed in 3.68s`).

---

## 📍 2. Point d'arrêt actuel (Where work is left off)

Le code est propre, fonctionnel et validé. Le travail s'est arrêté juste avant :
1. **La configuration des identifiants réels Google OAuth** (si test en conditions réelles avec un compte ESTIN).
2. **Le démarrage du Milestone 1B – Partie 2** :
   * **Interface d'administration pour la validation des comptes** :
     * Endpoint API pour lister les comptes en attente (`GET /api/auth/pending/`).
     * Endpoints pour approuver ou rejeter un compte (`POST /api/auth/approve/<id>/` et `POST /api/auth/reject/<id>/`) avec enregistrement de `approved_by` et `approved_at`.
     * Écran d'administration réservé au directeur et aux administrateurs pour valider/rejeter les comptes en un clic.
   * **Gestion et permissions des équipes** :
     * Endpoints CRUD pour les équipes (`TeamViewSet`).
     * Permissions strictes : seuls les administrateurs du site et le directeur peuvent créer, renommer, fusionner ou supprimer une équipe.
     * Tests unitaires automatisés pour ces règles de gestion.

---

## 🚀 3. Prochaines étapes immédiates

Dès la reprise, les tâches à enchaîner sont :

1. **Compléter Milestone 1B (Partie 2)** :
   * Implémenter les vues et sérialiseurs d'approbation des comptes dans `apps/accounts/views.py`.
   * Implémenter le composant UI de modération des comptes pour le directeur/admin.
   * Définir les permissions DRF sur `apps/teams/views.py` pour la gestion exclusive des équipes par l'admin/directeur.
   * Rédiger les tests pour la validation des comptes et la gestion des équipes.
2. **Passer au Milestone 1C (Équipes, membres et profils)** :
   * Page publique de présentation des équipes.
   * Édition de la page d'équipe réservée au responsable d'équipe (`Team.leader`).
   * Annuaire public des membres et pages profil individuelles.
   * Formulaire d'édition de profil avec sélection de la visibilité par champ (Loi 18-07).
   * Gestion des travaux (projets, stages, encadrements).
   * Génération de CV au format PDF via WeasyPrint.
