from django.urls import path

from . import views

urlpatterns = [
    path("products/",               views.product_list,        name="product-list"),
    path("login/",                  views.login_user,           name="login"),
    path("signup/",                 views.signup_user,          name="signup"),
    path("logout/",                 views.logout_user,          name="logout"),
    path("record-consent/",         views.record_consent,       name="record_consent"),
    path("submit-kyc/",             views.submit_kyc,           name="submit_kyc"),
    path("profile/",                views.get_profile,          name="profile"),
    path("behavior/<int:user_id>/", views.get_payment_behavior, name="behavior"),
    path("admin-stats/",            views.get_admin_stats,      name="admin_stats"),
    path("save-signature/",         views.save_signature,       name="save_signature"),
]

