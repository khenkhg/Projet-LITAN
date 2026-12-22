from django import forms
from django.contrib import admin
from apps.accounts.validators import validate_image_upload
from .models import Equipment, EquipmentPhoto


class EquipmentPhotoAdminForm(forms.ModelForm):
    class Meta:
        model = EquipmentPhoto
        fields = "__all__"

    def clean_image(self):
        return validate_image_upload(self.cleaned_data.get("image"))


class EquipmentPhotoInline(admin.TabularInline):
    model = EquipmentPhoto
    form = EquipmentPhotoAdminForm
    extra = 1


@admin.register(Equipment)
class EquipmentAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "is_operational")
    prepopulated_fields = {"slug": ("name",)}
    inlines = [EquipmentPhotoInline]
