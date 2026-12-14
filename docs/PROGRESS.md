# Suivi d'Avancement du Projet LITAN

> Projet : Site officiel et espace de travail du laboratoire de recherche LITAN (ESTIN).
> Règle d'or : Seuls les éléments marqués **« essentiel »** (Phase 1) sont traités dans ce document.

---

## 📋 Checklist Phase 1 (Éléments Essentiels)

### 1. Authentification & Gestion des Comptes (Pilotage & Accès)
- [x] Connexion Google Workspace restreinte au domaine `@estin.dz` vérifié côté serveur.
- [x] Statut de compte `PENDING` par défaut à la première connexion (aucun accès membre).
- [x] Interface & API de validation des comptes pour le Directeur / Administrateur (`pending`, `approve`, `reject`).
- [x] Exclusion stricte des comptes `PENDING` et `REJECTED` des listes publiques et de l'annuaire.

### 2. Membres & Profils (Loi 18-07)
- [x] Annuaire public des membres approuvés (nom, prénom, photo, équipe, domaines).
- [x] Fiche détaillée par personne avec respect de la visibilité par champ (public, interne, privé conforme Loi 18-07).
- [x] Modification du profil par le membre connecté (gestion de sa visibilité par champ).
- [x] Saisie et affichage des travaux du membre (articles, projets, stages, encadrements).
- [x] Génération de CV en PDF automatique à partir du profil (WeasyPrint).

### 3. Équipes de Recherche
- [x] Page d'accueil et liste des équipes de recherche.
- [x] Page détaillée par équipe (description, axes de recherche, responsable, membres, publications).
- [x] Modification de la page de l'équipe réservée au responsable d'équipe et aux administrateurs.
- [x] Création / modification d'équipe réservée à l'administrateur et directeur avec gestion des redirections d'URL lors du renommage de slug.

### 4. Publications Scientifiques
- [ ] Consultation des publications du laboratoire avec filtres : équipe, auteur, année, type.
- [ ] Rattachement des publications aux auteurs membres et à leurs équipes respectives.
- [ ] Ajout manuel d'une publication par un membre.
- [ ] Import automatique des métadonnées de publication via DOI (API Crossref).
- [ ] Export des publications au format BibTeX.

### 5. Vitrine du Laboratoire, Actualités & Présentation
- [ ] Page d'accueil publique (présentation, dernières actualités, dernières publications).
- [ ] Page de présentation du laboratoire et formulaire / coordonnées de contact.
- [ ] Publication d'actualités par la direction et les responsables d'équipe.

### 6. Équipements & Plateformes
- [ ] Page vitrine des équipements scientifiques (robots, drones, serveurs de calcul, caractéristiques, photos).

### 7. Offres Académiques (Stages, PFE, Thèses)
- [ ] Publication d'offres (titre, encadrant, équipe, durée, date limite).
- [ ] Validation des offres par le responsable d'équipe ou le directeur avant publication.
- [ ] Filtrage automatique des offres expirées (date limite dépassée).
- [ ] Bouton de contact direct par e-mail avec l'encadrant.

### 8. Liens Utiles
- [ ] Page de liens utiles avec distinction visibilité publique / membres connectés.
- [ ] Administration des liens sans intervention technique.

---

## 🔄 Journal des Relais

### Tour 1 – Abla
- **Date** : 09/11/2026
- **Objectif du tour** : Démarrage du projet, validation des comptes en attente par la direction/admin, et annuaire/profils des membres respectant la Loi 18-07.
- **Fait** :
  - Audit initial du socle, vérification des 10 tests existants d'authentification (`test_auth.py`).
  - Initialisation du document `PROGRESS.md`.
  - Implémentation des sérialiseurs et vues de validation de comptes (`PendingAccountsView`, `ApproveAccountView`, `RejectAccountView`).
  - Implémentation de la politique de confidentialité Loi 18-07 sur `MemberProfileSerializer` (masquage serveur des champs internes aux visiteurs, masquage des champs privés aux autres membres, accès complet pour le propriétaire et la direction/admin).
  - Écriture de 14 tests de permissions et comportements dans `apps/accounts/tests/test_account_approval.py`.
  - Implémentation complète de l'API des travaux des membres (`apps/works` : projets, stages, encadrements) avec contrôle de visibilité par rôle (Loi 18-07) et permissions d'édition réservées au membre ou admin.
  - Écriture de 10 tests unitaires dans `apps/works/tests/test_works.py`.
  - Implémentation de la génération automatique de CV académique en PDF avec WeasyPrint (`apps/accounts/cv_generator.py`) et endpoint `GET /api/auth/profiles/<slug>/cv/`.
  - Écriture de 3 tests unitaires de génération de CV dans `apps/accounts/tests/test_cv_generation.py`.
  - Épinglage de `pydyf==0.11.0` dans `backend/requirements.txt` pour assurer la compatibilité WeasyPrint 62.3.
  - Implémentation complète de l'API des équipes de recherche (`apps/teams` : listing public, détail avec membres et décompte de publications, création/suppression réservée à la direction/admin, modification de description/axes par le chef d'équipe, renommage avec historique de redirection de slug et fusion d'équipes).
  - Écriture de 10 tests unitaires dans `apps/teams/tests/test_teams.py`.
  - Suite de tests exécutée : **47 passed, 0 failed**.
- **Où nous nous sommes arrêtés** : Les sections 1 (Comptes), 2 (Membres & CV PDF) et 3 (Équipes de recherche) sont entièrement implémentées et testées.
- **Prochaine étape** : Publications scientifiques (`apps/publications` : consultation avec filtres équipe/auteur/année/type, rattachement aux membres, ajout manuel, import DOI Crossref et export BibTeX).
- **Prochain relais** : Tour 2.
