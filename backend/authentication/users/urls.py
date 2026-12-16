from django.urls import path

from .views import (
    CreateAdminView,
    CreateOperatorView,
    UserListView,
    UserDetailView,
    UserUpdateView,
    ChangePasswordView,
    ProfileView,
    ProfileUpdateView,
    ProfilePasswordView,
    ForgotPasswordView,
    ResetPasswordView,
    InviteUserView,
    CreateAccountView,
    InvitationListView
)
from .views import DeleteAdminView
from .views import DeleteOperatorView
urlpatterns = [

    path(
        "",
        UserListView.as_view(),
        name="user-list",
    ),

    path(
        "create-admin/",
        CreateAdminView.as_view(),
        name="create-admin",
    ),

    path(
        "create-operator/",
        CreateOperatorView.as_view(),
        name="create-operator",
    ),

    path(
        "profile/",
        ProfileView.as_view(),
        name="profile",
    ),

    path(
        "profile/update/",
        ProfileUpdateView.as_view(),
        name="profile-update",
    ),

    path(
        "profile/password/",
        ProfilePasswordView.as_view(),
        name="profile-password",
    ),

    path(
        "forgot-password/",
        ForgotPasswordView.as_view()
    ),

    path(
        "reset-password/<int:uid>/<str:token>/",
        ResetPasswordView.as_view()
    ),

    path(
        "admin/<int:pk>/delete/",
        DeleteAdminView.as_view()
    ),

    path(
        "operator/<int:pk>/delete/",
        DeleteOperatorView.as_view()
    ),

    path(
        "<int:pk>/",
        UserDetailView.as_view(),
        name="user-detail",
    ),

    path(
        "<int:pk>/update/",
        UserUpdateView.as_view()
    ),

    path(
        "<int:pk>/password/",
        ChangePasswordView.as_view()
    ),
    path(
        "invite/",
        InviteUserView.as_view()
    ),
    path(
        "create-account/",
        CreateAccountView.as_view()
    ),
    path(
        "invitations/",
        InvitationListView.as_view()
    ),
]