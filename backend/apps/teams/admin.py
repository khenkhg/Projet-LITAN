from django import forms
from django.contrib import admin, messages
from django.template.response import TemplateResponse
from .models import Team, TeamMembership, TeamSlugRedirect

class TeamAdminForm(forms.ModelForm):
    research_axes = forms.JSONField(
        required=False,
        label="Axes de recherche",
        help_text='Facultatif. Exemple : ["IoT", "IA"]',
    )

    class Meta:
        model = Team
        fields = "__all__"

    def clean_research_axes(self):
        return self.cleaned_data.get("research_axes") or []


@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
    list_display = ("name", "acronym", "leader")
    form = TeamAdminForm
    prepopulated_fields = {"slug": ("name",)}
    actions = ["merge_teams"]

    def save_model(self, request, obj, form, change):
        old_slug = Team.objects.get(pk=obj.pk).slug if change else None
        super().save_model(request, obj, form, change)
        if old_slug and old_slug != obj.slug:
            TeamSlugRedirect.objects.update_or_create(
                old_slug=old_slug, defaults={"team": obj}
            )

    @admin.action(description="Fusionner deux équipes", permissions=["delete"])
    def merge_teams(self, request, queryset):
        teams = list(queryset)
        if len(teams) != 2:
            self.message_user(request, "Sélectionnez exactement deux équipes.", messages.ERROR)
            return None
        target_id = request.POST.get("target")
        if target_id:
            target = next((t for t in teams if str(t.pk) == target_id), None)
            if target:
                source = next(t for t in teams if t.pk != target.pk)
                source_name = source.name
                source.merge_into(target)
                self.message_user(request, f"« {source_name} » a été fusionnée dans « {target.name} ».")
                return None
        return TemplateResponse(request, "admin/teams/merge_confirm.html", {
            **self.admin_site.each_context(request),
            "title": "Fusionner deux équipes",
            "teams": teams,
        })

@admin.register(TeamMembership)
class TeamMembershipAdmin(admin.ModelAdmin):
    list_display = ("user", "team", "role_in_team", "is_active")

@admin.register(TeamSlugRedirect)
class TeamSlugRedirectAdmin(admin.ModelAdmin):
    list_display = ("old_slug", "team")
