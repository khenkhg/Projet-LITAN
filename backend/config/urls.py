from allauth.account import views as account_views
from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, re_path, include
from django.conf import settings
from django.conf.urls.static import static


def _password_auth_guard(view_func):
    """
    Block allauth password login, reset, change, set, and reauthenticate views
    unless settings.ENABLE_PASSWORD_LOGIN is True (default False).
    Google OAuth and Django admin (/admin/) remain unaffected.
    """

    def wrapped(request, *args, **kwargs):
        if not settings.ENABLE_PASSWORD_LOGIN:
            return JsonResponse(
                {
                    "detail": (
                        "La connexion par mot de passe est désactivée. "
                        "Utilisez votre compte Google (@estin.dz)."
                    )
                },
                status=403,
            )
        return view_func(request, *args, **kwargs)

    return wrapped


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/teams/", include("apps.teams.urls")),
    path("api/publications/", include("apps.publications.urls")),
    path("api/works/", include("apps.works.urls")),
    path("api/news/", include("apps.news.urls")),
    path("api/equipment/", include("apps.equipment.urls")),
    path("api/offers/", include("apps.offers.urls")),
    path("api/useful-links/", include("apps.useful_links.urls")),
    path("api/lab-settings/", include("apps.lab_settings.urls")),
    # Guard password auth routes before including allauth.urls
    path("accounts/login/", _password_auth_guard(account_views.login), name="account_login"),
    path(
        "accounts/reauthenticate/",
        _password_auth_guard(account_views.reauthenticate),
        name="account_reauthenticate",
    ),
    path(
        "accounts/password/change/",
        _password_auth_guard(account_views.password_change),
        name="account_change_password",
    ),
    path(
        "accounts/password/set/",
        _password_auth_guard(account_views.password_set),
        name="account_set_password",
    ),
    path(
        "accounts/password/reset/",
        _password_auth_guard(account_views.password_reset),
        name="account_reset_password",
    ),
    path(
        "accounts/password/reset/done/",
        _password_auth_guard(account_views.password_reset_done),
        name="account_reset_password_done",
    ),
    re_path(
        r"^accounts/password/reset/key/(?P<uidb36>[0-9A-Za-z]+)-(?P<key>.+)/$",
        _password_auth_guard(account_views.password_reset_from_key),
        name="account_reset_password_from_key",
    ),
    path(
        "accounts/password/reset/key/done/",
        _password_auth_guard(account_views.password_reset_from_key_done),
        name="account_reset_password_from_key_done",
    ),
    # django-allauth social login endpoints
    path("accounts/", include("allauth.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
