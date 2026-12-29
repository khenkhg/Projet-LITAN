import importlib
import pytest
from django.test import Client, override_settings
from django.urls import reverse

from apps.accounts.models import AccountStatus, MemberType, User


PASSWORD = "TestPassword123!"


def _make_users():
    approved = User.objects.create_user(
        username="pw_approved",
        email="approved.pw@estin.dz",
        first_name="Ali",
        last_name="Ben",
        status=AccountStatus.APPROVED,
        member_type=MemberType.PERMANENT,
        password=PASSWORD,
    )
    rejected = User.objects.create_user(
        username="pw_rejected",
        email="rejected.pw@estin.dz",
        first_name="Rej",
        last_name="User",
        status=AccountStatus.REJECTED,
        password=PASSWORD,
    )
    staff = User.objects.create_user(
        username="pw_staff",
        email="staff.pw@estin.dz",
        first_name="Tech",
        last_name="Admin",
        status=AccountStatus.APPROVED,
        is_staff=True,
        is_superuser=True,
        password=PASSWORD,
    )
    return approved, rejected, staff


def test_enable_password_login_defaults_false_independent_of_debug(monkeypatch):
    import config.settings as cfg

    monkeypatch.setenv("DJANGO_DEBUG", "True")
    monkeypatch.delenv("DJANGO_ENABLE_PASSWORD_LOGIN", raising=False)
    reloaded = importlib.reload(cfg)
    assert reloaded.DEBUG is True
    assert reloaded.ENABLE_PASSWORD_LOGIN is False

    # Restore module state cleanly
    monkeypatch.setenv("DJANGO_ENABLE_PASSWORD_LOGIN", "True")
    reloaded = importlib.reload(cfg)
    assert reloaded.ENABLE_PASSWORD_LOGIN is True

    monkeypatch.delenv("DJANGO_ENABLE_PASSWORD_LOGIN", raising=False)
    importlib.reload(cfg)


@pytest.mark.django_db
class TestPasswordLoginGate:
    @override_settings(ENABLE_PASSWORD_LOGIN=False)
    def test_password_routes_blocked_when_disabled(self):
        approved, _, _ = _make_users()
        client = Client()

        # Login blocked on GET and POST; no session created
        assert client.get(reverse("account_login")).status_code == 403
        res_post = client.post(
            reverse("account_login"),
            {"login": approved.email, "password": PASSWORD},
        )
        assert res_post.status_code == 403
        assert client.get(reverse("auth-me")).json()["is_authenticated"] is False

        # Password reset / change / set / reauthenticate all blocked
        blocked_urls = [
            reverse("account_change_password"),
            reverse("account_set_password"),
            reverse("account_reset_password"),
            reverse("account_reset_password_done"),
            reverse("account_reset_password_from_key", args=["1", "dummy-key"]),
            reverse("account_reset_password_from_key_done"),
            reverse("account_reauthenticate"),
        ]
        for url in blocked_urls:
            assert client.get(url).status_code == 403, f"Expected 403 for GET {url}"
            assert client.post(url).status_code == 403, f"Expected 403 for POST {url}"

    @override_settings(ENABLE_PASSWORD_LOGIN=False)
    def test_google_login_and_django_admin_keep_working_when_disabled(self):
        _, _, staff = _make_users()
        client = Client()

        # Google OAuth login endpoint is NOT blocked by password guard
        res_google = client.get("/accounts/google/login/")
        assert res_google.status_code != 403

        # Django admin login keeps working for staff/superuser
        assert client.get("/admin/login/").status_code == 200
        res_admin = client.post(
            "/admin/login/?next=/admin/",
            {"username": staff.email, "password": PASSWORD},
        )
        assert res_admin.status_code == 302
        assert res_admin["Location"] == "/admin/"
        assert client.get("/admin/").status_code == 200

    @override_settings(ENABLE_PASSWORD_LOGIN=True)
    def test_password_login_allows_approved_and_refuses_rejected_when_enabled(self):
        approved, rejected, _ = _make_users()

        # Rejected user with valid password is refused (403) and stays logged out
        rej_client = Client()
        res_rej = rej_client.post(
            reverse("account_login"),
            {"login": rejected.email, "password": PASSWORD},
        )
        assert res_rej.status_code == 403
        assert rej_client.get(reverse("auth-me")).json()["is_authenticated"] is False

        # Approved user with valid password can sign in when explicitly enabled
        ok_client = Client()
        res_ok = ok_client.post(
            reverse("account_login"),
            {"login": approved.email, "password": PASSWORD},
        )
        assert res_ok.status_code == 302
        me = ok_client.get(reverse("auth-me")).json()
        assert me["is_authenticated"] is True
        assert me["email"] == approved.email
