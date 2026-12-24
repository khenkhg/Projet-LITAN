from django.contrib.auth import logout
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.viewsets import ReadOnlyModelViewSet, ModelViewSet
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from rest_framework import status

from .cv import render_cv_pdf
from .models import User, MemberProfile, AccountStatus
from .permissions import IsApprovedMember, IsDirectorOrAdmin, IsOwnerOrDirectorOrAdmin
from .serializers import PublicUserSerializer, AdminUserSerializer, MemberProfileSerializer


class CurrentUserView(APIView):
    """
    Endpoint returning the current user's authentication and authorization state.
    Unauthenticated visitors receive is_authenticated: false without throwing 401.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        user = request.user
        if not user.is_authenticated:
            return Response(
                {
                    "is_authenticated": False,
                    "status": None,
                    "detail": "Non authentifié.",
                }
            )

        is_team_leader = user.led_teams.exists()
        profile_slug = None
        if hasattr(user, "profile") and user.profile:
            profile_slug = user.profile.slug

        return Response(
            {
                "is_authenticated": True,
                "id": user.id,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "full_name": user.get_full_name() or user.email,
                "status": user.status,
                "is_approved": user.is_approved,
                "is_director": user.is_director,
                "is_site_admin": user.is_site_admin,
                "is_team_leader": is_team_leader,
                "member_type": user.member_type,
                "profile_slug": profile_slug,
            }
        )


class LogoutView(APIView):
    """
    Terminates the session and logs the user out.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        logout(request)
        return Response({"detail": "Déconnexion réussie."})


class MemberAreaCheckView(APIView):
    """
    Endpoint strictly reserved for approved members.
    Used to test that pending and rejected accounts are denied access.
    """

    permission_classes = [IsApprovedMember]

    def get(self, request):
        return Response(
            {
                "detail": f"Accès autorisé pour le membre approuvé {request.user.email}.",
                "status": request.user.status,
            }
        )


class UserViewSet(ReadOnlyModelViewSet):
    """
    Public read-only list of APPROVED lab members with strictly public fields.
    PENDING and REJECTED accounts are never returned.
    """

    queryset = User.objects.filter(status=AccountStatus.APPROVED).order_by("last_name", "first_name")
    serializer_class = PublicUserSerializer
    permission_classes = [AllowAny]


class MemberProfileViewSet(ModelViewSet):
    """
    Profiles of APPROVED members only.
    - Read: public, filtered per-field according to viewer tier (Law 18-07).
    - Update: owner (approved) or director/admin.
    - Create/Delete: director/admin only.
    """

    queryset = (
        MemberProfile.objects.select_related("user")
        .filter(user__status=AccountStatus.APPROVED)
        .order_by("user__last_name", "user__first_name")
    )
    serializer_class = MemberProfileSerializer
    owner_field = "user"

    def get_permissions(self):
        if self.action in ("list", "retrieve", "cv", "by_slug"):
            return [AllowAny()]
        if self.action in ("update", "partial_update"):
            return [IsApprovedMember(), IsOwnerOrDirectorOrAdmin()]
        return [IsDirectorOrAdmin()]

    @action(detail=False, methods=["get"], url_path=r"by-slug/(?P<slug>[-a-zA-Z0-9_]+)")
    def by_slug(self, request, slug=None):
        """
        Public lookup of an APPROVED member profile by slug.
        Pending, rejected, and unknown slugs return 404.
        Law 18-07 per-field visibility is enforced by MemberProfileSerializer.
        """
        profile = get_object_or_404(self.get_queryset(), slug=slug)
        serializer = self.get_serializer(profile)
        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="cv")
    def cv(self, request, pk=None):
        """
        Generate and download the member's French CV as PDF (WeasyPrint),
        strictly respecting Law 18-07 per-field and per-work visibility.
        """
        profile = self.get_object()
        pdf_bytes = render_cv_pdf(profile, request)
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="cv-{profile.slug}.pdf"'
        return response


class PendingAccountsView(APIView):
    """
    Lists accounts awaiting approval. Reserved exclusively for Director / Site Admin.
    """

    permission_classes = [IsDirectorOrAdmin]

    def get(self, request):
        pending = User.objects.filter(status=AccountStatus.PENDING).order_by("-date_joined")
        serializer = AdminUserSerializer(pending, many=True)
        return Response(serializer.data)


class ApproveAccountView(APIView):
    """
    Approves a pending/rejected account and records approval audit trail.
    Reserved exclusively for Director / Site Admin.
    """

    permission_classes = [IsDirectorOrAdmin]

    def post(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable."},
                status=status.HTTP_404_NOT_FOUND,
            )

        user.status = AccountStatus.APPROVED
        user.approved_by = request.user
        user.approved_at = timezone.now()
        user.save(update_fields=["status", "approved_by", "approved_at"])
        return Response(
            {
                "detail": "Compte approuvé avec succès.",
                "status": user.status,
                "approved_by": request.user.id,
                "approved_at": user.approved_at,
            }
        )


class RejectAccountView(APIView):
    """
    Rejects a user account and records decision audit trail.
    Reserved exclusively for Director / Site Admin.
    """

    permission_classes = [IsDirectorOrAdmin]

    def post(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response(
                {"detail": "Utilisateur introuvable."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if user.id == request.user.id:
            return Response(
                {"detail": "Vous ne pouvez pas rejeter votre propre compte."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.status = AccountStatus.REJECTED
        user.approved_by = request.user
        user.approved_at = timezone.now()
        user.save(update_fields=["status", "approved_by", "approved_at"])
        return Response(
            {
                "detail": "Compte rejeté.",
                "status": user.status,
                "approved_by": request.user.id,
                "approved_at": user.approved_at,
            }
        )
