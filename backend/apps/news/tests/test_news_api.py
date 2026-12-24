import io
import pytest
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, User
from apps.news.models import News
from apps.teams.models import Team


def _make_png(name="cover.png"):
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), color=(40, 120, 200)).save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/png")


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def setup_data(db):
    leader1 = User.objects.create(
        email="leader1@estin.dz",
        username="leader1@estin.dz",
        first_name="Nadia",
        last_name="Amrani",
        status=AccountStatus.APPROVED,
    )
    leader2 = User.objects.create(
        email="leader2@estin.dz",
        username="leader2@estin.dz",
        first_name="Karim",
        last_name="Saadi",
        status=AccountStatus.APPROVED,
    )
    member = User.objects.create(
        email="member@estin.dz",
        username="member@estin.dz",
        first_name="Sami",
        last_name="Haddad",
        status=AccountStatus.APPROVED,
    )
    pending = User.objects.create(
        email="pending@estin.dz",
        username="pending@estin.dz",
        status=AccountStatus.PENDING,
    )
    rejected = User.objects.create(
        email="rejected@estin.dz",
        username="rejected@estin.dz",
        status=AccountStatus.REJECTED,
    )
    director = User.objects.create(
        email="dir@estin.dz",
        username="dir@estin.dz",
        first_name="Dir",
        last_name="LITAN",
        status=AccountStatus.APPROVED,
        is_director=True,
    )
    team1 = Team.objects.create(name="IA", slug="ia", acronym="IA", leader=leader1)
    team2 = Team.objects.create(name="Sécurité", slug="sec", acronym="SEC", leader=leader2)

    return {
        "leader1": leader1,
        "leader2": leader2,
        "member": member,
        "pending": pending,
        "rejected": rejected,
        "director": director,
        "team1": team1,
        "team2": team2,
    }


@pytest.mark.django_db
class TestNewsAPI:
    def test_leader_can_crud_own_team_news_with_auto_slug_and_date(self, api_client, setup_data):
        api_client.force_login(setup_data["leader1"])
        list_url = reverse("news-list")

        res = api_client.post(
            list_url,
            {
                "title": "Nouveau séminaire IA",
                "summary": "Résumé court",
                "content": "Contenu complet",
                "team": setup_data["team1"].id,
                "is_published": False,
            },
            format="json",
        )
        assert res.status_code == 201
        news_id = res.data["id"]
        original_slug = res.data["slug"]
        assert original_slug == "nouveau-seminaire-ia"
        assert res.data["author"] == setup_data["leader1"].id
        assert res.data["author_name"] == "Nadia Amrani"
        assert "email" not in res.data
        assert res.data["published_at"] is not None

        # Duplicate title auto-generates a unique slug
        res_dup = api_client.post(
            list_url,
            {
                "title": "Nouveau séminaire IA",
                "content": "Deuxième édition",
                "team": setup_data["team1"].id,
                "is_published": True,
            },
            format="json",
        )
        assert res_dup.status_code == 201
        assert res_dup.data["slug"] != original_slug
        assert res_dup.data["slug"].startswith("nouveau-seminaire-ia-")

        # Editing the title MUST NOT change the existing slug
        detail_url = reverse("news-detail", args=[news_id])
        old_published_at = res.data["published_at"]
        res_edit = api_client.patch(
            detail_url,
            {"title": "Titre complètement modifié", "is_published": True},
            format="json",
        )
        assert res_edit.status_code == 200
        assert res_edit.data["slug"] == original_slug
        assert res_edit.data["is_published"] is True
        assert res_edit.data["published_at"] >= old_published_at

        # Delete own team news
        assert api_client.delete(detail_url).status_code == 204

    def test_leader_cannot_manage_lab_wide_or_other_team_or_tamper_team_author(self, api_client, setup_data):
        other_news = News.objects.create(
            title="News Team 2",
            slug="news-team-2",
            content="Body",
            author=setup_data["leader2"],
            team=setup_data["team2"],
            is_published=True,
        )
        lab_news = News.objects.create(
            title="Lab News",
            slug="lab-news",
            content="Body",
            author=setup_data["director"],
            team=None,
            is_published=True,
        )
        own_news = News.objects.create(
            title="Own News",
            slug="own-news",
            content="Body",
            author=setup_data["leader1"],
            team=setup_data["team1"],
            is_published=True,
        )

        api_client.force_login(setup_data["leader1"])
        list_url = reverse("news-list")

        # Cannot create lab-wide news (team omitted or null)
        assert api_client.post(list_url, {"title": "Lab", "content": "X"}, format="json").status_code == 403
        assert api_client.post(list_url, {"title": "Lab", "content": "X", "team": None}, format="json").status_code == 403
        # Cannot create for another team
        assert api_client.post(
            list_url,
            {"title": "Other", "content": "X", "team": setup_data["team2"].id},
            format="json",
        ).status_code == 403
        # Cannot spoof author on create
        assert api_client.post(
            list_url,
            {
                "title": "Spoof",
                "content": "X",
                "team": setup_data["team1"].id,
                "author": setup_data["director"].id,
            },
            format="json",
        ).status_code == 403

        # Cannot edit/delete other team's or lab-wide news
        assert api_client.patch(reverse("news-detail", args=[other_news.id]), {"title": "Hack"}, format="json").status_code == 403
        assert api_client.delete(reverse("news-detail", args=[other_news.id])).status_code == 403
        assert api_client.patch(reverse("news-detail", args=[lab_news.id]), {"title": "Hack"}, format="json").status_code == 403
        assert api_client.delete(reverse("news-detail", args=[lab_news.id])).status_code == 403

        # Cannot move own news to another team, to lab-wide, or change author
        own_url = reverse("news-detail", args=[own_news.id])
        assert api_client.patch(own_url, {"team": setup_data["team2"].id}, format="json").status_code == 403
        assert api_client.patch(own_url, {"team": None}, format="json").status_code == 403
        assert api_client.patch(own_url, {"author": setup_data["director"].id}, format="json").status_code == 403

        own_news.refresh_from_db()
        assert own_news.team_id == setup_data["team1"].id
        assert own_news.author_id == setup_data["leader1"].id

    def test_unauthorized_users_cannot_create_edit_or_delete(self, api_client, setup_data):
        item = News.objects.create(
            title="Public News",
            slug="public-news",
            content="Body",
            author=setup_data["leader1"],
            team=setup_data["team1"],
            is_published=True,
        )
        list_url = reverse("news-list")
        detail_url = reverse("news-detail", args=[item.id])
        payload = {"title": "Nope", "content": "Nope", "team": setup_data["team1"].id}

        # Visitor
        api_client.logout()
        assert api_client.post(list_url, payload, format="json").status_code in (401, 403)
        assert api_client.patch(detail_url, {"title": "Hack"}, format="json").status_code in (401, 403)
        assert api_client.delete(detail_url).status_code in (401, 403)

        # Pending, rejected, ordinary member, other team leader
        for role in ("pending", "rejected", "member", "leader2"):
            api_client.force_login(setup_data[role])
            assert api_client.post(list_url, payload, format="json").status_code == 403
            assert api_client.patch(detail_url, {"title": "Hack"}, format="json").status_code == 403
            assert api_client.delete(detail_url).status_code == 403

    def test_director_can_manage_all_news_including_lab_wide(self, api_client, setup_data):
        api_client.force_login(setup_data["director"])
        list_url = reverse("news-list")

        res = api_client.post(
            list_url,
            {"title": "Annonce direction", "content": "Info globale", "team": None, "is_published": True},
            format="json",
        )
        assert res.status_code == 201
        assert res.data["team"] is None
        assert res.data["author"] == setup_data["director"].id

        detail_url = reverse("news-detail", args=[res.data["id"]])
        assert api_client.patch(detail_url, {"title": "Annonce MAJ"}, format="json").status_code == 200
        assert api_client.delete(detail_url).status_code == 204

    def test_draft_visibility_and_published_only_filter(self, api_client, setup_data):
        pub = News.objects.create(
            title="Published",
            slug="published",
            content="Body",
            author=setup_data["leader1"],
            team=setup_data["team1"],
            is_published=True,
        )
        draft_t1 = News.objects.create(
            title="Draft T1",
            slug="draft-t1",
            content="Body",
            author=setup_data["leader1"],
            team=setup_data["team1"],
            is_published=False,
        )
        draft_lab = News.objects.create(
            title="Draft Lab",
            slug="draft-lab",
            content="Body",
            author=setup_data["director"],
            team=None,
            is_published=False,
        )
        list_url = reverse("news-list")

        # Visitor, pending, rejected, ordinary member, and leader2 see ONLY published
        api_client.logout()
        res = api_client.get(list_url)
        assert {n["id"] for n in res.data["results"]} == {pub.id}
        assert api_client.get(reverse("news-detail", args=[draft_t1.id])).status_code == 404
        assert api_client.get(reverse("news-detail", args=[draft_lab.id])).status_code == 404

        for role in ("pending", "rejected", "member", "leader2"):
            api_client.force_login(setup_data[role])
            res = api_client.get(list_url)
            assert {n["id"] for n in res.data["results"]} == {pub.id}
            assert api_client.get(reverse("news-detail", args=[draft_t1.id])).status_code == 404

        # leader1 sees published + own team's draft (NOT lab draft)
        api_client.force_login(setup_data["leader1"])
        res_l1 = api_client.get(list_url)
        assert {n["id"] for n in res_l1.data["results"]} == {pub.id, draft_t1.id}
        assert api_client.get(reverse("news-detail", args=[draft_lab.id])).status_code == 404

        # director sees ALL news
        api_client.force_login(setup_data["director"])
        res_dir = api_client.get(list_url)
        assert {n["id"] for n in res_dir.data["results"]} == {pub.id, draft_t1.id, draft_lab.id}

        # ?published=1 hides drafts even for director (used by HomePage)
        res_home = api_client.get(list_url, {"published": "1"})
        assert {n["id"] for n in res_home.data["results"]} == {pub.id}

    def test_image_upload_validation_and_unapproved_author_hidden(self, api_client, setup_data):
        api_client.force_login(setup_data["director"])
        list_url = reverse("news-list")

        # Valid PNG accepted
        res_ok = api_client.post(
            list_url,
            {
                "title": "With valid image",
                "content": "Body",
                "is_published": True,
                "image": _make_png(),
            },
            format="multipart",
        )
        assert res_ok.status_code == 201
        assert res_ok.data["image"] is not None

        # Fake image / bad extension rejected with 400
        bad_file = SimpleUploadedFile("evil.txt", b"not an image", content_type="text/plain")
        res_bad = api_client.post(
            list_url,
            {
                "title": "With bad file",
                "content": "Body",
                "is_published": True,
                "image": bad_file,
            },
            format="multipart",
        )
        assert res_bad.status_code == 400
        assert "image" in res_bad.data

        # Unapproved author name hidden
        unapproved_news = News.objects.create(
            title="Legacy News",
            slug="legacy-news",
            content="Body",
            author=setup_data["pending"],
            is_published=True,
        )
        api_client.logout()
        res_pub = api_client.get(reverse("news-detail", args=[unapproved_news.id]))
        assert res_pub.status_code == 200
        assert res_pub.data["author_name"] is None
