from rest_framework.permissions import BasePermission
from apps.accounts.models import AccountStatus


class IsApprovedMember(BasePermission):
    """
    Allows access only to authenticated users whose account has been approved.
    Pending or rejected users are denied access.
    """

    message = "Votre compte est en attente d'approbation ou inactif."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.status == AccountStatus.APPROVED
        )


class IsDirectorOrAdmin(BasePermission):
    """
    Allows access only to approved users who are either Director or Site Admin.
    """

    message = "Accès réservé à la direction et aux administrateurs."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.status == AccountStatus.APPROVED
            and (request.user.is_director or request.user.is_site_admin)
        )


def is_director_or_admin(user) -> bool:
    """Helper returning True for approved directors or site admins."""
    return bool(
        user
        and user.is_authenticated
        and user.status == AccountStatus.APPROVED
        and (user.is_director or user.is_site_admin)
    )


def is_approved_user(user) -> bool:
    """Helper returning True for authenticated users with status=APPROVED."""
    return bool(
        user
        and user.is_authenticated
        and user.status == AccountStatus.APPROVED
    )


class IsOwnerOrDirectorOrAdmin(BasePermission):
    """
    Object-level permission allowing modification/deletion only by the owner
    or an approved Director / Site Admin.
    Views may set `owner_field` (default tries `user`, `member`, `supervisor`).
    """

    message = "Vous ne pouvez modifier que vos propres données."

    def has_permission(self, request, view):
        return is_approved_user(request.user)

    def has_object_permission(self, request, view, obj):
        if is_director_or_admin(request.user):
            return True

        owner_field = getattr(view, "owner_field", None)
        if owner_field:
            owner_id = getattr(obj, f"{owner_field}_id", None)
            return owner_id == request.user.id

        for candidate in ("user_id", "member_id", "supervisor_id", "author_id"):
            if hasattr(obj, candidate):
                return getattr(obj, candidate) == request.user.id

        return obj == request.user
