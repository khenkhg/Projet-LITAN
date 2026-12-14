from django.contrib.auth import logout
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.viewsets import ReadOnlyModelViewSet, ModelViewSet
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.exceptions import PermissionDenied, NotFound

from .models import User, MemberProfile, AccountStatus
from .permissions import IsApprovedMember, IsDirectorOrAdmin
from .cv_generator import generate_member_cv_pdf
from .serializers import (
    PendingUserSerializer,
    AccountApprovalSerializer,
    MemberProfileSerializer,
    MemberProfileUpdateSerializer,
)
from apps.teams.models import Team


class IsProfileOwnerOrAdmin(BasePermission):
    """
    Allow safe methods to all. Unsafe methods (PUT, PATCH) require being
    the profile owner or a site admin/director.
    """

    def has_object_permission(self, request, view, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_approved
            and (request.user == obj.user or request.user.can_manage_site)
        )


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
    """Terminates the session and logs the user out."""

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


class PendingAccountsView(APIView):
    """
    Lists all users whose account status is PENDING.
    Strictly reserved for Director and Site Admin.
    """

    permission_classes = [IsDirectorOrAdmin]

    def get(self, request):
        pending_users = User.objects.filter(status=AccountStatus.PENDING).order_by("-date_joined")
        serializer = PendingUserSerializer(pending_users, many=True)
        return Response(serializer.data)


class ApproveAccountView(APIView):
    """
    Approves a PENDING account.
    Sets status=APPROVED, approved_by=request.user, approved_at=now.
    Optionally sets member_type and team.
    Strictly reserved for Director and Site Admin.
    """

    permission_classes = [IsDirectorOrAdmin]

    def post(self, request, pk):
        try:
            target_user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            raise NotFound("Utilisateur introuvable.")

        if target_user.status != AccountStatus.PENDING:
            return Response(
                {"detail": f"Ce compte ne peut pas être approuvé car son statut est '{target_user.status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AccountApprovalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        target_user.status = AccountStatus.APPROVED
        target_user.approved_by = request.user
        target_user.approved_at = timezone.now()
        target_user.member_type = serializer.validated_data.get("member_type")

        # Assign team if provided
        team_id = serializer.validated_data.get("team_id")
        if team_id:
            try:
                from apps.teams.models import TeamMembership
                team = Team.objects.get(pk=team_id)
                TeamMembership.objects.get_or_create(team=team, user=target_user)
            except Team.DoesNotExist:
                return Response(
                    {"detail": f"L'équipe spécifiée (id={team_id}) n'existe pas."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        target_user.save()

        # Ensure member profile exists
        MemberProfile.objects.get_or_create(user=target_user)

        return Response(
            {
                "detail": f"Le compte de {target_user.email} a été approuvé avec succès.",
                "user_id": target_user.id,
                "status": target_user.status,
                "member_type": target_user.member_type,
            },
            status=status.HTTP_200_OK,
        )


class RejectAccountView(APIView):
    """
    Rejects a PENDING account.
    Sets status=REJECTED.
    Strictly reserved for Director and Site Admin.
    """

    permission_classes = [IsDirectorOrAdmin]

    def post(self, request, pk):
        try:
            target_user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            raise NotFound("Utilisateur introuvable.")

        if target_user.status != AccountStatus.PENDING:
            return Response(
                {"detail": f"Ce compte ne peut pas être rejeté car son statut est '{target_user.status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        target_user.status = AccountStatus.REJECTED
        target_user.save()

        return Response(
            {
                "detail": f"Le compte de {target_user.email} a été rejeté.",
                "user_id": target_user.id,
                "status": target_user.status,
            },
            status=status.HTTP_200_OK,
        )


class UserViewSet(ReadOnlyModelViewSet):
    """
    Lists only APPROVED users.
    PENDING and REJECTED users are NEVER exposed.
    """

    serializer_class = PendingUserSerializer
    queryset = User.objects.filter(status=AccountStatus.APPROVED).order_by("last_name", "first_name")


class MemberProfileViewSet(ModelViewSet):
    """
    Directory of lab members profiles.
    - Listing & retrieving: public, but respects Law 18-07 privacy filters.
    - Modification: restricted to profile owner or director/site_admin.
    - PENDING/REJECTED users never appear in public listings.
    """

    lookup_field = "slug"
    permission_classes = [IsProfileOwnerOrAdmin]

    def get_queryset(self):
        # Always exclude non-approved users from public listings
        queryset = MemberProfile.objects.filter(user__status=AccountStatus.APPROVED).select_related("user")
        
        # Optional filters by team or member_type
        team_slug = self.request.query_params.get("team")
        if team_slug:
            queryset = queryset.filter(user__team_memberships__team__slug=team_slug, user__team_memberships__is_active=True)

        member_type = self.request.query_params.get("member_type")
        if member_type:
            queryset = queryset.filter(user__member_type=member_type)

        return queryset.order_by("user__last_name", "user__first_name")

    def get_serializer_class(self):
        if self.action in ("update", "partial_update"):
            return MemberProfileUpdateSerializer
        return MemberProfileSerializer

    @action(detail=True, methods=["get"], url_path="cv", permission_classes=[AllowAny])
    def download_cv(self, request, slug=None):
        profile = self.get_object()
        if profile.user.status != AccountStatus.APPROVED:
            raise NotFound("Profil introuvable.")

        viewer = request.user if request.user.is_authenticated else None
        pdf_bytes = generate_member_cv_pdf(profile, viewer=viewer)
        filename = f"cv_{profile.user.last_name or 'membre'}_{profile.slug[:6]}.pdf"
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response
