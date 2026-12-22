"""
Idempotent management command creating demo data and 3 test accounts
for local development and demonstrations (NOT a migration).

Usage:
    docker compose exec backend python manage.py seed_demo_data
"""

from datetime import timedelta
from io import BytesIO

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from PIL import Image, ImageDraw

from apps.accounts.models import (
    AccountStatus,
    MemberProfile,
    MemberType,
    User,
    VisibilityLevel,
)
from apps.equipment.models import Equipment, EquipmentPhoto
from apps.lab_settings.models import LabSettings
from apps.news.models import News
from apps.offers.models import Offer, OfferStatus, OfferType
from apps.publications.models import Publication, PublicationAuthor, PublicationType
from apps.teams.models import Team, TeamMembership
from apps.useful_links.models import UsefulLink

DEFAULT_DEV_PASSWORD = "LitanDemo2026!"


def _make_placeholder_png(label: str, bg=(30, 64, 175)) -> bytes:
    img = Image.new("RGB", (800, 500), color=bg)
    draw = ImageDraw.Draw(img)
    draw.rectangle((60, 60, 740, 440), outline=(255, 255, 255), width=4)
    draw.text((100, 235), label, fill=(255, 255, 255))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class Command(BaseCommand):
    help = "Create idempotent demo data and 3 test accounts (dev only)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            type=str,
            default=DEFAULT_DEV_PASSWORD,
            help="Password assigned to newly created demo accounts.",
        )
        parser.add_argument(
            "--force",
            action="store_true",
            help="Allow running even when DEBUG=False (not recommended in production).",
        )

    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError(
                "Refus d'exécuter seed_demo_data avec DEBUG=False. "
                "Utilisez --force uniquement si vous êtes certain de ce que vous faites."
            )

        password = options["password"]
        today = timezone.localdate()

        with transaction.atomic():
            # 1. Lab settings (never guesses full acronym expansion)
            lab = LabSettings.get()
            if not lab.presentation:
                lab.name = "Laboratoire LITAN"
                lab.presentation = (
                    "Le laboratoire LITAN (ESTIN, Béjaïa) mène des recherches "
                    "en informatique et technologies numériques. "
                    "Ce texte de démonstration est modifiable depuis l'administration Django."
                )
                lab.contact_email = "litan@estin.dz"
                lab.contact_phone = "+213 (0) 34 00 00 00"
                lab.address = "ESTIN, Route Nationale n°75, Amizour, Béjaïa 06000, Algérie"
                lab.save()

            # 2. Three test accounts: approved member, team leader, director
            director = self._ensure_user(
                email="directeur.demo@estin.dz",
                username="directeur_demo",
                first_name="Amina",
                last_name="Benali",
                password=password,
                status=AccountStatus.APPROVED,
                member_type=MemberType.PERMANENT,
                is_director=True,
                is_site_admin=True,
                bio="Directrice du laboratoire (compte de démonstration).",
                research_domains="Systèmes distribués, Sécurité",
                office="Bureau D-01",
            )
            leader = self._ensure_user(
                email="responsable.demo@estin.dz",
                username="responsable_demo",
                first_name="Karim",
                last_name="Mansouri",
                password=password,
                status=AccountStatus.APPROVED,
                member_type=MemberType.PERMANENT,
                bio="Responsable de l'équipe IA & Science des données (compte de démonstration).",
                research_domains="Apprentissage automatique, NLP",
                office="Bureau B-14",
                approved_by=director,
            )
            member = self._ensure_user(
                email="membre.demo@estin.dz",
                username="membre_demo",
                first_name="Yacine",
                last_name="Khelifi",
                password=password,
                status=AccountStatus.APPROVED,
                member_type=MemberType.PERMANENT,
                bio="Enseignant-chercheur permanent (compte de démonstration).",
                research_domains="Vision par ordinateur, Robotique",
                office="Bureau B-18",
                approved_by=director,
            )

            # 3. Teams & memberships
            team_ia, _ = Team.objects.get_or_create(
                slug="ia-science-donnees",
                defaults={
                    "name": "IA & Science des données",
                    "acronym": "IADS",
                    "description": (
                        "Travaux sur l'apprentissage automatique, le traitement automatique "
                        "du langage et la vision par ordinateur."
                    ),
                    "research_axes": [
                        "Apprentissage profond et explicabilité",
                        "Traitement automatique du langage naturel",
                        "Vision par ordinateur",
                    ],
                    "leader": leader,
                },
            )
            team_sys, _ = Team.objects.get_or_create(
                slug="systemes-reseaux-securite",
                defaults={
                    "name": "Systèmes, Réseaux & Sécurité",
                    "acronym": "SYSNET",
                    "description": (
                        "Recherches en systèmes distribués, IoT et cybersécurité "
                        "pour les infrastructures critiques."
                    ),
                    "research_axes": [
                        "Systèmes distribués et cloud",
                        "Cybersécurité et confidentialité",
                        "Réseaux IoT",
                    ],
                    "leader": director,
                },
            )

            TeamMembership.objects.get_or_create(
                team=team_ia, user=leader, defaults={"role_in_team": "Responsable d'équipe"}
            )
            TeamMembership.objects.get_or_create(
                team=team_ia, user=member, defaults={"role_in_team": "Chercheur"}
            )
            TeamMembership.objects.get_or_create(
                team=team_sys, user=director, defaults={"role_in_team": "Responsable d'équipe"}
            )

            # 4. Publications
            pub1, created = Publication.objects.get_or_create(
                doi="10.0000/litan.demo.2025.001",
                defaults={
                    "title": "Explicabilité des modèles de vision pour l'agriculture de précision",
                    "publication_type": PublicationType.JOURNAL,
                    "year": 2025,
                    "venue": "Journal of Applied Informatics (Demo)",
                    "volume": "12",
                    "issue": "3",
                    "pages": "45-62",
                    "abstract": "Publication de démonstration générée par seed_demo_data.",
                    "created_by": member,
                },
            )
            if created:
                PublicationAuthor.objects.create(
                    publication=pub1, member=member, author_name="Yacine Khelifi", order=1
                )
                PublicationAuthor.objects.create(
                    publication=pub1, member=leader, author_name="Karim Mansouri", order=2
                )
                pub1.teams.set([team_ia])

            pub2, created = Publication.objects.get_or_create(
                doi="10.0000/litan.demo.2024.002",
                defaults={
                    "title": "Architecture zéro-confiance pour les capteurs IoT distribués",
                    "publication_type": PublicationType.CONFERENCE,
                    "year": 2024,
                    "venue": "Conférence Internationale Systèmes & Sécurité (Demo)",
                    "pages": "110-118",
                    "abstract": "Publication de démonstration générée par seed_demo_data.",
                    "created_by": director,
                },
            )
            if created:
                PublicationAuthor.objects.create(
                    publication=pub2, member=director, author_name="Amina Benali", order=1
                )
                PublicationAuthor.objects.create(
                    publication=pub2, member=None, author_name="Claire Martin (Externe)", order=2
                )
                pub2.teams.set([team_sys])

            # 5. Equipment with placeholder image
            eq_gpu, _ = Equipment.objects.get_or_create(
                slug="station-calcul-gpu-demo",
                defaults={
                    "name": "Station de calcul GPU (Démo)",
                    "category": "Stations de calcul",
                    "description": "Serveur dédié à l'entraînement de modèles d'IA et aux simulations.",
                    "specifications": {"GPU": "2x RTX 4090", "RAM": "128 Go DDR5", "Stockage": "4 To NVMe"},
                    "location": "Salle B-05",
                    "is_operational": True,
                },
            )
            if not eq_gpu.photos.exists():
                png = _make_placeholder_png("STATION GPU - DEMO LITAN", bg=(30, 64, 175))
                EquipmentPhoto.objects.create(
                    equipment=eq_gpu,
                    image=ContentFile(png, name="demo_station_gpu.png"),
                    caption="Illustration de démonstration — Station GPU",
                    is_primary=True,
                    order=1,
                )

            eq_robot, _ = Equipment.objects.get_or_create(
                slug="plateforme-robotique-demo",
                defaults={
                    "name": "Plateforme robotique mobile (Démo)",
                    "category": "Robotique & Drones",
                    "description": "Robot mobile équipé de capteurs LiDAR et caméra de profondeur.",
                    "specifications": {"Capteur": "LiDAR 2D", "Batterie": "4 heures", "ROS": "ROS 2"},
                    "location": "Hall Robotique",
                    "is_operational": True,
                },
            )
            if not eq_robot.photos.exists():
                png = _make_placeholder_png("ROBOT MOBILE - DEMO LITAN", bg=(15, 118, 110))
                EquipmentPhoto.objects.create(
                    equipment=eq_robot,
                    image=ContentFile(png, name="demo_robot_mobile.png"),
                    caption="Illustration de démonstration — Robot mobile",
                    is_primary=True,
                    order=1,
                )

            # 6. News
            News.objects.get_or_create(
                slug="bienvenue-demo-litan",
                defaults={
                    "title": "Lancement du portail web du laboratoire (Démo)",
                    "summary": "Présentation du nouveau site vitrine et espace membres.",
                    "content": (
                        "Cet article de démonstration illustre la publication d'actualités "
                        "par la direction du laboratoire."
                    ),
                    "author": director,
                    "team": None,
                    "is_published": True,
                    "published_at": timezone.now() - timedelta(days=5),
                },
            )
            News.objects.get_or_create(
                slug="seminaire-ia-demo",
                defaults={
                    "title": "Séminaire interne : IA explicable (Démo)",
                    "summary": "Session de travail ouverte aux membres de l'équipe IADS.",
                    "content": (
                        "Présentation des travaux en cours autour de l'interprétabilité "
                        "des modèles de vision par ordinateur."
                    ),
                    "author": leader,
                    "team": team_ia,
                    "is_published": True,
                    "published_at": timezone.now() - timedelta(days=2),
                },
            )

            # 7. Offers (validated future, pending review, and expired)
            Offer.objects.get_or_create(
                title="PFE : Détection d'anomalies sur séries temporelles (Démo)",
                defaults={
                    "offer_type": OfferType.PFE,
                    "description": "Conception et évaluation d'un pipeline de détection d'anomalies.",
                    "requirements": "Python, PyTorch, bases en apprentissage automatique.",
                    "supervisor": member,
                    "team": team_ia,
                    "duration": "6 mois",
                    "deadline": today + timedelta(days=60),
                    "contact_email": member.email,
                    "status": OfferStatus.VALIDATED,
                    "validated_by": leader,
                    "validated_at": timezone.now(),
                },
            )
            Offer.objects.get_or_create(
                title="Stage : Audit sécurité réseau IoT (Démo - En attente)",
                defaults={
                    "offer_type": OfferType.STAGE,
                    "description": "Offre en attente de validation par la direction.",
                    "requirements": "Réseaux TCP/IP, Linux.",
                    "supervisor": member,
                    "team": team_sys,
                    "duration": "3 mois",
                    "deadline": today + timedelta(days=45),
                    "contact_email": member.email,
                    "status": OfferStatus.PENDING_REVIEW,
                },
            )
            Offer.objects.get_or_create(
                title="Thèse archivée : Systèmes multi-agents (Démo - Expirée)",
                defaults={
                    "offer_type": OfferType.THESE,
                    "description": "Offre expirée utilisée pour vérifier le masquage automatique.",
                    "supervisor": leader,
                    "team": team_ia,
                    "duration": "3 ans",
                    "deadline": today - timedelta(days=10),
                    "contact_email": leader.email,
                    "status": OfferStatus.VALIDATED,
                    "validated_by": director,
                    "validated_at": timezone.now() - timedelta(days=40),
                },
            )

            # 8. Useful links (2 public, 1 internal)
            UsefulLink.objects.get_or_create(
                url="https://ieeexplore.ieee.org/",
                defaults={
                    "title": "IEEE Xplore",
                    "category": "Bibliothèques en ligne",
                    "description": "Articles scientifiques en informatique et ingénierie.",
                    "is_internal": False,
                    "order": 1,
                },
            )
            UsefulLink.objects.get_or_create(
                url="https://scholar.google.com/",
                defaults={
                    "title": "Google Scholar",
                    "category": "Plateformes de publication",
                    "description": "Recherche de publications et suivi de citations.",
                    "is_internal": False,
                    "order": 2,
                },
            )
            UsefulLink.objects.get_or_create(
                url="https://estin.dz/",
                defaults={
                    "title": "Ressources internes ESTIN (Démo membres)",
                    "category": "Interne",
                    "description": "Lien visible uniquement par les membres connectés et approuvés.",
                    "is_internal": True,
                    "order": 10,
                },
            )

        self.stdout.write(self.style.SUCCESS("Données de démonstration prêtes (idempotent)."))
        self.stdout.write("Comptes de test (mot de passe dev uniquement) :")
        self.stdout.write(f"  - Membre approuvé   : membre.demo@estin.dz      / {password}")
        self.stdout.write(f"  - Responsable équipe: responsable.demo@estin.dz / {password}")
        self.stdout.write(f"  - Directeur / Admin : directeur.demo@estin.dz   / {password}")

    def _ensure_user(
        self,
        *,
        email: str,
        username: str,
        first_name: str,
        last_name: str,
        password: str,
        status: str,
        member_type: str,
        bio: str,
        research_domains: str,
        office: str,
        is_director: bool = False,
        is_site_admin: bool = False,
        approved_by=None,
    ) -> User:
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "username": username,
                "first_name": first_name,
                "last_name": last_name,
                "status": status,
                "member_type": member_type,
                "is_director": is_director,
                "is_site_admin": is_site_admin,
                "approved_by": approved_by,
                "approved_at": timezone.now() if status == AccountStatus.APPROVED else None,
            },
        )
        if created:
            user.set_password(password)
            user.save(update_fields=["password"])

        profile, _ = MemberProfile.objects.get_or_create(user=user)
        if not profile.bio:
            profile.bio = bio
            profile.bio_visibility = VisibilityLevel.PUBLIC
            profile.research_domains = research_domains
            profile.research_domains_visibility = VisibilityLevel.PUBLIC
            profile.contact_email = email
            profile.email_visibility = VisibilityLevel.INTERNAL
            profile.office_location = office
            profile.office_location_visibility = VisibilityLevel.INTERNAL
            profile.phone = "+213 00 00 00 00"
            profile.phone_visibility = VisibilityLevel.PRIVATE
            profile.save()

        return user
